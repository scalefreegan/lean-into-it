// What `npm run check:content` does beyond loading content/ the way the app
// does: every exercise's reference solution, every Lean snippet shown in
// a lesson, every program stepper (what it draws and the proof beside it) and every proof in the Famous Proofs gallery is given to the real Lean. A lesson that shows Lean which Lean
// would refuse is a lesson that teaches something false.
//
// Solutions are judged exactly as a learner's answer is (checkExercise), so
// "the reference solution passes" means the exercise can be solved in the app.

import { spokenGaps, unsaidSymbols } from "../shared/tts/speakable.ts";
import fs from "node:fs";
import path from "node:path";
import { parse as parseYaml } from "yaml";
import { galleryExercise, type Content, type ContentProblem, type Exercise, type Lesson } from "../shared/content.ts";
import { ALLOWED_AXIOMS, HEADER, commandsOf, commandsSource } from "../shared/proof.ts";
import { AXIOM_CHECK, stepperLean } from "../shared/stepper.ts";
import type { CheckReply } from "../shared/wire.ts";
import { checkExercise } from "./check.ts";
import type { LeanDiagnostic, LeanServer } from "./lean/lsp.ts";

/** What a ```lean block in a lesson is, which decides how it is checked.
 *  `commands`: whole declarations (def, theorem, #eval…), compiled.
 *  `signature`: one line `name : statement` naming a library fact; the name
 *  is looked up. `fragment`: anything else (a proof state, a few tactic
 *  lines, a term, an outline with …), which cannot be compiled alone. */
export type SnippetKind = "commands" | "signature" | "fragment";

export interface Snippet {
  text: string;
  kind: SnippetKind;
  /** The line of the lesson file its first line is on (1-based). */
  line: number;
}

/** Lean text with its comments blanked out (line breaks kept, so lines still count). */
export function withoutComments(text: string): string {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === "/-") {
      depth++;
      i++;
    } else if (depth && two === "-/") {
      depth--;
      i++;
    } else if (!depth && two === "--") {
      while (i + 1 < text.length && text[i + 1] !== "\n") i++;
    } else if (!depth || text[i] === "\n") out += text[i];
  }
  return out;
}

const WORD = String.raw`(?![\p{L}\p{N}_.'])`;
/** Words that begin a declaration or a command. Any `#word` is one too. */
const KEYWORDS =
  "def|theorem|lemma|example|abbrev|instance|structure|inductive|class|opaque|axiom|mutual|deriving|open|export|namespace|section|end|variable|universe|attribute|set_option|omit|include|noncomputable|private|protected|partial|unsafe|local|scoped|macro|macro_rules|syntax|elab|notation|infix|infixl|infixr|prefix|postfix";
const COMMAND = new RegExp(String.raw`^(@\[|#[a-z_]+|(${KEYWORDS})${WORD})`, "u");
/** `abs_lt : …` or `abs_add_le a b : …`: a name, perhaps applied to
 *  variables, then its statement. */
