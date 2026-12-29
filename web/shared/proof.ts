// From an exercise and a learner's proof body to the Lean file that is
// checked, and from Lean's diagnostics back to a verdict in the learner's
// own line numbers. Pure: no Lean here, so the rules are tested without it.
//
// The statement is the exercise's, never the learner's: only the proof body
// comes from the browser. Lean alone decides, and three things keep the body
// from deciding for it:
//
//   1. The body sits inside one pair of brackets in the `by` block, and may
//      not close a bracket it did not open (`escapesIn`). Inside brackets
//      Lean reads tactics only, so the body cannot end the theorem and start
//      commands of its own.
//   2. The body may not name the ways a tactic block runs a program
//      (`run_tac` and its relatives, `set_option`, `#` commands): with those
//      a "proof" can add an axiom, or a theorem the kernel never checked.
//   3. After the theorem Lean is asked which axioms it rests on. Solved
//      needs that report, on its own line, naming only the three axioms of
//      ordinary mathematics. No report (Lean was stopped early) is a refusal.
//   4. Then every constant the file added (the given, the theorem, anything
//      the proof added on the way) goes through Lean's kernel again, renamed
//      (`#lii_replay`, lean/LeanIntoIt/Replay.lean). The axiom report cannot
//      see a theorem a metaprogram added without the kernel's check; this
//      can. Solved needs its "ok", on its own line. It catches a
//      metaprogram that added a constant without the kernel's check. It
//      runs in the same Lean process as the proof, so a metaprogram written
//      to defeat the replay itself could still try: 2 stays the first
//      layer, and this one is under it, not instead of it.
//   5. Last, Lean reports the library theorems the proof term refers to
//      (`#lii_uses`, lean/LeanIntoIt/Uses.lean). When the whole proof is
//      the learner's, the forbid list is applied to those names as well as
//      to the text, and an exercise with `theorems` refuses any theorem
//      outside that list and ALWAYS_ALLOWED. The report must arrive, on its
//      own line, for a proof to be solved.
//   6. With the theorem comes a report of whether `aesop` closed a goal in the
//      proof (lean/LeanIntoIt/Ran.lean), as it may for a part the learner left
//      out and Lean filled in: nothing in the finished proof shows that.
//      It too must arrive when the whole proof is the learner's.
//
// `solved` means: none of the above, no error, and no `sorry`.
//
// An exercise may come with definitions of its own (`given`: the functions a
// verified-programs lesson proves things about). They are the lesson file's,
// like the statement, never the learner's, and they sit between the import
// and the theorem. The loader refuses `sorry`, `admit` and `axiom` in them;
// and if the theorem came to rest on one all the same, the axiom report
// would name it.

export interface Position {
  line: number;
  character: number;
}

export interface Diagnostic {
  severity: "error" | "warning" | "info";
  message: string;
  start: Position;
  end: Position;
}

export interface BodyDiagnostic {
  severity: "error" | "warning" | "info";
  message: string;
  /** 0-based line in the learner's body; null when Lean pointed at the
   *  statement (as it does for "unsolved goals"). */
  line: number | null;
  /** Where in the body Lean pointed, for an editor to underline. Only when
   *  `line` is the line Lean named (not one the blame was moved to). */
  range?: { start: Position; end: Position };
}

/** One line, so that adding the replay's import moved no line number. */
export const HEADER = "import Mathlib import LeanIntoIt.Replay import LeanIntoIt.Uses import LeanIntoIt.Ran import LeanIntoIt.Commands\n\n";
/** Put on the theorem's own line, so no line number moves: Lean prints a
 *  function applied to an argument as the result, `y + 1 = 3` and not
 *  `(fun n ↦ n + 1 = 3) y` (which is what taking apart a “there is exactly
 *  one” leaves, for one). Display only: what is proved is the same. */
export const DISPLAY = "set_option pp.beta true in ";
/** The name the exercise's statement is proved under, so Lean can be asked about it. */
export const THEOREM = "lii_exercise";
/** Lines before the body's first line: the import, a blank, the statement, the opening bracket. */
const BODY_LINE = 4;
const INDENT = "    ";

/** What an empty proof is sent as: a tactic that does nothing, so Lean still
 *  reports the opening goal. */
const PLACEHOLDER = "skip";

export function bodyLines(body: string): string[] {
  const lines = body.replace(/\r/g, "").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines;
}

/**
 * The Lean source for a statement and a proof body:
 *
 *     import Mathlib
 *
 *     <given, and a blank line, when the exercise has definitions>
 *     set_option pp.beta true in theorem lii_exercise <statement> := by
 *       (
 *         <body>
 *       )
 *
 *     #print axioms lii_exercise
 *     #lii_replay
 *     #lii_uses lii_exercise
 */
export function assemble(statement: string, body: string, given = ""): string {
  const lines = bodyLines(body);
  // Comments alone are not a tactic block: the placeholder goes in front of them.
  const shown = !lines.length ? [PLACEHOLDER] : isBlank(body) ? [`${PLACEHOLDER} ${lines[0]}`, ...lines.slice(1)] : lines;
  const before = bodyLines(given);
  return `${HEADER}${before.length ? `${before.join("\n")}\n\n` : ""}${DISPLAY}theorem ${THEOREM} ${statement.replace(/\s+/g, " ").trim()} := by\n  (\n${shown.map((l) => INDENT + l).join("\n")}\n  )\n\n#print axioms ${THEOREM}\n#lii_replay\n#lii_uses ${THEOREM}\n`;
}

/** True when a body has no tactic in it: nothing at all, or only comments. */
export function isBlank(body: string): boolean {
  return !lex(body).code.trim();
}

/** The source line of the body's first line: further down by the given definitions and their blank line. */
function bodyLine(given: string): number {
  const before = bodyLines(given).length;
  return BODY_LINE + (before ? before + 1 : 0);
}

/** The source line of the axiom report: after the body, the closing bracket and a blank. */
function auditLine(body: string, given: string): number {
  return bodyLine(given) + Math.max(bodyLines(body).length, 1) + 2;
}

/** The source line of the kernel replay: the line after the axiom report. */
function replayLine(body: string, given: string): number {
  return auditLine(body, given) + 1;
}

/**
 * What the kernel replay on its own line reported: "ok", the kernel's
 * refusal, or null when there is no report (Lean stopped before it). As with
 * the axiom report, nothing from the body's lines can stand in for it.
 */
export function replayOf(diagnostics: Diagnostic[], body: string, given = ""): string | null {
  const line = replayLine(body, given);
  const here = diagnostics.filter((d) => d.start.line === line);
  const refused = here.find((d) => d.severity === "error" && /^lii-replay: /.test(d.message));
  if (refused) return refused.message;
  return here.some((d) => d.severity === "info" && /^lii-replay: ok, \d+ constants$/.test(d.message.trim())) ? "ok" : null;
}

/** A Lean string literal holding `text` exactly. */
function leanString(text: string): string {
  return `"${text.replace(/[\\"]/g, (c) => `\\${c}`).replace(/[^ -~\u0080-\u{10ffff}]/gu, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, "0")}`)}"`;
}

/** The line from which `#lii_commands` reads a source: the theorem's line
 *  where there is one (after the exercise's own definitions, which Lean has
 *  then run, so the open namespaces and notation they bring are in force as
 *  they are for the theorem), else the line after HEADER. */
function commandsFrom(source: string): number {
  const at = theoremLine(source);
  return at >= 0 ? at : HEADER.split("\n").length - 1;
}

/** The theorem's own line, the last that could be it (a line of the given cannot stand in for it), or -1. */
function theoremLine(source: string): number {
  return source.split("\n").findLastIndex((l) => l.startsWith(`${DISPLAY}theorem ${THEOREM} `));
}

/**
 * The Lean that asks which commands `source` (which begins with HEADER)
 * holds, reading it as Lean's front end would, error recovery included, and
 * running none of them (`#lii_commands`, lean/LeanIntoIt/Commands.lean).
 * After a parse error Lean starts a command wherever one parses, however
 * deep inside a proof's brackets (`1elab …`, `xelab …`), and runs it even
 * though the proof fails: so a body is shown to Lean first only as a string.
 */
export function commandsSource(source: string): string {
  const lines = source.split("\n");
  const from = commandsFrom(source);
  return `${lines.slice(0, from).join("\n")}\n#lii_commands ${leanString(lines.slice(from).join("\n"))}\n`;
}

export interface LeanCommand {
  /** Where it starts, as a position in the source asked about. */
  line: number;
  character: number;
  kind: string;
  /** Whether it parsed without an error. */
  ok: boolean;
}

/** The commands `#lii_commands` reported, or null when its report did not arrive. */
export function commandsOf(diagnostics: Diagnostic[], source: string): LeanCommand[] | null {
  const from = commandsFrom(source);
  const exercise = theoremLine(source) >= 0;
  if (diagnostics.some((d) => d.severity === "error" && d.start.line === from)) return null;
  const report = diagnostics.find((d) => d.severity === "info" && d.start.line === from && d.message.startsWith("lii-commands:"));
  if (!report) return null;
  const out: LeanCommand[] = [];
  for (const entry of report.message.slice("lii-commands:".length).split("\n").filter((e) => e.trim() && !e.startsWith("bracket "))) {
    const m = /^(\d+):(\d+):(.*):(ok|error)$/.exec(entry.trim());
    if (!m) return null;
    // An exercise's reading starts at the theorem we wrote, at its first character, or it is not the
    // file's reading. (A stepper's is read from its program, which may open with a comment.)
    if (exercise && !out.length && (m[1] !== "1" || m[2] !== "0")) return null;
    out.push({ line: from + Number(m[1]) - 1, character: Number(m[2]), kind: m[3]!, ok: m[4] === "ok" });
  }
  return out;
}

/** Where Lean closed the bracket the server opens after `by`, and where the theorem ended, as
 *  `#lii_commands` reported them (in the source asked about), or null when there is no report.
 *  `close` is null when Lean found no such bracket closed (a parse error inside it). */
export interface LeanBracket {
  close: Position | null;
  end: Position | null;
  closeEnd: Position | null;
}

export function bracketOf(diagnostics: Diagnostic[], source: string): LeanBracket | null {
  const from = commandsFrom(source);
  const report = diagnostics.find((d) => d.severity === "info" && d.start.line === from && d.message.startsWith("lii-commands:"));
  const line = report?.message.split("\n").find((l) => l.startsWith("bracket "));
  const m = line && /^bracket (\S+) (\S+) (\S+)$/.exec(line.trim());
  if (!m) return null;
  const at = (t: string): Position | null => {
    const p = /^(\d+):(\d+)$/.exec(t);
    return p ? { line: from + Number(p[1]) - 1, character: Number(p[2]) } : null;
  };
  return { close: at(m[1]!), end: at(m[2]!), closeEnd: at(m[3]!) };
}

/**
 * Whether the body left the brackets the server put it in, by Lean's own parse (lii-2mh): the bracket
 * closed anywhere but at the server's `)`, or something follows it in the theorem (`where …`,
 * `<;> …`). A bracket never closed, by a parse error, is not an escape: Lean reports the error.
 * `ok` is whether the theorem's command parsed.
 */
export function leftBrackets(bracket: LeanBracket, ok: boolean, body: string, given = ""): boolean {
  const closing = { line: toSource({ line: 0, character: 0 }, given).line + Math.max(bodyLines(body).length, 1), character: 2 };
  const same = (a: Position | null, b: Position | null) => !!a && !!b && a.line === b.line && a.character === b.character;
  if (bracket.close) return !same(bracket.close, closing) || !same(bracket.end, bracket.closeEnd);
  // Never closed: nothing can follow it in the theorem (a `where` needs it closed first). A bracket of the
  // body's own left open takes the server's `)` (`exact (hPQ hP`); Lean reports that error.
  return ok;
}

/** The first command Lean would start inside the body's lines: one the body wrote, which Lean would run. */
export function commandInBody(commands: LeanCommand[], body: string, given = ""): LeanCommand | null {
  const from = toSource({ line: 0, character: 0 }, given).line;
  const to = from + bodyLines(body).length - 1;
  return commands.find((c) => c.line >= from && c.line <= to) ?? null;
}

/** The source line of the uses report: the line after the replay. */
function usesLine(body: string, given: string): number {
  return replayLine(body, given) + 1;
}

/**
 * The library theorems Lean reported the proof refers to (`#lii_uses`), or
 * null when there is no report. Only a note on the report's own line counts.
 */
export function usesOf(diagnostics: Diagnostic[], body: string, given = ""): string[] | null {
  const line = usesLine(body, given);
  for (const d of diagnostics) {
    if (d.severity !== "info" || d.start.line !== line) continue;
    const m = /^lii-uses: ([\s\S]*)$/.exec(d.message.trim());
    if (m) return m[1].trim() === "none" ? [] : m[1].split(",").map((n) => n.trim()).filter(Boolean);
  }
  return null;
}

/** The source line of the theorem, which the report of what Lean ran unasked is made on: above the bracket and the body. */
function statementLine(given: string): number {
  return bodyLine(given) - 2;
}

const RAN = /^lii-ran: (aesop|none)$/;

/**
 * Whether `aesop` closed a goal in the proof, named there or not
 * (lean/LeanIntoIt/Ran.lean), or null when there is no report. Only a note on
 * the theorem's own line counts, which no line of the body can make.
 */
export function ranOf(diagnostics: Diagnostic[], given = ""): "aesop" | "none" | null {
  const line = statementLine(given);
  const said = diagnostics.flatMap((d) => (d.severity === "info" && d.start.line === line ? [RAN.exec(d.message.trim())?.[1]] : []));
  return said.includes("aesop") ? "aesop" : said.includes("none") ? "none" : null;
}

/** Where, in the assembled source, a body position is. */
export function toSource(p: Position, given = ""): Position {
  return { line: p.line + bodyLine(given), character: p.character + INDENT.length };
}