const SIGNATURE = /^([\p{L}_][\p{L}\p{N}_'!?]*(?:\.[\p{L}_][\p{L}\p{N}_'!?]*)*)((?:\s+[\p{L}_][\p{L}\p{N}_']*)*)\s*:\s*\S/u;
/** A hypothesis written the Mathlib way (`h_pos`, `hx_pos`, `h1_le`), which is not a library name. */
const HYPOTHESIS = /^h[a-z]{0,2}\d*_/;

/** The library name a one-line block quotes, or null. A library name has a
 *  `_` or a `.` in it, which a hypothesis such as `hP` or `hxy` has not. */
export function signatureName(text: string): string | null {
  const lines = withoutComments(text).split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length !== 1 || lines[0]!.includes("⊢")) return null;
  const name = SIGNATURE.exec(lines[0]!)?.[1];
  return name && /[_.]/.test(name) && !HYPOTHESIS.test(name) ? name : null;
}

export function classify(text: string): SnippetKind {
  const code = withoutComments(text);
  // An outline with a gap in it is not meant to compile.
  if (code.includes("…")) return "fragment";
  const first = code.split("\n").map((l) => l.trim()).find(Boolean);
  if (!first) return "fragment";
  if (COMMAND.test(first)) return "commands";
  return signatureName(text) ? "signature" : "fragment";
}

/** The ```lean blocks (also ```lean4, or with words after it) of a lesson
 *  file, in order. A block quoted inside a longer fence is not one. Fences
 *  are read as the loader and the page read them. */
export function snippetsOf(raw: string): Snippet[] {
  const out: Snippet[] = [];
  const lines = raw.split(/\r?\n/);
  // Past the frontmatter, whose YAML may hold anything.
  let i = 0;
  if (lines[0] === "---") {
    i = lines.indexOf("---", 1) + 1;
    if (i === 0) return out;
  }
  for (; i < lines.length; i++) {
    const open = /^(`{3,})(.*)$/.exec(lines[i]!);
    if (!open) continue;
    // A code block ends at a line of at least as many backticks as opened it.
    const close = new RegExp(`^\`{${open[1]!.length},}\\s*$`);
    let j = i + 1;
    while (j < lines.length && !close.test(lines[j]!)) j++;
    if (/^lean4?$/.test(open[2]!.trim().split(/\s+/)[0]!)) {
      const text = lines.slice(i + 1, j).join("\n");
      if (text.trim()) out.push({ text, kind: classify(text), line: i + 2 });
    }
    i = j;
  }
  return out;
}

/** The lesson-wide `given` of a lesson file (the definitions its exercises
 *  are about), or "". The loader has already refused a file it cannot read. */
export function lessonGiven(raw: string): string {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw);
  if (!m) return "";
  try {
    const front = parseYaml(m[1]!) as { given?: unknown } | null;
    return typeof front?.given === "string" ? front.given.replace(/\s+$/, "") : "";
  } catch {
    return "";
  }
}

export interface Declaration {
  /** The name declared, or "" (an example, a command). */
  name: string;
  /** The declaration's lines. */
  text: string;
}

const DECLARES = new RegExp(String.raw`^(?:@\[[^\]]*\]\s*)*(?:(?:private|protected|noncomputable|partial|unsafe)\s+)*(def|theorem|lemma|abbrev|instance|structure|inductive|class|opaque|axiom|example)${WORD}\s*([\p{L}_][\p{L}\p{N}_.'!?]*)?`, "u");

/** A block of Lean cut into its declarations and commands: each begins at a
 *  line that starts, unindented, with a keyword, an attribute or a `#`. A
 *  comment directly above belongs to what follows it. */
export function declarations(text: string): Declaration[] {
  const lines = text.split("\n");
  const code = withoutComments(text).split("\n");
  const starts: number[] = [];
  for (let i = 0; i < lines.length; i++) if (COMMAND.test(code[i]!)) starts.push(i);
  // An attribute on a line of its own belongs to the declaration under it.
  const heads = starts.filter((s, k) => k === 0 || !/^@\[[^\]]*\]\s*$/.test(code[starts[k - 1]!]!.trim()) || starts[k - 1] !== s - 1);
  const out: Declaration[] = [];
  for (let k = 0; k < heads.length; k++) {
    const from = k === 0 ? 0 : heads[k]!;
    const to = k + 1 < heads.length ? heads[k + 1]! : lines.length;
    const body = lines.slice(from, to).join("\n");
    const m = DECLARES.exec(withoutComments(body).trim().replace(/\s+/g, " "));
    out.push({ name: m && m[1] !== "example" ? (m[2] ?? "") : "", text: body });
  }
  return out;
}

/** A declaration as compared between a lesson's prose and its `given`:
 *  without comments, attributes or differences of spacing. */