/** The end of the proof: after the last tactic, where Lean reports what is left. */
export function endOfBody(body: string): Position {
  const lines = bodyLines(body);
  if (isBlank(body)) return { line: 0, character: PLACEHOLDER.length };
  return { line: lines.length - 1, character: lines[lines.length - 1].length };
}

const IDENT_CHAR = /[A-Za-z0-9_'!?\u00C0-\uFFFF]/;
const CHAR_LITERAL = /^'(\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)|[^\\'\n])'/;

/**
 * A body with its comments blanked (`code`), and with its string and
 * character literals blanked as well (`bare`). Same length and line breaks
 * as the body. Lean's own rules: `--` to the end of the line, `/- -/`
 * nesting, `"…"` with backslash escapes, raw strings `r"…"` and `r#"…"#`.
 * This is a guess from the character before each `--`, `/-`, `"` and `'`,
 * where Lean takes the longest of its tokens (`<-`, `//`, `⁻¹'` …), so the
 * two can disagree, and a disagreement can hide live code as a comment:
 * nothing that keeps Lean from running a program reads `code` alone
 * (`escapesIn` and `scratchProblems` search the whole text). The one place it
 * cannot know is a string Lean reads as interpolated (after `s!`, `m!`,
 * `throwError` …), where `{…}` is code with strings of its own: so
 * `braceInString` says where a `{` stands inside a string, and `escapesIn`
 * refuses such a body outright.
 */
export function lex(body: string): { code: string; bare: string; openComment: number | null; openString: boolean; braceInString: number | null } {
  const text = body.replace(/\r/g, "");
  // UTF-16 units, as `text[i]` indexes: a character such as 𝓝 is two of them.
  const code = text.split("");
  const bare = text.split("");
  // Blank [from, to) in the given outputs, keeping line breaks.
  const blank = (from: number, to: number, outs: string[][]) => {
    for (let k = from; k < to && k < text.length; k++) if (text[k] !== "\n") for (const o of outs) o[k] = " ";
  };
  let i = 0;
  // Where a block comment that is never closed starts, if there is one.
  let openComment: number | null = null;
  // Whether a string is opened and never closed.
  let openString = false;
  // Where the first unescaped `{` inside a "…" string is, if there is one.
  let braceInString: number | null = null;
  while (i < text.length) {
    const c = text[i];
    const next = text[i + 1];
    if (c === "-" && next === "-") {
      let j = i;
      while (j < text.length && text[j] !== "\n") j++;
      blank(i, j, [code, bare]);
      i = j;
    } else if (c === "/" && next === "-") {
      let depth = 1;
      // Lean reads past the character after `/-` without looking at it (`whitespace`, Lean/Parser/Basic.lean;
      // for `/--` and `/-!` it is the doc comment's own): `/--/` stays open, `/-/-` nests once (lii-0lv.3.13).
      let j = Math.min(i + 3, text.length);
      while (j < text.length && depth > 0) {
        const two = text.slice(j, j + 2);
        if (two === "/-") depth++;
        else if (two === "-/") depth--;
        j += two === "/-" || two === "-/" ? 2 : 1;
      }
      if (depth > 0) openComment = i;
      blank(i, j, [code, bare]);
      i = j;
    } else if (c === "r" && (i === 0 || !IDENT_CHAR.test(text[i - 1])) && /^r#*"/.test(text.slice(i, i + 40))) {
      const hashes = /^r(#*)"/.exec(text.slice(i, i + 40))![1];
      const close = text.indexOf(`"${hashes}`, i + 2 + hashes.length);
      const j = close < 0 ? text.length : close + 1 + hashes.length;
      if (close < 0) openString = true;
      blank(i, j, [bare]);
      i = j;
    } else if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') {
        if (text[j] === "{" && braceInString === null) braceInString = j;
        j += text[j] === "\\" ? 2 : 1;
      }
      if (j >= text.length) openString = true;
      j = Math.min(j + 1, text.length);
      blank(i, j, [bare]);
      i = j;
    } else if (c === "'" && (i === 0 || !IDENT_CHAR.test(text[i - 1]))) {
      const m = CHAR_LITERAL.exec(text.slice(i, i + 10));
      if (m) {
        blank(i, i + m[0].length, [bare]);
        i += m[0].length;
      } else i++;
    } else i++;
  }
  return { code: code.join(""), bare: bare.join(""), openComment, openString, braceInString };
}

/** Ways a tactic block can run a program or change Lean's settings instead of proving. A word
 *  counts wherever it ends, even at the end of a longer name: what Lean reads before it decides
 *  whether it is one (`1run_tac`, `0x_arun_tac` and `→oby_elab` are a number or a token, then
 *  `run_tac`), and no list of those has held (lii-0lv.3.14's reviews). */