const shape = (text: string) =>
  withoutComments(text)
    .replace(/@\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** A theorem shown as a statement alone gets a placeholder proof, so that
 *  the statement itself is checked. */
function completed(text: string): string {
  return declarations(text)
    .map((d) => {
      const code = withoutComments(d.text);
      const m = DECLARES.exec(code.trim().replace(/\s+/g, " "));
      const bare = m && /^(theorem|lemma|example)$/.test(m[1]!) && !code.includes(":=") && !/^\s*\|/m.test(code);
      // The placeholder goes on the declaration's last line of code, so no line moves.
      if (!bare) return d.text;
      const lines = d.text.split("\n");
      const codeLines = code.split("\n");
      let last = lines.length - 1;
      while (last > 0 && !codeLines[last]!.trim()) last--;
      lines[last] = `${codeLines[last]!.replace(/\s+$/, "")} := by sorry`;
      return lines.join("\n");
    })
    .join("\n");
}

export interface SnippetSource {
  source: string;
  /** The source lines (0-based) the lesson's given is on. */
  given: { start: number; length: number } | null;
  /** For each snippet checked: the source line (0-based) its first line is on, and how many lines it has. */
  spans: { snippet: Snippet; start: number; length: number; skip?: number }[];
  /** What is wrong before Lean is asked: a shown definition that is not the one the exercises are given. */
  problems: { snippet: Snippet; message: string }[];
}

/**
 * One Lean file for a lesson's snippets, laid out as a learner's own file
 * would be: the lesson's `given` first, at the top level as the exercises
 * have it, then the snippets in order, so a later one may use what an
 * earlier one or the given defines, and a name the library already has is
 * refused as it would be in the Playground.
 *
 * A lesson may show a definition its exercises are also given (the lesson
 * that introduces `len` both shows it and gives it). Such a snippet must
 * show it as it is given; it is compiled in a namespace of its own, since
 * the name is taken.
 */
export function snippetSource(given: string, snippets: Snippet[]): SnippetSource {
  const lines = HEADER.replace(/\n+$/, "").split("\n");
  lines.push("");
  let givenSpan: SnippetSource["given"] = null;
  if (given.trim()) {
    const body = given.split("\n");
    givenSpan = { start: lines.length, length: body.length };
    lines.push(...body, "");
  }
  const givenDecls = new Map(declarations(given).filter((d) => d.name).map((d) => [d.name, shape(d.text)]));
  const spans: SnippetSource["spans"] = [];
  const problems: SnippetSource["problems"] = [];
  snippets.forEach((snippet, n) => {
    if (snippet.kind === "fragment") return;
    if (snippet.kind === "signature") {
      // The name alone: its statement is written with variables the lesson leaves unsaid.
      // `skip`: the comment lines above the name, so the problem is put on the name's own line.
      const skip = withoutComments(snippet.text).split("\n").findIndex((l) => l.trim());
      spans.push({ snippet, start: lines.length, length: 1, skip });
      lines.push(`#check @${signatureName(snippet.text)}`, "");
      return;
    }
    const shown = declarations(snippet.text).filter((d) => d.name && givenDecls.has(d.name));
    for (const d of shown) {
      if (shape(d.text) !== givenDecls.get(d.name)) problems.push({ snippet, message: `\`${d.name}\` is shown differently from the lesson's \`given\`, which is what the exercises use` });
    }
    const body = completed(snippet.text).split("\n");
    if (shown.length) lines.push(`namespace LiiShown${n}`);
    spans.push({ snippet, start: lines.length, length: body.length });
    lines.push(...body);
    if (shown.length) lines.push(`end LiiShown${n}`);
    lines.push("");
  });
  return { source: lines.join("\n"), given: givenSpan, spans, problems };
}

/** Where a diagnostic of the snippet file belongs. One that is on no
 *  snippet's own lines (an unclosed comment is reported at the end of the
 *  file) is put to the snippet before it: nothing Lean said is dropped. */
function place(src: SnippetSource, d: LeanDiagnostic): { where: string; snippet: Snippet | null } {
  const line = d.start.line;
  const at = (s: Snippet, n: number) => `${s.kind === "signature" ? "the library fact named" : "Lean snippet"} at line ${n}`;
  for (const s of src.spans) if (line >= s.start && line < s.start + s.length) return { where: at(s.snippet, s.snippet.line + (line - s.start) + (s.skip ?? 0)), snippet: s.snippet };
  const before = src.spans.filter((s) => s.start <= line).pop();
  if (before) return { where: `after the Lean snippet at line ${before.snippet.line} (what follows it in the lesson may not have been checked)`, snippet: before.snippet };
  return { where: src.given && line >= src.given.start ? "the lesson's `given`" : "before the lesson's first Lean snippet", snippet: null };
}

const oneLine = (message: string) => message.trim().replace(/\s*\n\s*/g, " ⏎ ");

/** Why a reply to the reference solution is not "solved", in a sentence. */
export function whyNot(reply: CheckReply): string {
  if (reply.forbidden.length) return `it uses ${reply.forbidden.map((f) => `\`${f}\``).join(", ")}, which the exercise forbids`;
  if (reply.refusal) return reply.refusal;
  if (reply.error) return `Lean says${reply.error.line === null ? "" : `, at line ${reply.error.line + 1} of the solution`}: ${oneLine(reply.error.message)}`;
  if (reply.goals.length) return `it leaves ${reply.goals.length === 1 ? "a goal" : `${reply.goals.length} goals`} unproved: ⊢ ${reply.goals[0]!.target}`;
  return "Lean did not accept it";
}

export interface LeanPass {
  problems: ContentProblem[];
  counts: { lessons: number; solutions: number; options: number; snippets: number; signatures: number; fragments: number; famous: number; steppers: number };
}

export interface LeanPassOptions {
  /** The folder the content was loaded from: lesson files are read again for their snippets. */
  dir: string;
  /** Check only these lesson ids. */
  only?: string[];
  /** Called as each lesson finishes. */
  onLesson?: (lesson: Lesson, problems: ContentProblem[], counts: { solutions: number; snippets: number; signatures: number; steppers: number }) => void;
  /** Called when the Famous Proofs gallery is checked (it is not, with `only`). */
  onGallery?: (problems: ContentProblem[], proofs: number) => void;
}

/** Lean itself failing on one item (out of time, crashed, stopped) is that item's problem; the run goes on. */
const failure = (e: unknown) => `Lean could not check it: ${oneLine((e as Error).message)}`;

/** Check one exercise's reference solution as the app would check a learner's answer. */
export async function checkSolution(lean: LeanServer, exercise: Exercise): Promise<{ problems: string[]; options: number }> {
  const problems: string[] = [];
  // A fixed answer's Lean is not proved, but it must be Lean that Lean can read.
  if (exercise.kind === "read" || exercise.kind === "match") {
    const statements = exercise.kind === "read" ? [exercise.statement] : exercise.pairs!.lean.map((l) => `: ${l}`);
    for (const statement of statements) {
      try {
        const reply = await checkExercise(lean, { ...exercise, kind: "prove", statement }, "sorry");
        const wrong = reply.diagnostics.find((d) => d.severity === "error");
        if (wrong) problems.push(`exercise "${exercise.id}": Lean cannot read \`${statement.replace(/^: /, "")}\`: ${oneLine(wrong.message)}`);
      } catch (e) {
        problems.push(`exercise "${exercise.id}": \`${statement}\`: ${failure(e)}`);
      }
    }
  }
  try {
    const reply = await checkExercise(lean, exercise, exercise.solution);
    // A prediction's reply carries the state Lean left: that is the point, not a proof left open.
    if (!reply.solved || (exercise.kind !== "predict" && reply.goals.length)) problems.push(`exercise "${exercise.id}": the reference solution is not accepted: ${whyNot(reply)}`);
  } catch (e) {
    problems.push(`exercise "${exercise.id}": the reference solution: ${failure(e)}`);
  }
  let options = 0;
  // A choice that Lean also accepts would be marked right in the app, whatever the lesson says after it.
  for (const option of exercise.options.filter((o) => o !== exercise.solution)) {
    options++;
    try {
      if ((await checkExercise(lean, exercise, option)).solved) problems.push(`exercise "${exercise.id}": Lean also accepts the option \`${option}\`, so it is not a wrong answer`);
    } catch (e) {
      problems.push(`exercise "${exercise.id}": the option \`${option}\`: ${failure(e)}`);
    }
  }
  return { problems, options };
}