const ESCAPES: { pattern: RegExp; name: string }[] = [
  // Words that run code: also as the start of a longer name, since a package may add one (Qq's
  // `by_elabq`, `run_tacq` ran IO from a proof, lii-nc7), and `bv_` for the solver's family.
  ...["run_tac", "run_cmd", "run_elab", "run_meta", "by_elab", "bv_"].map((word) => ({ pattern: new RegExp(`()${word}`), name: word })),
  // Each of these evaluates a term the proof writes, compiled, or reads a file (lii-nc7's survey: Mathlib's
  // `eval%`, `trace`, `pi_lower_bound`, `from_lrat`, `success_if_fail_with_msg`; a config structure
  // given as `config :=`, `⟨…⟩` or `.mk`, which linarith and aesop compile; Plausible's testing).
  ...["set_option", "native_decide", "unsafe", "Qq", "include_str", "config", "simp_config", "oracle", "preprocessors", "success_if_fail_with_msg", "pi_lower_bound", "pi_upper_bound", "plausible", "slim_check", "from_lrat", "lrat_proof", "dyadic_interval", "test_extern"].map((word) => ({
    pattern: new RegExp(`()${word}($|[^A-Za-z0-9_'])`),
    name: word,
  })),
  // Words that are also the end of an ordinary name (`Matrix.trace`, `Set.inclusion`): only after a
  // name and a `.` are they a name. A `.` alone is the focusing dot to Lean (`.trace x` ran it, PR #106's review).
  // A name is a letter or `_` and what follows: a number before the dot is not one (`iterate 0x2.trace`
  // is the number, the focusing dot and `trace`, which ran; PR #106's second review).
  ...["trace", "inclusion", "native"].map((word) => ({ pattern: new RegExp(`(?<!(?<![A-Za-z0-9_'])[A-Za-z_][A-Za-z0-9_']*\\.)${word}($|[^A-Za-z0-9_'])`), name: word })),
  // Core's debugger: in the server it opens a listener on this machine and waits (PR #106's review).
  { pattern: /()idbg($|[^A-Za-z0-9_'])/, name: "idbg" },
  { pattern: /eval%/, name: "eval%" },
  // A syntax quotation: no proof needs one, and it is where a command can hide from a reading of the file.
  { pattern: /`\(/, name: "`(" },
  // Parsers that read raw text, where `(`, `)` and `--` are characters, not tokens (ninth review of
  // lii-0lv.3.14): core's `html%{…}`, ProofWidgets' `jsx%{…}` and its scoped `<b>…</b>`.
  { pattern: /html%|jsx%/, name: "html% / jsx%" },
  { pattern: /ProofWidgets($|[^A-Za-z0-9_'])/, name: "ProofWidgets" },
  // Lean's own programming interface (Lean.addDecl, open Lean in …).
  { pattern: /()Lean($|[^A-Za-z0-9_'])/, name: "Lean" },
  { pattern: new RegExp(`()${THEOREM}($|[^A-Za-z0-9_'])`), name: THEOREM },
];
/** `#exit`, `#eval`, `#print` …: commands, which have no place in a proof. Not `#[1, 2]`. */
const HASH_COMMAND = /#[A-Za-z_]+/;

export interface Escape {
  /** What was found, as written. */
  name: string;
  /** 0-based body line. */
  line: number;
  /** A sentence for the learner. */
  message: string;
}

/**
 * What in a body would let it step outside a proof: see the notes at the top
 * of this file. A body with any of these is not sent to Lean at all. Strings
 * are searched too (an interpolated string holds code), so a string that
 * merely spells one of these words is refused as well; nothing is lost by it.
 */
export function escapesIn(body: string): Escape[] {
  const text = bodyLines(body).join("\n");
  const { braceInString } = lex(text);
  // The words are searched in the whole text, comments included: this reading of where a comment
  // or a string starts is a guess from the character before it, where Lean takes the longest of
  // its tokens, and a comment misread here would hide live code (lii-0lv.3.14). A comment that
  // names a refused word is refused with it.
  const found = escapesOf(text);
  // A `{` in a string may be the start of code inside an interpolated
  // string, which this reading would take for text. Nothing in a proof
  // needs one; `\{` is a brace and is fine.
  if (braceInString !== null) {
    const line = text.slice(0, braceInString).split("\n").length - 1;
    found.push({ name: "{", line, message: "A “{” inside a string is not accepted in an exercise: Lean can read what follows it as code. Write \\{ for the character itself." });
  }
  // The option spelling of native evaluation, which may run over two lines.
  const native = /()native\s*:=/.exec(text);
  if (native && !found.some((f) => f.name === "native :=")) {
    found.push({ name: "native :=", line: text.slice(0, native.index + native[1].length).split("\n").length - 1, message: "“native :=” runs a program or changes Lean's settings rather than making a proof step, so it is not accepted in an exercise. The Playground will run it." });
  }
  return found.sort((x, y) => x.line - y.line);
}

/** A proof body with its notes blanked: from a `--` at a line's start or after a space to the line's
 *  end. With no string or block comment in the body (escapesIn refuses them), Lean reads exactly
 *  these as comments; any other `--` (`<--` is the arrow `<-` then `-`) is left in. Same length. */
export function withoutNotes(body: string): string {
  return body
    .split("\n")
    .map((l) => {
      // Lean's whitespace in a line is a space (a tab is an error to it); JavaScript's \s is wider.
      const m = /(^|[ \t])--/.exec(l);
      return m ? l.slice(0, m.index + m[1].length) + " ".repeat(l.length - m.index - m[1].length) : l;
    })
    .join("\n");
}

function escapesOf(code: string): Escape[] {
  const found: Escape[] = [];
  const codeLines = code.split("\n");
  for (const [line, text] of codeLines.entries()) {
    for (const { pattern, name } of ESCAPES) {
      if (!pattern.test(text)) continue;
      const message =
        name === "`("
          ? "“`(” starts a syntax quotation, which no proof needs, so it is not accepted in an exercise."
          : name === "html% / jsx%" || name === "ProofWidgets"
          ? `“${name}” reads raw text, where a bracket or “--” is not what it looks like, so it is not accepted in an exercise.`
          : name === THEOREM
          ? `“${THEOREM}” is the name this exercise is checked under; a proof cannot use it.`
          : `“${name}” runs a program or changes Lean's settings rather than making a proof step, so it is not accepted in an exercise, in a comment either. The Playground will run it.`;
      found.push({ name, line, message });
    }
    const hash = HASH_COMMAND.exec(text);
    if (hash) found.push({ name: hash[0], line, message: `“${hash[0]}” is a command, not a proof step, so it is not accepted in an exercise, in a comment either. The Playground will run it.` });
    if (/[«»]/.test(text)) found.push({ name: "«»", line, message: "Names written in « » are not accepted in an exercise." });
  }
  // The brackets. Where Lean reads a `(` as dead (in a string, a character literal or a comment) is a
  // guess here, and eight reviews of lii-0lv.3.14 each found the guess wrong somewhere, with a body
  // that closed the proof's bracket. So what could make a `(` dead is refused instead: a string, a
  // block comment and `'('` are not accepted in a proof body, except in a note, a `--` at a line's
  // start or after a space, which with no string or block comment before it is a comment to Lean.
  const notes = withoutNotes(code);
  const lineOf = (k: number) => notes.slice(0, k).split("\n").length - 1;
  for (const [pattern, name, message] of [
    [/"/, '"', "A string is not accepted in an exercise's proof: where it ends decides what Lean reads as code. Put words in a note, after “-- ”."],
    [/\/-/, "/-", "A “/- … -/” comment is not accepted in an exercise's proof. Write a note after “-- ” instead."],
    [/'\('/, "'('", "The character “'('” is not accepted in an exercise's proof."],
  ] as const) {
    const m = pattern.exec(notes);
    if (m) found.push({ name, line: lineOf(m.index), message });
  }
  // A `(` after any `--` on its line may be in a comment, so it is not counted; every `)` is.
  let depth = 0;
  let line = 0;
  let afterDashes = false;
  for (let k = 0; k < notes.length; k++) {
    const c = notes[k];
    if (c === "\n") {
      line++;
      afterDashes = false;
    } else if (c === "-" && notes[k + 1] === "-") afterDashes = true;
    else if (c === "(" && !afterDashes) depth++;
    else if (c === ")" && --depth < 0) {
      found.push({ name: ")", line, message: "This line closes a bracket that was never opened." });
      break;
    }
  }
  return found;
}

/*
 * Fill the gap. The exercise file holds a proof with one step missing,
 * marked `<gap>`; the learner supplies what goes there and nothing else.
 * The proof Lean checks is the file's with the gap filled, and it is judged
 * exactly as a whole proof is: everything above applies to it.
 *
 * The marker is not Lean, so a proof whose gap was never filled cannot be
 * accepted, and it is not `sorry`, so a stray `sorry` is still a `sorry`.
 *
 * A fill is one line with its own brackets and strings closed and no
 * comment. That keeps it in its place for a learner's sake: it cannot close
 * a bracket of the proof around it, or comment out the lines after it.
 * Nothing rests on that for soundness. Whatever a fill manages to do to the
 * proof around it, Lean checks the whole of the result against the
 * exercise's own statement, and the three rules at the top still hold.
 */
export const GAP = "<gap>";

/** The 0-based line of a proof that holds the gap, or -1. */
export function gapLine(proof: string): number {
  return bodyLines(proof).findIndex((l) => l.includes(GAP));
}

/** Why `fill` cannot go in a gap, in a sentence for the learner, or null. */
export function fillProblem(fill: string): string | null {
  const text = fill.replace(/\r/g, "").trim();
  if (text.includes("\n")) return "The gap takes one line.";
  const { code, bare, openString } = lex(text);
  if (code !== text) return "A comment cannot go in the gap.";
  if (openString) return "A string is opened with \" and never closed.";
  const stack: string[] = [];
  for (const c of bare) {
    if (c in CLOSER) stack.push(c);
    else if (c in OPENER && stack.pop() !== OPENER[c]) return `“${c}” closes a bracket that the gap did not open.`;
  }
  if (stack.length) return `“${stack[stack.length - 1]}” opens a bracket that is not closed.`;
  return null;
}

/** The proof with its gap filled. */
export function fillBody(proof: string, fill: string): string {
  return proof.replace(GAP, () => fill.replace(/\r/g, "").trim());
}

/** Where the gap starts, as a position in the proof: the place to ask
 *  Lean what the missing step has to prove. Null when there is no gap. */
export function gapPosition(proof: string): Position | null {
  const line = gapLine(proof);
  return line < 0 ? null : { line, character: bodyLines(proof)[line].indexOf(GAP) };
}

/** The axioms ordinary mathematics in Lean rests on. Anything else (an axiom
 *  of the proof's own, `sorryAx`, the compiler's word for `native_decide`)
 *  is not a proof of the statement. */
export const ALLOWED_AXIOMS = ["propext", "Classical.choice", "Quot.sound"];

/**
 * The axioms Lean reports the theorem rests on, or null when the report is
 * missing. Only a note on the report's own line counts: a message from
 * anywhere in the body cannot stand in for it.
 */
export function axiomsOf(diagnostics: Diagnostic[], body: string, given = ""): string[] | null {
  const line = auditLine(body, given);
  for (const d of diagnostics) {
    if (d.severity !== "info" || d.start.line !== line) continue;
    if (d.message.trim() === `'${THEOREM}' does not depend on any axioms`) return [];
    const m = new RegExp(`^'${THEOREM}' depends on axioms: \\[([\\s\\S]*)\\]\\s*$`).exec(d.message.trim());
    if (m) return m[1].split(",").map((a) => a.trim()).filter(Boolean);
  }
  return null;
}

/**
 * A linter's remark: a warning or note that ends with Lean's own "this
 * linter can be disabled" line. Never an error. An error is never dropped,
 * whatever its text says: Lean quotes the learner's own names in its
 * messages, so a test on the text alone would let a proof hide its errors
 * (`exact linter.x`).
 */
const LINTER_FOOTER = /^Note: This linter can be disabled with `set_option linter\.\S+ false`\s*$/m;
export function isLinterRemark(d: { severity: string; message: string }): boolean {
  return d.severity !== "error" && LINTER_FOOTER.test(d.message);
}

const CLOSER: Record<string, string> = { "(": ")", "[": "]", "{": "}", "⟨": "⟩" };
const OPENER: Record<string, string> = { ")": "(", "]": "[", "}": "{", "⟩": "⟨" };

/** Brackets in a body that are opened and never closed, in order, each with its line. */
function unclosed(bare: string): { bracket: string; line: number }[] {
  const stack: { bracket: string; line: number }[] = [];
  const left: { bracket: string; line: number }[] = [];
  let line = 0;
  for (const c of bare) {
    if (c === "\n") line++;
    else if (c in CLOSER) stack.push({ bracket: c, line });
    else if (c in OPENER) {
      // Close the nearest bracket of this kind; anything opened inside it was never closed.
      let k = stack.length - 1;
      while (k >= 0 && stack[k].bracket !== OPENER[c]) k--;
      if (k >= 0) left.push(...stack.splice(k).slice(1));
    }
  }
  return [...left, ...stack].sort((x, y) => x.line - y.line);
}

/**
 * The body line a diagnostic belongs to. Lean reports something left open
 * where it finally gives up, which is often a later line that is fine, or
 * past the end of the body (the bracket the body sits in, the axiom line).
 * The learner needs the line that left it open.
 */
function blame(message: string, line: number, body: string): number {
  const lines = bodyLines(body);
  const count = Math.max(lines.length, 1);
  const { code, bare, openComment } = lex(lines.join("\n"));
  const open = unclosed(bare);
  // "expected ')'" and the like: the last bracket of that kind still open.
  const wanted = /expected '([)\]}⟩])'/.exec(message.split("\n")[0]);
  if (wanted) {
    const of = open.filter((o) => o.bracket === OPENER[wanted[1]]);
    if (of.length) return of[of.length - 1].line;
  }
  if (line < count) return line;
  if (/^unterminated comment/.test(message) && openComment !== null) return lines.join("\n").slice(0, openComment).split("\n").length - 1;
  if (open.length) return open[open.length - 1].line;
  const codeLines = code.split("\n");
  for (let i = codeLines.length - 1; i >= 0; i--) if (codeLines[i].trim()) return i;
  return 0;
}

/** Lean's diagnostics in body coordinates, without the linters' remarks
 *  (a learner's spacing and unused names are not the lesson) and without
 *  the axiom report, which `axiomsOf` reads. */
export function toBody(diagnostics: Diagnostic[], body: string, given = ""): BodyDiagnostic[] {
  const audit = auditLine(body, given);
  const replay = replayLine(body, given);
  const uses = usesLine(body, given);
  const first = bodyLine(given);
  const statement = statementLine(given);
  // The axiom report and the replay are the server's questions, judged on their own (judge).
  return diagnostics
    .filter((d) => !isLinterRemark(d) && !(d.severity === "info" && d.start.line === audit) && !(d.start.line === replay && /^lii-replay: /.test(d.message)) && !(d.start.line === uses && /^lii-uses: /.test(d.message)) && !(d.start.line === statement && RAN.test(d.message.trim())))
    .map((d): BodyDiagnostic => {
      const line = d.start.line - first;
      const at = line < 0 ? null : blame(d.message, line, body);
      const range = at !== null && at === line ? bodyRange(d, first, body) : null;
      return { severity: d.severity, message: d.message, line: at, ...(range ? { range } : {}) };
    });
}

/** A diagnostic's span in the body's own lines and columns, cut off at the body's end. */
function bodyRange(d: Diagnostic, first: number, body: string): { start: Position; end: Position } | null {
  // A body with no tactic is sent behind a placeholder, so its columns are not the learner's.
  if (isBlank(body)) return null;
  const lines = bodyLines(body);
  const line = d.start.line - first;
  if (line >= lines.length) return null;
  const column = (c: number) => Math.max(0, c - INDENT.length);
  const start = { line, character: Math.min(column(d.start.character), lines[line].length) };
  const last = d.end.line - first;
  const end = last >= lines.length ? { line: lines.length - 1, character: lines[lines.length - 1].length } : { line: last, character: Math.min(column(d.end.character), lines[last].length) };
  if (end.line < start.line || (end.line === start.line && end.character < start.character)) return null;
  return { start, end };
}

/*
 * `ring` on an equation it cannot prove raises no error. Mathlib's `ring`
 * is "try `ring1`, and if that fails run `ring_nf` and say so in a note":
 * the note is the same whether `ring_nf` then closed the goal or only
 * rewrote it into a standard form and left it. Left as a note, the second
 * case looks like progress on the board, when the move has failed.
 *
 * The note alone cannot tell the two apart; the goals can. `/api/check`
 * asks Lean for the goals just before and just after each such `ring`
 * (`ringNotes` says where), and `ringFailures` turns the note into an error,
 * in Lean's own sentence, where the goal `ring` ran on is still open.
 *
 * Only in a proof Lean has not accepted: where Lean raised no error, a later
 * line finished from the standard form, the proof is a proof, and nothing
 * here may say otherwise.
 */
const RING_FAILED = /The `ring` tactic failed to close the goal\./;

/** The notes of a `ring` that fell back to `ring_nf`, in a proof Lean has
 *  raised an error in. Empty for a proof with no error. */
export function ringNotes(diagnostics: Diagnostic[]): Diagnostic[] {
  if (!diagnostics.some((d) => d.severity === "error")) return [];
  return diagnostics.filter((d) => d.severity !== "error" && RING_FAILED.test(d.message));
}

/**
 * `diagnostics` with each of `notes` made an error where its `ring` left its
 * goal open. `goals` holds, for each note in turn, Lean's goals at the note's
 * start and then at its end. A `ring` that closed its goal leaves one goal
 * fewer; where Lean could not say (null), the note stays a note.
 */
export function ringFailures(diagnostics: Diagnostic[], notes: Diagnostic[], goals: (string[] | null)[]): Diagnostic[] {
  const failed = new Set(
    notes.filter((_, i) => {
      const before = goals[2 * i];
      const after = goals[2 * i + 1];
      return !!before && !!after && before.length > 0 && after.length >= before.length;
    }),
  );
  return diagnostics.map((d): Diagnostic => (failed.has(d) ? { ...d, severity: "error", message: RING_FAILED.exec(d.message)![0] } : d));
}

/** Lean's warning that something in a declaration is assumed, not proved. */
export const USES_SORRY = /declaration uses .?sorry/;
const UNSOLVED = /^unsolved goals/;

/** `try?` runs whatever closes the goal, the forbidden tactics and theorems
 *  among them, so a list that forbids anything forbids it too, and `∎`,
 *  which Lean reads as `try?`. So does `hint`, which tries every tactic
 *  registered with it (`aesop`, `tauto`, `bound`, `grind` …). */
export const SEARCH_EVERYTHING = ["try?", "∎", "hint"];

/** Words switched off with `aesop` though they run nothing themselves. Lean
 *  keeps no record of what it runs in front of `says`, or as what a `simp` is
 *  given for its side conditions (`disch`, once `discharger`; `fun_prop`'s
 *  it does record), so an `aesop` it ran unasked there would not be reported
 *  (`ranOf`). */
const UNRECORDED = ["says", "disch", "discharger"];

/**
 * Tactics that do a forbidden one's work under a name its family does not
 * cover. `aesop`'s are Mathlib's names for it with a set of rules added, most
 * of them with all its usual ones as well; `cfc_cont_tac` is `fun_prop` with
 * `aesop` proving its side conditions. The last three are words and no
 * tactics (`UNRECORDED`). `lia` (once `cutsat`) decides the same
 * arithmetic as `omega`; the others listed there run `omega` itself:
 * `fin_omega` after a rewrite (`bv_omega` too, but escapesIn refuses every
 * `bv_…`), Mathlib's `valid`, and the ones Lean keeps for termination and
 * array bounds, which any proof may call. `membership`, `closedness` and
 * `compactness` are `grind` given one extra set of facts; `sym => …`,
 * `grobner` and `vcgen` run it or its parts. Lean's helpers for termination
 * and array bounds run `simp` as well (`decreasing_with` before the steps it
 * is given). For `ring`, the others prove many of the same identities
 * (`field`'s family takes `field_simp` with it). Each brings its own family
 * too (`get_elem_tactic_extensible`). `by_contra!` and the like are the plain
 * tactic with `push Not` run on what it makes, and `pull` is `push` the other
 * way; `push_neg` is the deprecated name of `push Not`. `grind` does what `omega` does and far
 * more, so a list that forbids `omega` names it itself, as one that forbids
 * `simp` names `simpa` and one that forbids `ring` names `linarith`. Read off
 * the pinned Lean and Mathlib; `lean.test.ts` checks each there.
 */
const STAND_INS: Record<string, string[]> = {
  aesop: ["bound", "cat_disch", "continuity", "measurability", "cfc_tac", "cfc_zero_tac", "cfc_cont_tac", "finiteness", "arith_mult", "restrict_tac", ...UNRECORDED],
  omega: ["lia", "cutsat", "fin_omega", "valid", "decreasing_tactic", "decreasing_trivial", "get_elem_tactic"],
  grind: ["membership", "closedness", "compactness", "sym", "grobner", "vcgen"],
  simp: ["decreasing_with", "decreasing_tactic", "decreasing_trivial", "get_elem_tactic"],
  push: ["pull", "by_contra!", "by_cases!", "contrapose!", "wlog!"],
  push_neg: ["push", "pull", "by_contra!", "by_cases!", "contrapose!", "wlog!"],
  ring: ["module", "match_scalars", "group", "algebra", "field", "noncomm_ring", "linear_combination", "abel", "grobner"],
};

/** The tactics switched off along with `word`, which a forbid list need not name. */
export function standInsFor(word: string): string[] {
  return Object.hasOwn(STAND_INS, word) ? STAND_INS[word] : [];
}

/**
 * The forbidden names a body uses, comments removed, each as it is written
 * there. A forbidden name also forbids its family: the names that are it
 * followed by digits, by `_…` or by primes. Forbidding `simp` forbids
 * `simp_all` and `simp_intro`; `ring` forbids `ring1` and `ring_nf`;
 * `and_not_self` forbids `and_not_self_iff`; `inf_compl_eq_bot` forbids
 * `inf_compl_eq_bot'`. Tactics and lemmas come in such families (a variant,
 * the iff form, the primed form), and a list that had to name every member
 * was never finished. A name ending in `?` or `!` stands for itself only.
 * Forbidding `aesop`, `omega`, `grind`, `simp`, `ring` or `push` also forbids its stand-ins (`standInsFor`).
 *
 * An entry starting with `+` is not forbidden but let through: a member of a
 * forbidden family that the exercise means to allow (`+abs_sub_le_iff` beside
 * `abs_sub_le`). It lets through exactly that name.
 */
export function forbiddenIn(body: string, forbidden: string[]): string[] {
  const allowed = new Set(forbidden.filter((w) => w.startsWith("+")).map((w) => w.slice(1)));
  // A pattern (`*jective*`) is held to what the proof uses only (refusedUses), not to its text.
  const named = forbidden.filter((w) => !w.startsWith("+") && !isPattern(w));
  // A list that forbids anything, a pattern alone included, forbids `try?`, `∎` and `hint`, which would run what is forbidden.
  if (!forbidden.some((w) => !w.startsWith("+"))) return [];
  // Only the notes are skipped (`withoutNotes`), not what `lex` takes for a comment: Lean reads `<--` as
  // `<-` then `-`, and a forbidden tactic after it ran (tenth review of lii-0lv.3.14). A body with a
  // string or a block comment is refused by escapesIn before this is read.
  // `_root_.Not.imp` is `Not.imp` named from the top: the prefix is not part of the name.
  const code = withoutNotes(bodyLines(body).join("\n")).replace(/_root_\./g, "       ");
  const found = new Set<string>();
  for (const word of new Set([...named, ...named.flatMap(standInsFor), ...SEARCH_EVERYTHING])) {
    for (const m of code.matchAll(forbidPattern(word))) {
      if (!allowed.has(m[1])) found.add(m[1] + (m[2] ?? ""));
    }
  }
  return [...found];
}

/**
 * The forbidden tactics Lean ran without the proof naming them, read off the
 * theorems the finished proof refers to (`usesOf`). `xs[i]` has Lean prove
 * that `i` is in bounds, and it tries `omega`; some library functions take an
 * argument Lean fills in by `omega` or `lia`; and a `let rec` that calls
 * itself has Lean prove the call is on something smaller. The fact so proved
 * does the exercise's work, or can be taken out and used
 * (`generalize_proofs`), and no word in the text gives it away. But a proof
 * by `omega` refers to theorems in `Lean.Omega`, and one by `lia` or `grind`
 * to theorems in `Nat.ToInt` or `Lean.Grind`, all but the most trivial (a
 * goal that is one of the facts).
 *
 * The report covers the whole term, so an `xs[i]` in the exercise's own
 * statement whose bound took `omega` leaves the mark in every proof of it:
 * unless the bound is one of its facts, such a statement gives it itself
 * (`xs[i]'h`). For an `i : Fin n` it does so too (`xs[i]'i.isLt`): Lean
 * does not take the bound `i` carries as given. The content check refuses its
 * solution otherwise. Mathlib's `order` may finish by `omega` too, on `min`
 * and `max`, and is then refused with it.
 *
 * `lia` counts only where `grind`, which leaves the same marks, is forbidden
 * too, and nothing counts where the list lets through (`+`) a tactic that
 * does the same work. Letting through `disch` or `says`, which are no tactics,
 * lets through that word only.
 *
 * Accepted on purpose (lii-by2): `simp` and `trivial`, which `xs[i]` tries
 * before `omega`. The theorems `simp` leaves behind do not tell it apart from
 * tactics that are allowed.
 *
 * `aesop` leaves no theorems of its own either, but there Lean's record of
 * the tactics it ran tells (`ranOf`): some library definitions fill in what a
 * proof leaves out with it (`SimpleGraph.symm`, a category's laws; lii-h63).
 * Accepted on purpose: the `aesop` inside a `positivity` (for `0 < s.card`),
 * whether the learner wrote that or Lean ran it. One in an attempt the proof
 * gave up (`first`, `try`) counts all the same.
 */
export function ranUnnamed(uses: string[], forbid: string[], ran: "aesop" | "none" = "none"): string[] {
  const off = (tactic: string) => forbid.includes(tactic) && !standInsFor(tactic).some((t) => !UNRECORDED.includes(t) && forbid.includes(`+${t}`));
  const out: string[] = [];
  if (off("omega")) {
    if (uses.some((n) => n.startsWith("Lean.Omega."))) out.push("omega");
    if (forbid.includes("grind") && uses.some((n) => /^(?:Nat\.ToInt|Lean\.Grind)\./.test(n))) out.push("lia");
  }
  if (off("aesop") && ran === "aesop") out.push("aesop");
  return out.map((t) => t + RAN_FOR_YOU);
}

/** What follows the name of a tactic the learner did not write (`ranUnnamed`). */
const RAN_FOR_YOU = " (which Lean ran for you)";

/** Whether a verdict's `forbidden` holds one of these tactics as one Lean ran unasked, so the learner needs telling what to do about it. */
export function leanRanIt(forbidden: string[], ...tactics: string[]): boolean {
  return tactics.some((t) => forbidden.includes(t + RAN_FOR_YOU));
}

const FORBID_PATTERNS = new Map<string, RegExp>();

/** Tactics whose names are also the parts of a pair, or the way to build one:
 *  `h.right`, `And.intro hP hQ`. After a dot they are that, not the tactic,
 *  unless the dot may be a bullet (TERM_DOT). */
const TERMS_AFTER_A_DOT = ["intro", "left", "right"];

/** A dot that is part of a term: straight after a name or a closing bracket,
 *  in `|>.right`, or in `exact .intro hP hQ`. Any other may be a bullet, which
 *  runs the tactic after it (`skip;.intro h`, `skip <|>.left`). So may one
 *  after a number: `iterate 0x1.intro h` runs `intro` (`h.1.right` is a name
 *  first). And `exact` counts on the dot's own line only: it may be the end of
 *  a note that `withoutNotes` leaves in (`skip--exact`), with a bullet on the
 *  next line. */
const TERM_DOT = "(?:[\\p{L}\\p{N}_')⟩»›](?<!(?<![\\p{L}\\p{N}_'.])\\p{N}[\\p{L}\\p{N}_'.]*)|(?<!<)\\|>|(?<![\\p{L}\\p{N}_'.])exact +)\\.";

/** Where `word` or a member of its family is used. Group 1 is the name, group 2 a `?` or `!` after it. */
function forbidPattern(word: string): RegExp {
  let re = FORBID_PATTERNS.get(word);
  if (re) return re;
  // A symbol (`∎`) is no part of a name, so it counts wherever it stands: `by∎` runs it.
  if (!/[\p{L}\p{N}_]/u.test(word)) {
    re = new RegExp(`(${escapeRegExp(word)})()`, "gu");
    FORBID_PATTERNS.set(word, re);
    return re;
  }
  const family = /[\p{L}\p{N}_']$/u.test(word) ? "[0-9₀-₉]*(?:_[\\p{L}\\p{N}_']*|'+)?" : "";
  // Lean's names may hold letters and digits from any script (`hα`, `x₁`).
  // A name with no dot in it is also found after a dot: forbidding `zero_add`
  // forbids `Nat.zero_add` and `n.zero_add`, which are the same theorem.
  // `intro`, `left` and `right` are the exception (TERMS_AFTER_A_DOT).
  // λ, Π and Σ are Lean's own symbols, not letters of a name.
  const before = `(?:^|[λΠΣ]|[^\\p{L}\\p{N}_${word.includes(".") ? "." : ""}'?!])`;
  const asTactic = TERMS_AFTER_A_DOT.includes(word) ? `(?<!${TERM_DOT})` : "";
  re = new RegExp(`${before}${asTactic}(${escapeRegExp(word)}${family})([?!])?(?=$|[^\\p{L}\\p{N}_'])`, "gu");
  FORBID_PATTERNS.set(word, re);
  return re;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A forbid entry with a `*` in it: a pattern over the full names of the theorems a proof uses. */
export function isPattern(entry: string): boolean {
  return entry.includes("*");
}

/** A forbid pattern as a test on a full name: `*` stands for any run of characters, the rest is matched as written. */
function patternTest(entry: string): (name: string) => boolean {
  const re = new RegExp(`^${entry.split("*").map(escapeRegExp).join(".*")}$`, "u");
  return (name) => re.test(name);
}

/**
 * Theorems any proof may refer to, beside an exercise's `theorems`: the
 * logic the moves themselves produce (`hx.1` is `And.left`, a rewrite is
 * `congrArg`), not results about the exercise's subject.
 */
export const ALWAYS_ALLOWED = ["And.left", "And.right", "Iff.mp", "Iff.mpr", "Iff.rfl", "Iff.refl", "Iff.trans", "Iff.symm", "Or.elim", "Or.resolve_left", "Or.resolve_right", "Not.elim", "absurd", "congrArg", "congrFun", "congrFun'", "noConfusion_of_Nat", "Eq.symm", "Eq.trans", "Eq.subst", "Classical.byContradiction", "Decidable.byContradiction"];

/** A name in a tactic's own workings, or one Lean made up: not a theorem anyone names in a proof. */
function internal(name: string): boolean {
  return /^(?:Mathlib\.Tactic|Mathlib\.Meta|Lean|Std\.Tactic|Aesop)\./.test(name) || name.split(".").some((c) => c.startsWith("_"));
}

/**
 * The library theorems in `uses` an exercise does not allow: those its forbid
 * list names exactly, or after a namespace (tactic internals and ALWAYS_ALLOWED aside: `h.2` is
 * `And.right` to Lean, and a list that forbids writing `And.right` means the
 * name, which the text check still catches), and when it lists the
 * `theorems` it allows, every one outside them and ALWAYS_ALLOWED (an
 * entry there with a `*` is a pattern too: `Nat.*` allows the arithmetic of
 * ℕ). A definition's equation lemmas are never refused. A
 * pattern in the list (`*jective*`) refuses every used theorem whose full
 * name it matches: for a subject the library proves through structures no
 * list could name (`OrderIso.surjective`, `StrictMono.injective`), where a
 * tactic's own lemmas rule out `theorems`.
 */
export function refusedUses(uses: string[], forbid: string[], theorems: string[] = []): string[] {
  // By the name itself, not its family: a forbid list mixes tactics and
  // theorems, and forbidding the tactic `decide` must not refuse the
  // `decide_eq_true` an allowed tactic used. The family is `theorems`'s job.
  const named = forbid.filter((f) => !f.startsWith("+") && !isPattern(f));
  const patterns = forbid.filter(isPattern).map(patternTest);
  const allowed = theorems.map((t) => (isPattern(t) ? patternTest(t) : (n: string) => n === t));
  // A definition's own equation (`Function.Injective.eq_1`, `….eq_def`) is
  // what `unfold` and `rw [Function.Injective]` use: it says the definition
  // is what it is, and proves nothing else.
  const exempt = (n: string) => ALWAYS_ALLOWED.includes(n) || /\.eq_(?:def|\d+)$/.test(n);
  return uses.filter(
    (n) =>
      !exempt(n) &&
      ((!internal(n) && (named.some((w) => n === w || n.endsWith(`.${w}`)) || patterns.some((t) => t(n)))) || (allowed.length > 0 && !allowed.some((t) => t(n)))),
  );
}

export interface Verdict {
  /** Lean accepted the proof of the exercise's statement, with no `sorry`,
   *  resting only on the allowed axioms. */
  solved: boolean;
  /** The first real error (not "unsolved goals"): the last move was wrong. */
  error: BodyDiagnostic | null;
  /** The proof is fine so far but goals remain. */
  unfinished: boolean;
  /** Forbidden tactics that were used; a proof using one is not solved. */
  forbidden: string[];
  /** Why a proof Lean raised no error for is still not accepted: it steps
   *  outside a proof, rests on an axiom of its own, or Lean's axiom report
   *  never arrived. Null when there is nothing of the kind to say. */
  refusal: string | null;
}

/**
 * `axioms` is what `axiomsOf` read from the same check: the axioms the
 * theorem rests on, or null when Lean gave no report. `written` is the part
 * of the body that is the learner's own, when that is not all of it.
 * `uses` is what `usesOf` read: the library theorems the proof refers to,
 * or null when Lean gave no report. It is judged only when the whole body is
 * the learner's: where the app wrote part of the proof, the theorems that
 * part uses are the app's. `ran` is what `ranOf` read, judged in the same case.
 */
export function judge(diagnostics: BodyDiagnostic[], body: string, forbid: string[], axioms: string[] | null, replay: string | null, written = body, uses: string[] | null = [], theorems: string[] = [], ran: "aesop" | "none" | null = "none"): Verdict {
  const errors = diagnostics.filter((d) => d.severity === "error");
  const error = errors.find((d) => !UNSOLVED.test(d.message)) ?? null;
  const unfinished = !error && errors.some((d) => UNSOLVED.test(d.message));
  const sorry = diagnostics.some((d) => USES_SORRY.test(d.message));
  // The forbid list is about what the learner wrote: in a fill-the-gap
  // exercise that is the fill (`written`), not the proof around it.
  const own = written === body;
  const named = forbiddenIn(written, forbid);
  // A theorem the text already names is reported once, as written.
  const resolved = own ? refusedUses(uses ?? [], forbid, theorems).filter((n) => !named.some((w) => n === w || n.endsWith(`.${w}`))) : [];
  // Where the text names something forbidden, that is what ran, or reason enough.
  const unnamed = own && !named.length ? ranUnnamed(uses ?? [], forbid, ran ?? "none") : [];
  const forbidden = [...named, ...resolved, ...unnamed];
  const empty = isBlank(body);
  const escapes = escapesIn(body);
  const clean = !empty && errors.length === 0 && !sorry;
  const extra = (axioms ?? []).filter((a) => !ALLOWED_AXIOMS.includes(a));
  let refusal: string | null = null;
  if (escapes.length) refusal = escapes[0].message;
  else if (clean && axioms === null) refusal = "Lean stopped before it could confirm what this proof rests on, so it is not accepted.";
  else if (clean && extra.length) refusal = `This proof rests on something that was assumed, not proved (${extra.join(", ")}), so it is not accepted.`;
  else if (clean && replay === null) refusal = "Lean stopped before its kernel could check this proof a second time, so it is not accepted.";
  else if (clean && replay !== "ok") refusal = "Lean's kernel checked everything this proof added a second time, from the start, and refused part of it, so it is not accepted.";
  else if (clean && own && uses === null) refusal = "Lean stopped before it could report which theorems this proof uses, so it is not accepted.";
  else if (clean && own && ran === null) refusal = "Lean stopped before it could report which tactics it ran for this proof, so it is not accepted.";
  return { solved: clean && forbidden.length === 0 && refusal === null, error, unfinished, forbidden, refusal };
}