/** A lesson's snippets against Lean. `raw` is the lesson file's text. */
export async function checkSnippets(lean: LeanServer, raw: string): Promise<{ problems: string[]; snippets: number; signatures: number; fragments: number }> {
  const snippets = snippetsOf(raw);
  const src = snippetSource(lessonGiven(raw), snippets);
  const problems = src.problems.map((p) => `Lean snippet at line ${p.snippet.line}: ${p.message}`);
  const signatures = src.spans.filter((s) => s.snippet.kind === "signature").length;
  const counts = { snippets: src.spans.length - signatures, signatures, fragments: snippets.length - src.spans.length };
  if (!src.spans.length) return { problems, ...counts };
  try {
    // The exercises' own document: its library is already loaded.
    const result = await lean.check("exercise", src.source);
    for (const d of result.diagnostics.filter((x) => x.severity === "error")) problems.push(`${place(src, d).where}: ${oneLine(d.message)}`);
  } catch (e) {
    problems.push(`the lesson's Lean snippets (they are compiled together): ${failure(e)}`);
  }
  return { problems, ...counts };
}

/** A program stepper against Lean: the program, the value of every call it
 *  draws, the property at every call (true, or false where it shows it
 *  failing) and the proof beside it (web/shared/stepper.ts `stepperLean`).
 *  The stepper's own evaluator drew them; Lean has to agree. */
/** Why the proof's axiom report (AXIOM_CHECK, stepper.ts) is not a clean
 *  one, or null when there is nothing to say: no proof, or the report names
 *  only the three axioms of ordinary mathematics. */
function stepperAxiomProblem(diagnostics: LeanDiagnostic[], lines: string[], where: string): string | null {
  const line = lines.indexOf(AXIOM_CHECK);
  if (line < 0) return null;
  const info = diagnostics.find((d) => d.severity === "info" && d.start.line === line);
  if (!info) return `${where}: Lean stopped before it could report which axioms the proof rests on`;
  if (info.message.trim() === "'lii_stepper_proof' does not depend on any axioms") return null;
  const m = /^'lii_stepper_proof' depends on axioms: \[([\s\S]*)\]\s*$/.exec(info.message.trim());
  const extra = (m ? m[1]!.split(",").map((a) => a.trim()).filter(Boolean) : []).filter((a) => !ALLOWED_AXIOMS.includes(a));
  return extra.length ? `${where}: the proof rests on ${extra.join(", ")}, not just ordinary mathematics` : null;
}

export async function checkStepper(lean: LeanServer, params: Record<string, unknown>): Promise<string[]> {
  const where = `program stepper \`${String(params.call)}\``;
  const src = stepperLean(params);
  if (typeof src !== "string") return [`${where}: ${src.error}`];
  const source = HEADER + src;
  const lines = source.split("\n");
  try {
    // Lean reads the file as a string first and runs none of it: a stepper's
    // Lean must parse cleanly, so a command started by error recovery (which
    // Lean would run, proof.ts commandsSource) never reaches the real check.
    const commands = commandsOf((await lean.check("exercise", commandsSource(source))).diagnostics, source);
    if (!commands) return [`${where}: Lean did not say how it reads the stepper's Lean, so it was not run`];
    const broken = commands.find((c) => !c.ok);
    if (broken) return [`${where}: Lean cannot read the command at \`${lines[broken.line]?.trim() ?? ""}\` cleanly, so the stepper's Lean was not run`];
    const result = await lean.check("exercise", source);
    const problems = result.diagnostics
      .filter((d) => d.severity === "error" || (d.severity === "warning" && /\bsorry\b/.test(d.message)))
      .map((d) => `${where}: Lean refuses \`${lines[d.start.line]?.trim() ?? ""}\`: ${oneLine(d.message)}`);
    // Only when nothing else is already wrong: a failed or sorry'd proof
    // is reported for that, not asked again about its axioms (which may
    // well name sorryAx, already said in plainer words above).
    if (problems.length === 0) {
      const axiom = stepperAxiomProblem(result.diagnostics, lines, where);
      if (axiom) problems.push(axiom);
    }
    return problems;
  } catch (e) {
    return [`${where}: ${failure(e)}`];
  }
}

/** The Lean pass: every reference solution, every compilable snippet and every program stepper. */
export async function checkWithLean(lean: LeanServer, content: Content, opts: LeanPassOptions): Promise<LeanPass> {
  const pass: LeanPass = { problems: [], counts: { lessons: 0, solutions: 0, options: 0, snippets: 0, signatures: 0, fragments: 0, famous: 0, steppers: 0 } };
  for (const lesson of content.lessons) {
    if (opts.only?.length && !opts.only.includes(lesson.id)) continue;
    const found: ContentProblem[] = [];
    const problem = (message: string) => void found.push({ file: lesson.file, message });
    pass.counts.lessons++;
    for (const exercise of lesson.exercises) {
      const { problems, options } = await checkSolution(lean, exercise);
      problems.forEach(problem);
      pass.counts.solutions++;
      pass.counts.options += options;
    }
    let seen = { snippets: 0, signatures: 0 };
    try {
      const result = await checkSnippets(lean, fs.readFileSync(path.join(opts.dir, lesson.file), "utf8"));
      result.problems.forEach(problem);
      pass.counts.snippets += result.snippets;
      pass.counts.signatures += result.signatures;
      pass.counts.fragments += result.fragments;
      seen = result;
    } catch (e) {
      problem(`its Lean snippets were not checked: ${(e as Error).message}`);
    }
    let steppers = 0;
    for (const block of lesson.blocks) {
      if (block.type !== "widget" || block.widget !== "program-stepper") continue;
      (await checkStepper(lean, block.params)).forEach(problem);
      steppers++;
    }
    pass.counts.steppers += steppers;
    pass.problems.push(...found);
    opts.onLesson?.(lesson, found, { solutions: lesson.exercises.length, snippets: seen.snippets, signatures: seen.signatures, steppers });
  }
  // The Famous Proofs: each proof judged as an exercise's solution is.
  if (content.gallery?.length && !opts.only?.length) {
    const found: ContentProblem[] = [];
    for (const entry of content.gallery) {
      for (const message of (await checkSolution(lean, galleryExercise(entry))).problems) found.push({ file: "gallery.yaml", message: message.replace(/^exercise "/, 'entry "') });
      pass.counts.famous++;
    }
    pass.problems.push(...found);
    opts.onGallery?.(found, content.gallery.length);
  }
  return pass;
}

export interface Coverage {
  /** Concepts a lesson lists that no exercise tests. */
  untested: { concept: string; lesson: string }[];
  /** Per level: the moves it says it introduces whose word appears in no
   *  solution of that level or an earlier one (`induction'` counts as
   *  `induction`; a word used as a term, as in `exact rfl`, counts too). */
  unexercised: { level: number; moves: string[] }[];
  /** Levels with no lesson yet. */
  empty: number[];
  /** Topics the curriculum still lists as to be written. */
  topics: { level: number; topic: string }[];
  /** Lessons a level plans that no lesson file has the id of yet. */
  planned: { level: number; id: string; title: string }[];
}

/** What Listen mode cannot say well yet (web/shared/tts/say.ts): the `code`
 *  spans of each lesson's prose with no written spoken form that the tables
 *  are not sure of, and the symbols in its prose, titles and claims that no
 *  table has. Never a failure: a list to write from. */
export function spokenCoverage(content: Content): { formulas: { lesson: string; code: string; said: string; claim?: true }[]; symbols: { lesson: string; symbols: string[] }[] } {
  const formulas: { lesson: string; code: string; said: string; claim?: true }[] = [];
  const symbols: { lesson: string; symbols: string[] }[] = [];
  for (const lesson of content.lessons) {
    const prose = lesson.blocks.flatMap((b) => (b.type === "prose" ? [b.markdown] : []));
    // A title or a claim is shown as written, so a form there would be seen: `claim` says to reword it instead.
    const claims = [lesson.title, lesson.summary, ...lesson.exercises.flatMap((e) => [e.title, e.says])];
    const read = [...prose, ...claims];
    const seen = new Set<string>();
    read.forEach((text, n) => {
      for (const gap of spokenGaps(text)) {
        if (seen.has(gap.code)) continue;
        seen.add(gap.code);
        formulas.push({ lesson: lesson.id, ...gap, ...(n >= prose.length ? { claim: true as const } : {}) });
      }
    });
    const unsaid = [...new Set(read.flatMap(unsaidSymbols))];
    if (unsaid.length) symbols.push({ lesson: lesson.id, symbols: unsaid });
  }
  return { formulas, symbols };
}

/** What the curriculum promises and does not yet deliver. Never a failure: a list to write from. */
export function coverage(content: Content): Coverage {
  const tested = new Set(content.lessons.flatMap((l) => l.exercises.map((e) => e.concept)));
  const untested = content.lessons.flatMap((l) => l.concepts.filter((c) => !tested.has(c)).map((concept) => ({ concept, lesson: l.id })));
  const uses = (text: string, move: string) => new RegExp(`(^|[^\\w'?!.])${move.replace(/[?]/g, "\\?")}(?![\\w?!])`, "m").test(text);
  const unexercised: Coverage["unexercised"] = [];
  for (const level of content.levels) {
    const text = content.lessons
      .filter((l) => l.level <= level.id)
      .flatMap((l) => l.exercises.map((e) => withoutComments(`${e.proof}\n${e.solution}`)))
      .join("\n");
    // A search (`exact?`, `apply?`) gives way to the line it finds, so no finished
    // solution holds one: that is not a gap.
    const moves = level.moves.filter((m) => !m.endsWith("?") && !uses(text, m));
    if (moves.length && level.status !== "outline") unexercised.push({ level: level.id, moves });
  }
  const empty = content.levels.filter((l) => !content.lessons.some((x) => x.level === l.id)).map((l) => l.id);
  const topics = content.levels.flatMap((l) => l.topics.map((topic) => ({ level: l.id, topic })));
  const written = new Set(content.lessons.map((l) => l.id));
  const planned = content.levels.flatMap((l) => l.planned.filter((p) => !written.has(p.id)).map((p) => ({ level: l.id, id: p.id, title: p.title })));
  return { untested, unexercised, empty, topics, planned };
}
