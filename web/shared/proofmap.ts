// The live proof map: the proof so far as a diagram. Facts and goals are
// nodes; each line of the proof is a move node, with an arrow from the goal
// it works on, arrows from the facts its line names, and arrows to the goals
// and facts it makes. A goal no move has worked on and that is still there is
// open; a goal whose moves closed every goal they made is done.
//
// Built from Lean's goals around each line (web/server/check.ts asks for them
// with `map`): the goals at the line's start (the first is the one it works
// on) and at its end. Lean's goal ids say which goals a line made: those
// after it that were not there before it. Pure.
//
// The layout keeps every node where it was when a line is added after it:
// rows go down in proof order, a goal stays in its parent's lane, and a
// second goal made by one move takes a new lane to the right.

import { isObject, type Goal } from "./goals.ts";
import type { IdGoal } from "./interactive.ts";

/** A goal as the map needs it: Lean's id for it, and its facts one per name. */
export interface MapGoal {
  id: string | null;
  caseName?: string;
  target: string;
  facts: { name: string; type: string; inserted?: true }[];
}

/** Lean's goals around one line of the proof (0-based in the body). */
export interface StepGoals {
  line: number;
  text: string;
  before: MapGoal[];
  after: MapGoal[];
  /** Lean refused the line: its goal is still to prove. It draws no move, unless
   *  it is the head of a block whose lines Lean still ran (\`induction n with\`
   *  missing a case). Neither the statement nor the goal of a step it is written inside of is ever done. */
  refused?: true;
  /** All Lean has against a refused line is that it leaves these goals, which are also
   *  among those the last step lists as left over: its own goal, or others it led to. */
  leaves?: MapGoal[];
  /** Lean let the line pass with its goal assumed, not proved: a `sorry`, or an
   *  `apply?` that found no finished line. No goal is left after it, but the
   *  goal it worked on is never done. */
  unproved?: true;
}

export interface MapNode {
  id: string;
  kind: "fact" | "goal" | "move";
  label: string;
  /** The body line that wrote it; null for what the statement gives. */
  line: number | null;
  /** Goal: open (nothing has worked on it yet), worked (a move has, and
   *  something it led to is still open) or done. Move: closes (it finished
   *  its goal outright) or not. */
  state?: "open" | "worked" | "done" | "closes";
  /** Grid place: column (-1 is the facts column, then one per lane) and row. */
  col: number;
  row: number;
}

export interface MapEdge {
  from: string;
  to: string;
  /** uses: a fact a move names; acts: the goal a move works on; makes: what a move produced. */
  kind: "uses" | "acts" | "makes";
}

export interface ProofMap {
  nodes: MapNode[];
  edges: MapEdge[];
  /** Columns of goal lanes (the facts column aside) and rows, for the drawing's size. */
  lanes: number;
  rows: number;
}

/** A Goal (structured, with its id) as the map's MapGoal: objects (`P Q :
 *  Prop`, `n : ℕ`) are left out, the rest one fact per name. */
export function mapGoal({ id, goal }: IdGoal | { id: null; goal: Goal }): MapGoal {
  return {
    id,
    ...(goal.caseName ? { caseName: goal.caseName } : {}),
    target: goal.target,
    facts: goal.hypotheses.filter((h) => !isObject(h)).flatMap((h) => h.names.map((name) => ({ name, type: h.type, ...(h.inserted ? { inserted: true as const } : {}) }))),
  };
}

const IDENT = /[A-Za-z_À-ɏͰ-Ͽἀ-῿][A-Za-z0-9_'!?À-ɏͰ-Ͽἀ-῿₀-₉]*/gu;

/** The names a line of Lean writes: identifiers, whole. */
export function namesInLine(text: string): Set<string> {
  return new Set(text.replace(/--.*$/, "").match(IDENT) ?? []);
}

/** A line without its comment. */
const codeOf = (text: string) => text.replace(/--.*$/, "").trimEnd();
/** A case, or a pattern of a `fun` or `intro`. */
const CASE = /^\s*\|/;
/** A line that ends by opening a block. */
const OPENS = /(\bwith|\bby|=>|:=)\s*$/;
/** A line that splits a goal into the `|` cases under it. */
const SPLITS = /\bwith\s*(\||$)/;
/** `case inl a =>` and `next a =>`: the goal's case name (none for `next` and `case _`). */
const FOCUS = /^\s*(?:[·•.]\s+)?(?:next\b|case'?\s+([^\s=|]+))[^|]*?=>/;
/** A tactic that turns to another goal than the first, where a tactic can stand (not `fun next =>`, `Or.swap`). */
const turnsBy = (words: string, then = "") => new RegExp(`(?:^|[;(|{>·•]|\\b(?:try|repeat|focus|all_goals|any_goals))\\s*(?:${words})(?![\\p{L}\\p{N}_.!?])${then}`, "u");
const REORDERS = turnsBy("on_goal|pick_goal|swap|rotate_left|rotate_right|next|case'?");
/** One that goes into a goal: Lean then lists only what is left of that one. */
const GOES_INTO = turnsBy("on_goal|next|case'?", ".*=>");
/** A line after which the goal it works on goes on, with more facts or another target. */
const GOES_ON = /(?:^|[;|>·•]|\b(?:try|all_goals|any_goals))\s*(?:(?:have|haveI|let|letI|obtain|rcases|replace|suffices)\b|(?:refine|apply)\b.*\?_)/;
/** How many brackets a text leaves open. */
const openIn = (text: string): number => (text.match(/[([{⟨]/g)?.length ?? 0) - (text.match(/[)\]}⟩]/g)?.length ?? 0);
/** Where the outermost `by` starts that a line ends inside of, where Lean lists only the goals of that `by`; -1 if it ends
 *  in none. A line may have others, closed (`f (by simp)`) or inside that one (`by apply f; exact g (by`). */
const openBy = (code: string): number => {
  const open = (at: number) => {
    let depth = 0;
    return [...code.slice(at)].every((c) => (depth += openIn(c)) >= 0);
  };
  return [...code.matchAll(/\bby\b/g)].find((m) => open(m.index))?.index ?? -1;
};
/** Where on its line the step starts whose `by` that is: after a `=>` or a bullet, if there is one. */
const startOf = (code: string): number =>
  (/^.*?(?:=>|[·•.{(])\s*(?=(?:have|haveI|let|letI|obtain|rcases|replace|suffices|refine|apply)\b)/.exec(code.slice(0, Math.max(0, openBy(code)))) ?? /^\s*/.exec(code)!)[0].length;
/** Whether that `by` is in a bracket of its line: where the bracket closes, the `by` has ended. */
const byInBracket = (code: string): boolean => openIn(code.slice(0, Math.max(0, openBy(code)))) > 0;
/** A line that is the rest of the one before it, or the case of a split: it starts as no tactic does. */
const RESTS = /^\s*(?:[^\s\p{L}_·•.({⟨)\]}⟩]|\.(?!\s)|(?:at|with|using|from|then|else|in|generalizing)(?![\p{L}\p{N}_.'!?]))/u;
/** What a step brings in, before the `:` of its type: a name, a pattern, or nothing (`this`). */
const BRINGS = /^(have|haveI|let|letI|obtain|replace|suffices)(?![\p{L}\p{N}_.])\s*([^:]*?)\s*:(?!=)\s*(.*?)\s*(?::=|\bfrom\b|\bby\b|$)/u;
/** A line that leaves its term or tactic to be finished on the next. */
const UNENDED = /(?:<;>|<\||\|>|[$;,=+*/<>≤≥∧∨→↔↦∘▸({[⟨|-]|\b(?:by|exact|refine|apply|from|fun|at|with|using|show|rw|simp only|if|then|else|do|try|first|repeat|focus|all_goals|any_goals))$/;
/** What may fail without an error: Lean takes back what was done in it. */
const ATTEMPT = /(?<![.\w])(?:try|first|repeat|iterate|any_goals|solve|fail_if_success)\b/;
/** What runs the lines in it more than once: Lean lists the goals of every run on them together. */
const REPEATS = /(?<![.\w])(?:repeat|iterate|all_goals|any_goals)\b/;
/** A line that only holds the ones under it: an error in them is an error of the proof. */
const HOLDS = /^\s*(?:[·•.]\s|\||case\b|next\b)|\b(?:by|with)$/;
/** A bullet: Lean lists the goals beside it before the line, but the line cannot touch them. */
const BULLET = /^\s*[·•.]\s/;
/** A `calc` that is the tactic, not a term inside one (`have k := calc …`). */
const CALC_TACTIC = /^\s*(?:(?:[·•.(|]|try|repeat|first|any_goals|all_goals|exact|refine|(?:case\b|next\b|\|)[^|=]*=>)\s*)*calc\b(?!\.)/;
/** A line with a `calc` in it, and not only the goal a short one leaves (`case calc.step =>`). */
const CALC = /(?<!\.)\bcalc\b(?!\.)/;

const WORDS = /[\p{L}_][\p{L}\p{N}_'!?✝₀-₉⁰¹²³⁴-⁹]*|\S/gu;
/** Whether two texts are the same but for names Lean made up (`n✝`), which `case … =>` renames. */
const sameButNames = (a: string, b: string): boolean => {
  const [x, y] = [a.match(WORDS) ?? [], b.match(WORDS) ?? []];
  return x.length === y.length && x.every((w, i) => w === y[i] || w.includes("✝") || y[i].includes("✝"));
};
/** Whether two case names are one, or one a case of the other (`left` may go on as `left.inr`). */
const within = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`);
/** Whether two goals say the same, one perhaps read from an error's text (no id). */
const sameGoal = (a: MapGoal, b: MapGoal): boolean => {
  const said = (g: MapGoal) => [g.target.replace(/\s+/g, " "), ...g.facts.map((f) => f.name).sort()].join("\n");
  return said(a) === said(b) && (!a.caseName || !b.caseName || a.caseName === b.caseName);
};
/** Whether `b` is the goal `a` with names given to what Lean named itself. */
const renamed = (a: MapGoal, b: MapGoal): boolean =>
  sameButNames(a.target, b.target) && a.facts.length === b.facts.length && a.facts.every((f, i) => sameButNames(`${f.name} : ${f.type}`, `${b.facts[i].name} : ${b.facts[i].type}`));

/**
 * The map of a proof: `start`, the goals before any line (the statement),
 * and `steps`, Lean's goals around each line it ran, in order, those it
 * refused marked (web/server/check.ts proofMapOf).
 *
 * The goal a line works on is the first at its start (inside a bullet or a
 * \`case\`, Lean shows the one in focus first); \`all_goals\` and \`<;>\` work on
 * every goal they close. A goal first seen inside a block (\`| zero => …\`
 * after \`induction n with\`, the rest of the proof after \`have h : P := by\`)
 * was made by the line that opened the block.
 *
 * `accepted`: Lean accepts the whole proof, so every goal in it is done, also
 * where its lines do not show how (one block run for two cases, a `calc`
 * inside a `rw`).
 */
export function buildMap(start: MapGoal[], steps: StepGoals[], accepted = false): ProofMap {
  const nodes: MapNode[] = [];
  const edges: MapEdge[] = [];
  const byId = new Map<string, MapNode>();
  const add = (n: MapNode) => {
    nodes.push(n);
    byId.set(n.id, n);
    return n;
  };
  /** Each goal's node, by Lean's goal id. */
  const goalNode = new Map<string, MapNode>();
  /** The goal each goal node was last seen as, in the order they were drawn. */
  const goalAt = new Map<MapNode, MapGoal>();
  let lanes = 0;
  /** Facts by name and type: one node for a fact, however many goals carry it. */
  const factNode = new Map<string, MapNode>();
  let factRow = 0;
  const factKey = (f: { name: string; type: string }) => `${f.name} : ${f.type}`;
  const putFact = (f: { name: string; type: string }, row: number, line: number | null): MapNode => {
    const key = factKey(f);
    const had = factNode.get(key);
    if (had) return had;
    const at = Math.max(factRow, row);
    factRow = at + 1;
    const n = add({ id: `fact:${key}`, kind: "fact", label: `${f.name} : ${f.type}`, line, col: -1, row: at });
    factNode.set(key, n);
    return n;
  };
  const putGoal = (g: MapGoal, col: number, row: number, line: number | null, key: string, named: boolean): MapNode => {
    const n = add({ id: `goal:${key}`, kind: "goal", label: `${named && g.caseName ? `${g.caseName}: ` : ""}⊢ ${g.target}`, line, state: "open", col, row });
    if (g.id) goalNode.set(g.id, n);
    goalAt.set(n, g);
    return n;
  };

  // The statement: its facts, and the goal (a proof starts with one).
  for (const g of start.slice(0, 1)) for (const f of g.facts) putFact(f, 0, null);
  start.forEach((g, i) => {
    putGoal(g, lanes++, 0, null, g.id ?? `start${i}`, false);
  });

  /** What each goal node led to, to tell done from worked. */
  const children = new Map<string, string[]>();
  const worked = new Set<string>();
  /** Goals whose block Lean refused, or that a line left assumed: whatever is
   *  drawn under them, not done. */
  const blocked = new Set<string>();
  /** Goals a line ended inside the `by` of a `have` on, with that line: not done until
   *  Lean shows how they go on. */
  const goingOn = new Map<MapNode, StepGoals>();
  let row = 1;
  /** Lines that open a block (`induction n with`, `have h : P := by`): the
   *  goals inside it are made by that line, though Lean shows them only on
   *  the lines in the block. */
  const heads: { step: StepGoals; from: MapNode; acted: MapGoal; move: MapNode | null; inline: boolean }[] = [];
  /** A head that proves a part on its own line (\`have h : P := by simp\`)
   *  makes only the goal the proof goes on with: the same target, with every
   *  fact it had. Not the next case of an \`induction … with\` it sits in. */
  const continues = (h: (typeof heads)[number], g: MapGoal) => !h.inline || (g.target === h.acted.target && h.acted.facts.every((f) => g.facts.some((k) => sameButNames(factKey(k), factKey(f)))));

  /** Whether `g` is the goal head `h` worked on, gone on: its case (`left` may go on as `left.inr`), its target and its facts. */
  const goesOnAs = (h: (typeof heads)[number], g: MapGoal): boolean =>
    (!h.acted.caseName || within(g.caseName ?? "", h.acted.caseName)) && g.target === h.acted.target && h.acted.facts.every((f) => g.facts.some((k) => sameButNames(factKey(k), factKey(f))));
  /** Whether goal `g` can be what head `h`'s goal goes on as: with the fact the step brings in (`have k`), or for
   *  `suffices` without it. How the lines are set does not always tell (`by …; exact let q := …`, then `q` under
   *  the `have`). True where the line does not say what fact to look for. */
  const reaches = (h: (typeof heads)[number], g: MapGoal): boolean => {
    const code = codeOf(h.step.text);
    // What Lean lists at the end of a line inside of a `by` is that `by`'s own, but for the rest of a `⟨by …,`.
    if (!(code.endsWith(",") && byInBracket(code)) && h.step.after.some((a) => a.id === g.id) && !h.step.before.some((b) => b.id === g.id)) return false;
    const step = BRINGS.exec(code.slice(startOf(code)));
    if (!step) return true;
    const [, word, pattern, type] = step;
    const names = pattern ? [...namesInLine(pattern)] : ["this"];
    // `_` and `rfl` give no name, and an object (`n : ℕ`) is no fact.
    if (names.some((n) => n === "_" || n === "rfl") || isObject({ names, type })) return true;
    const had = new Set(h.acted.facts.map(factKey));
    const brought = g.facts.some((f) => names.includes(f.name) && (!had.has(factKey(f)) || g.facts.length > h.acted.facts.length));
    return word === "suffices" ? !brought : brought;
  };
  /** Draw goals under head `h`, wherever Lean first shows them: a part to prove in its block, or
   *  (`goes`) what its own goal goes on as. */
  const goOn = (h: (typeof heads)[number], goals: MapGoal[], goes: boolean): void => {
    h.move ??= putMove(h.step, [h.from], h.acted, false);
    // It finished its own part, not the goal it worked on: that goes on below.
    if (h.inline) delete h.move.state;
    // A fact that lost its name to a new one is not one more.
    putMade(h.move, [h.from], goals, h.step.line, (f) => !(f.name.includes("✝") && h.acted.facts.some((k) => sameButNames(factKey(k), factKey(f)))));
    // (Of a line run for several goals, this is one of them only.)
    if (goes && goals.some((g) => reaches(h, g)) && !enclosing(REPEATS, h.step).length) goingOn.delete(h.from);
  };

  /** A move node for a line, on the goals it works on, with arrows from the facts it names. */
  const putMove = (step: StepGoals, from: MapNode[], acted: MapGoal, closes: boolean): MapNode => {
    const move = add({ id: `move:${step.line}`, kind: "move", label: step.text.trim().replace(/^[·•]\s*/, ""), line: step.line, ...(closes ? { state: "closes" as const } : {}), col: from[0].col, row: row++ });
    for (const f of from) {
      edges.push({ from: f.id, to: move.id, kind: "acts" });
      worked.add(f.id);
    }
    const names = namesInLine(step.text);
    for (const f of acted.facts) {
      if (!names.has(f.name)) continue;
      const fact = factNode.get(factKey(f)) ?? putFact(f, 0, null);
      edges.push({ from: fact.id, to: move.id, kind: "uses" });
    }
    if (enclosing(ATTEMPT, step).length) attempts.push({ move, on: from });
    return move;
  };
  /** Goals a move made: each a node under it (the first in its lane, the rest
   *  in new lanes), with the facts Lean marks new on them (or, for a goal
   *  first seen inside a block, the facts not drawn yet). */
  const putMade = (move: MapNode, parents: MapNode[], made: MapGoal[], line: number, fresh: (f: MapGoal["facts"][number]) => boolean) => {
    // A case name tells apart the goals one move made (`left`, `right`); when
    // they all have the same one (`apply` names them all `a`) it is noise.
    const named = new Set(made.map((g) => g.caseName ?? "")).size > 1;
    const first = !edges.some((e) => e.from === move.id && e.kind === "makes" && byId.get(e.to)?.kind === "goal");
    const kids = made.map((g, i) => {
      const n = putGoal(g, i === 0 && first ? move.col : lanes++, row, line, g.id!, named);
      edges.push({ from: move.id, to: n.id, kind: "makes" });
      return n.id;
    });
    if (made.length) row++;
    for (const p of parents) children.set(p.id, [...(children.get(p.id) ?? []), ...kids]);
    const seen = new Set<string>();
    for (const g of made) {
      for (const f of g.facts) {
        if (!fresh(f) || seen.has(factKey(f)) || factNode.has(factKey(f))) continue;
        seen.add(factKey(f));
        edges.push({ from: move.id, to: putFact(f, row - 1, line).id, kind: "makes" });
      }
    }
  };

  // Something was assumed or refused, so the statement is not proved, wherever that line is drawn.
  if (steps.some((s) => s.unproved || s.refused)) for (const n of nodes) if (n.kind === "goal") blocked.add(n.id);

  /** Every line so far: how far in it starts (past a bullet), whether Lean had a
   *  goal there (the middle of a step often has none), and, once drawn, its move and
   *  the goals that works on. A line that draws nothing is here
   *  too: `| succ k ih =>` ends the case before it. */
  const lines: { step: StepGoals; indent: number; text: string; goal: boolean; drawn: { move: MapNode; on: MapNode[] } | null }[] = [];
  /** A `calc` line (`_ = c := h`) and a case (`| inr b => …`) are inside their step even when level with it. */
  const indentOf = (text: string) => /^\s*(?:[·•.]\s+)?/.exec(text)![0].length + (/^\s*[_|]\s/.test(text) ? 1 : 0);
  /** Whether the step last begun, no further in than `indent`, has a bracket still open. */
  const unclosed = (indent: number) => {
    const text = lines.slice(Math.max(0, lines.findLastIndex((l) => l.goal && l.indent <= indent))).map((l) => codeOf(l.text)).join("\n");
    return openIn(text) > 0;
  };
  /** Whether a line goes on with the step before it, though no further in. It is
   *  known by Lean having no goal there, or only the goal that comes after the
   *  step, or by how the line before it ends. For a refused line only how the
   *  lines before it end counts (`fun h =>`, an open bracket): a tactic of its
   *  own that fails has no goal there either when the step before it finished
   *  (`no goals`). */
  const goesOn = (step: StepGoals): boolean =>
    (!step.refused && (!step.before.length || (step.after.some((g) => g.id === step.before[0].id) && step.after.every((g) => step.before.some((b) => b.id === g.id))))) ||
    (step.refused && (/=>$/.test(codeOf(lines.at(-1)?.text ?? "")) || unclosed(indentOf(step.text)))) ||
    /(?::=|<\||[([{⟨,])\s*$/.test((lines.at(-1)?.text ?? "").replace(/--.*$/, ""));
  /** The moves drawn whose step a line is written inside of, innermost first:
   *  going up, each line set in less than those below it. A line that goes on
   *  with the step before it may start no further in than that step does
   *  (`exact id <|` then `sorry`): see `goesOn`. */
  const around = (step: StepGoals): { move: MapNode; on: MapNode[] }[] => {
    let indent = indentOf(step.text);
    let above = lines.length;
    const found: { move: MapNode; on: MapNode[] }[] = [];
    if (goesOn(step)) {
      // The line the step starts on, drawn or not: a bare `calc` draws nothing,
      // and the line drawn before it belongs to another goal.
      const near = lines.findLastIndex((l) => l.goal && l.indent <= indent);
      above = near >= 0 ? near : lines.findLastIndex((l) => l.goal);
      if (above < 0) return found;
      const start = lines[above];
      if (start.drawn) found.push(start.drawn);
      indent = start.indent;
    }
    for (const l of lines.slice(0, above).reverse()) {
      if (l.indent >= indent) continue;
      indent = l.indent;
      if (l.drawn) found.push(l.drawn);
    }
    return found;
  };
  /** Cases refused on their own line, whose goal is not drawn, each with the goal that was split. */
  const inSplit = new Map<StepGoals, MapNode>();
  /** Goals a `case … =>` or `next … =>` has already taken up. */
  const focused = new Set<MapNode>();
  /** What a goal said before a `case` line gave its facts names, which is how Lean lists it when it is left over. */
  const unnamed = new Map<MapNode, MapGoal>();
  /** The goals Lean listed before and after each line so far, in its order. */
  const listed: MapGoal[][] = [];
  /** The goal a `case inl a =>` or `next a =>` works on. Lean gives it a new id
   *  when the line names something in it, so it is found by its case name and by
   *  what it says, among the goals nothing has worked on yet: the first of them
   *  in the last list of Lean's that has any (`swap` and the like reorder them). */
  const focus = (step: StepGoals, acted: MapGoal): MapNode | undefined => {
    const tag = FOCUS.exec(step.text)![1];
    const named = (g: MapGoal) => !tag || tag === "_" || g.caseName === tag || !!g.caseName?.endsWith(`.${tag}`);
    const fits = new Set([...goalAt].map(([n, g]) => [n, unnamed.get(n) ?? g] as const).filter(([n, g]) => !worked.has(n.id) && !focused.has(n) && named(g) && renamed(g, acted)).map(([n]) => n));
    const nodes = (list: MapGoal[]) => list.flatMap((g) => (g.id && goalNode.has(g.id) ? [goalNode.get(g.id)!] : [])).filter((n) => fits.has(n));
    const last = listed.findLast((list) => nodes(list).length);
    return last && nodes(last)[0];
  };
  /** Show a goal and its facts from here on with the names a `case` line gave them. */
  const rename = (goal: MapNode, now: MapGoal): void => {
    const was = goalAt.get(goal)!;
    goal.label = goal.label.replace(/⊢ [^]*$/, () => `⊢ ${now.target}`);
    was.facts.forEach((f, i) => {
      const [old, key] = [factKey(f), factKey(now.facts[i])];
      const fact = factNode.get(old);
      if (old === key || !fact || factNode.has(key)) return;
      // Another goal may have the fact under its old name: then this is one more.
      if ([...goalAt].some(([n, g]) => n !== goal && g.facts.some((k) => factKey(k) === old))) {
        const more = putFact(now.facts[i], goal.row, fact.line);
        for (const e of edges.filter((e) => e.to === fact.id && e.kind === "makes")) edges.push({ ...e, to: more.id });
        return;
      }
      const id = `fact:${key}`;
      for (const e of edges) {
        if (e.from === fact.id) e.from = id;
        if (e.to === fact.id) e.to = id;
      }
      byId.delete(fact.id);
      fact.id = id;
      fact.label = key;
      byId.set(id, fact);
      factNode.delete(old);
      factNode.set(key, fact);
    });
    if (!unnamed.has(goal)) unnamed.set(goal, was);
    goalAt.set(goal, now);
    goalNode.set(now.id!, goal);
  };
  /** The goals Lean says are still to prove when the proof ends. */
  const left = steps.filter((s) => s.refused && !s.text).flatMap((s) => s.before);
  /** Whether Lean shows a goal again after line `i`. */
  const again = (g: MapGoal, i: number): boolean => steps.slice(i + 1).some((s) => s.before.some((b) => b.id === g.id));
  /** The lines with a word of this kind in them, among a line and those it is inside of, innermost first. */
  const enclosing = (word: RegExp, step: StepGoals): typeof lines => {
    let indent = Infinity;
    return lines.slice(0, lines.findIndex((l) => l.step.line === step.line) + 1).reverse().filter((l) => {
      if (l.indent >= indent) return false;
      indent = l.indent;
      return word.test(codeOf(l.text));
    });
  };
  /** Whether what a line does may fail without an error of the proof: it is in an attempt, or in something else this does not know. */
  const mayFail = (step: StepGoals): boolean => enclosing(ATTEMPT, step).length > 0 || enclosing(/^/, step).some((l) => l.step !== step && !HOLDS.test(codeOf(l.text)));
  /** The moves drawn inside an attempt, and the goals each worked on. */
  const attempts: { move: MapNode; on: MapNode[] }[] = [];
  /** Take back a move of an attempt that failed, with all that came of it. */
  const undo = ({ move, on }: (typeof attempts)[number]): void => {
    const gone = new Set([move.id]);
    for (const id of gone) for (const e of edges) if (e.from === id && (e.kind === "acts" || (e.kind === "makes" && byId.get(e.to)!.kind === "goal"))) gone.add(e.to);
    const stays = [...goalAt].filter(([n]) => !gone.has(n.id));
    for (const e of edges) if (e.kind === "makes" && gone.has(e.from) && !stays.some(([, g]) => g.facts.some((f) => `fact:${factKey(f)}` === e.to))) gone.add(e.to);
    const kept = <T,>(list: T[], keep: (x: T) => boolean) => list.splice(0, list.length, ...list.filter(keep));
    kept(edges, (e) => !gone.has(e.from) && !gone.has(e.to));
    kept(nodes, (n) => !gone.has(n.id));
    kept(attempts, (a) => !gone.has(a.move.id));
    kept(heads, (h) => !gone.has(h.from.id));
    for (const h of heads) if (h.move && gone.has(h.move.id)) h.move = null;
    for (const l of lines) if (l.drawn && gone.has(l.drawn.move.id)) l.drawn = null;
    for (const [id, n] of goalNode) if (gone.has(n.id)) goalNode.delete(id);
    for (const n of [...goalAt.keys()]) if (gone.has(n.id)) goalAt.delete(n);
    for (const [key, n] of factNode) if (gone.has(n.id)) factNode.delete(key);
    for (const id of gone) for (const at of [byId, children]) at.delete(id);
    for (const n of on) {
      children.set(n.id, (children.get(n.id) ?? []).filter((c) => !gone.has(c)));
      if (!edges.some((e) => e.from === n.id && e.kind === "acts")) worked.delete(n.id);
      goingOn.delete(n);
    }
    const drawn = nodes.filter((n) => n.kind !== "fact");
    row = Math.max(0, ...drawn.map((n) => n.row)) + 1;
    lanes = Math.max(0, ...drawn.map((n) => n.col)) + 1;
  };
  /** Whether Lean lists as left over a goal a failed attempt was drawn to work on: more
   *  goals like it than are drawn open. */
  const leftOver = (n: MapNode): boolean => {
    const like = (g: MapGoal) => sameGoal(g, unnamed.get(n) ?? goalAt.get(n)!);
    return left.filter(like).length > [...goalAt].filter(([o, g]) => !worked.has(o.id) && like(g)).length;
  };
  /** Whether a goal is still to prove after line `i`: Lean shows it again, or as left
   *  over (\`over\`: a goal alike may be the one left), or does so with a goal it came from (a `try` that failed took back the steps
   *  between, and the goal with them). */
  const still = (g: MapGoal, i: number, over: boolean): boolean => {
    const listed = over ? left : [];
    if (again(g, i) || listed.some((l) => sameGoal(l, g))) return true;
    let from = [goalNode.get(g.id!)!.id];
    while (from.length) {
      from = [...children].filter(([, kids]) => kids.some((k) => from.includes(k))).map(([id]) => id);
      // Goals of one proof are often alike (`cases` leaves the target as it was), so here the facts' types count too.
      const said = (f: MapGoal) => f.facts.map((k) => factKey(k).replace(/\s+/g, " ")).sort().join("\n");
      if ([...goalAt].some(([n, a]) => from.includes(n.id) && (again(a, i) || listed.some((l) => sameGoal(l, a) && said(l) === said(a))))) return true;
    }
    return false;
  };
  /** The goals drawn that line `i` finished, among `goals`, those there before it. Not those Lean
   *  only does not list after it, as the line is inside of another (a `by`, `{`, `focus`, `next`):
   *  it lists them on a later line, or as left over, more like them than are still there. */
  const finished = (goals: MapGoal[], step: StepGoals, i: number): MapGoal[] =>
    goals.filter((g) => {
      const like = (list: MapGoal[]) => list.filter((o) => sameGoal(o, g)).length;
      return g.id && goalNode.has(g.id) && !step.after.some((a) => a.id === g.id) && !again(g, i) && like(left) <= like(step.after);
    });
  /** Whether line `i` comes after the step that line `h` starts and leaves inside of a `by`: every bracket is
   *  closed, and the block `h` is in goes on, which Lean wants where `h` starts (its `have`, after a `=>` or a
   *  bullet) or further out, and not with the rest of a term or a tactic. */
  const past = (h: StepGoals, i: number): boolean => {
    const from = steps.indexOf(h);
    if (i <= from) return false;
    const code = codeOf(h.text);
    const line = codeOf(steps[i].text);
    const open = openIn(steps.slice(from, i).map((s) => codeOf(s.text)).join("\n"));
    // (A line that only closes the bracket: Lean shows there the goal after it.)
    if (byInBracket(code) && /^\s*[)\]}⟩]+$/.test(line) && open + openIn(line) <= 0) return true;
    if (open > 0 || RESTS.test(line) || UNENDED.test(codeOf(steps[i - 1].text))) return false;
    const at = line.search(/\S/);
    // The `by` may have its block on the lines below it, as far left as `h`.
    if (/\bby$/.test(code) && (from + 1 >= i || at >= steps[from + 1].text.search(/\S/))) return false;
    return at === startOf(code) || at <= indentOf(h.text);
  };
  /** The line whose `by`, inside a bracket (`have k : Q := g (by`), line `i` ends by closing the
   *  bracket: the outermost, with its goal still to go on. Lean shows that goal again at the end of line `i`. */
  const closedBy = (i: number): (typeof heads)[number] | undefined => {
    // The step goes on after the bracket (`exact hP) <| by`).
    if (UNENDED.test(codeOf(steps[i].text)) || openBy(codeOf(steps[i].text)) >= 0) return undefined;
    const open = (h: StepGoals, to: number) => openIn(steps.slice(steps.indexOf(h), to).map((s) => codeOf(s.text)).join("\n")) > 0;
    // Open at the end of every line from the `by` to here: not a bracket a line after it opened.
    return heads.find((h) => goingOn.get(h.from) === h.step && byInBracket(codeOf(h.step.text)) && !open(h.step, i + 1) && steps.slice(steps.indexOf(h.step), i).every((_, k) => open(h.step, steps.indexOf(h.step) + k + 1)));
  };
  /** Of some heads, those whose goal is still to go on when line `i` starts. Several may be, each
   *  with its own (`have … := by …`, then `case' right => have … := by …`). */
  const waitingAt = (some: typeof heads, i: number) => some.filter((h) => goingOn.get(h.from) === h.step && past(h.step, i));
  /** The head a goal comes from: `last`, unless it is of another's case (`left`, not `right`), or
   *  reads as what another's goal goes on as, and not `last`'s. */
  const ownerOf = <H extends (typeof heads)[number] | undefined>(g: MapGoal, last: H, waiting: typeof heads): H | (typeof heads)[number] => {
    if (!last) return last;
    const ofCase = (h: (typeof heads)[number]) => !!g.caseName && !!h.acted.caseName && within(g.caseName, h.acted.caseName);
    const others = waiting.filter((h) => h !== last && !listedAt(h, g));
    const named = last.acted.caseName && g.caseName && !ofCase(last) ? others.filter(ofCase) : [];
    return named.findLast((h) => goesOnAs(h, g)) ?? named.at(-1) ?? (goesOnAs(last, g) && !listedAt(last, g) ? last : others.findLast((h) => goesOnAs(h, g))) ?? last;
  };
  /** Whether Lean listed a goal before a head's line, which then did not make it. */
  const listedAt = (h: (typeof heads)[number], g: MapGoal): boolean => h.step.before.some((b) => b.id === g.id);
  /** Draw new goals each under the head it comes from, `last` where nothing says otherwise; `acted`, if given, under `last`. */
  const share = (goals: MapGoal[], last: (typeof heads)[number], waiting: typeof heads, acted?: MapGoal): void => {
    const owners = goals.map((g) => (g === acted ? last : ownerOf(g, last, waiting)));
    for (const h of new Set(owners)) {
      const own = goals.filter((g, i) => owners[i] === h && (g === acted || !listedAt(h, g)));
      if (own.length) goOn(h, own, true);
    }
  };
  /** The `calc`s a line is written inside of, innermost last. On the lines of its
   *  steps Lean shows no goal of the `calc`'s own, only those that wait beside it
   *  (`outside`) and those the `by` of a step opens, which the `calc` makes. One
   *  with nothing on its own line (`calc` alone) is drawn at its first step.
   *  Lean does not say on any line that a `calc` failed inside a `try` or a
   *  `first`: its goal is then `still` there, `on` is empty, and nothing is drawn. */
  const calcs: { line: (typeof lines)[number]; end: number; on: MapNode[]; acted: MapGoal; outside: Set<string | null> }[] = [];
  for (const [at, sent] of steps.entries()) {
    while (calcs.length && at >= calcs.at(-1)!.end) calcs.pop();
    const calc = calcs.at(-1);
    let step = sent;
    if (calc && (!sent.before.length || calc.outside.has(sent.before[0].id))) {
      step = { ...sent, before: [], after: sent.after.filter((g) => !calc.outside.has(g.id)) };
      if (calc.on.length) calc.line.drawn ??= { move: putMove(calc.line.step, calc.on, calc.acted, true), on: calc.on };
      const made = step.refused ? [] : step.after.filter((g) => g.id && !goalNode.has(g.id));
      if (made.length && calc.line.drawn) {
        delete calc.line.drawn.move.state;
        putMade(calc.line.drawn.move, calc.line.drawn.on, made, step.line, (f) => !!f.inserted);
      }
    }
    // The steps this line is inside of (`exact ⟨hP,` then `sorry⟩`, `have h : P :=`
    // then `sorry`) assumed it too, or were refused with it.
    if (step.unproved || step.refused) for (const d of around(step)) {
      delete d.move.state;
      for (const n of d.on) blocked.add(n.id);
    }
    // An attempt that failed was taken back: Lean shows its goals again, or lists them as left over.
    for (const a of [...attempts]) if (attempts.includes(a) && a.on.every((n) => (step.refused && !step.text ? leftOver(n) : step.before.some((g) => g.id && goalNode.get(g.id) === n)))) undo(a);
    // A goal drawn under the line with the `by` that Lean lists again after the `by` is no part proved in it:
    // it is what the goal before it goes on as (`⟨by exact h,` lists it already, with the rest of the bracket below).
    for (const h of waitingAt(heads, at)) {
      const made = new Set(edges.filter((e) => e.from === h.move?.id && e.kind === "makes").map((e) => e.to));
      if (step.before.some((g) => g.id && made.has(goalNode.get(g.id)?.id ?? "") && h.step.after.some((a) => a.id === g.id) && reaches(h, g)) && !enclosing(REPEATS, h.step).length) goingOn.delete(h.from);
    }
    const goesOnAt = goesOn(step);
    const line: (typeof lines)[number] = { step, indent: indentOf(step.text), text: step.text, goal: step.before.length > 0, drawn: null };
    lines.push(line);
    let acted = step.before[0];
    const draws = !step.refused || OPENS.test(codeOf(step.text));
    if (!draws && CASE.test(step.text)) {
      // A case refused on its own line (`| inr b => exact foo`) draws no goal: the
      // split it belongs to, the nearest line above that is not a case
      // (or is one that splits again, `| inr r => cases r with`), is not done.
      const indent = step.text.search(/\S/);
      const above = lines.slice(0, -1).findLast((l) => l.text.search(/\S/) <= indent && (!CASE.test(l.text) || /\bwith$/.test(codeOf(l.text))));
      const split = heads.findLast((h) => h.step === above?.step);
      if (split && /\bwith$/.test(codeOf(split.step.text))) {
        blocked.add(split.from.id);
        if (step.before.length) inSplit.set(step, split.from);
      }
      continue;
    }
    if (!acted?.id) continue;
    const known = new Set<string | null>([...goalNode.keys(), ...step.before.map((g) => g.id)]);
    let from = goalNode.get(acted.id);
    if (!from && FOCUS.test(step.text)) {
      from = focus(step, acted);
      if (!from) continue;
      rename(from, acted);
      // In an attempt, another line may take it up again.
      if (!enclosing(ATTEMPT, step).length) focused.add(from);
    }
    listed.push(step.before, step.after);
    if (!from) {
      // A refused line inside a step (`by exact foo)`) has a goal of its own, which no head made.
      if (!draws && (goesOnAt || lines.slice(0, -1).findLast((l) => l.goal && l.indent <= line.indent)?.indent !== line.indent)) continue;
      // First seen inside a block: made by the last line before it, no more
      // indented, that opened one (for \`| succ k ih => …\`, \`induction n with\`).
      const indent = step.text.search(/\S/);
      // A case is never made by the case before it, but by the line that split the goal.
      const isCase = CASE.test(step.text);
      const over = heads.filter((h) => h.step.line > (calc?.line.step.line ?? -1) && h.step.line < step.line && h.step.text.search(/\S/) <= indent);
      const above = over.filter((h) => continues(h, acted) && !(isCase && CASE.test(h.step.text) && !SPLITS.test(codeOf(h.step.text))));
      const last = (isCase ? above.findLast((h) => SPLITS.test(codeOf(h.step.text))) : undefined) ?? above.at(-1);
      const waiting = waitingAt(over, at);
      const head = isCase ? last : ownerOf(acted, last, waiting);
      if (head) {
        // The goal itself again, not the part proved in the `by`: all it goes on as (`obtain a | b := by …`),
        // and what the others that wait go on as.
        if (waiting.includes(head)) share([acted, ...step.before.slice(1).filter((g) => g.id && !goalNode.has(g.id))], head, waiting, acted);
        else goOn(head, [acted], false);
      } else if (calc?.line.drawn && draws) {
        // Or by the `calc` it is written inside of.
        delete calc.line.drawn.move.state;
        putMade(calc.line.drawn.move, calc.line.drawn.on, [acted], step.line, () => true);
      } else continue;
      from = goalNode.get(acted.id)!;
    }
    // Its goal is still to prove; the line itself did nothing.
    if (!draws) continue;
    // \`all_goals t\`, \`t <;> u\`: the line works on every goal before it, not the first only.
    // So does each line of a block Lean runs for several.
    const rerun = enclosing(REPEATS, step).findLast((l) => l !== line);
    const every = !!rerun || /^\s*(all_goals|any_goals)\b|<;>/.test(step.text);
    // A line that may have turned to another goal worked on those Lean no longer lists.
    const near = BULLET.test(step.text) ? step.before.slice(0, 1) : step.before;
    let turned: MapNode[] = [];
    if (!every && near.length > 1 && REORDERS.test(codeOf(step.text).trim())) {
      const gone = finished(near, step, at);
      // It went into one goal, and Lean does not say which: neither is shown worked on.
      if (GOES_INTO.test(codeOf(step.text).trim()) && gone.length !== 1 && !near.every((g) => step.after.some((a) => a.id === g.id))) continue;
      if (gone.length) {
        turned = gone.map((g) => goalNode.get(g.id!)!);
        [from, acted] = [turned[0], gone[0]];
      }
    }
    const old = new Set(step.before.map((g) => g.id));
    // In a block run more than once, a goal one run made is there before the next.
    const there = rerun ? new Set(rerun.step.before.map((g) => g.id)) : old;
    const made = step.after.filter((g, i) => g.id && !there.has(g.id) && !goalNode.has(g.id) && step.after.findIndex((a) => a.id === g.id) === i);
    const kept = step.after.some((g) => g.id === acted.id);
    // Where it closes the bracket a `by` is in, what it leaves is not its own, but what the goal before the `by` goes on as.
    const closed = made.length && !kept ? closedBy(at) : undefined;
    const goneOn = closed ? made.splice(0) : [];
    const on = every ? finished(near, step, at).map((g) => goalNode.get(g.id!)!) : turned.length ? turned : [from];
    // A line that opens a block, or (\`have h : P := by linarith\`) proves a
    // part on the spot: the rest of the proof comes back under a new goal.
    const code = codeOf(step.text);
    const ends = OPENS.test(code);
    const inline = !ends && /:=\s*by\b/.test(code);
    // Or it ends inside the `by` of a `have`: its goal goes on, which Lean does not list yet.
    const later = GOES_ON.test(code.trim()) && openBy(code) >= 0;
    const opens = ends || inline || later;
    if (CALC.test(code) && !step.refused) {
      // Its steps end at a line no further in, or at the next `|` of the `first` or the
      // split it is in: not at a `|` inside one of the steps, which is further in than they are.
      const first = steps[at + 1]?.text.search(/\S/) ?? 0;
      const under = steps.findIndex((s, i) => i > at && (indentOf(s.text) <= line.indent || (/^\s*\|\s/.test(s.text) && s.text.search(/\S/) < first)));
      const end = under < 0 ? steps.length : under;
      if (end > at + 1) {
        const tactic = CALC_TACTIC.test(code);
        const goals = every ? near : [acted];
        const on = tactic ? goals.filter((g) => goalNode.has(g.id!) && !still(g, at, mayFail(step))).map((g) => goalNode.get(g.id!)!) : [];
        calcs.push({ line, end, on, acted, outside: new Set([...known, ...(tactic ? [] : step.after.map((g) => g.id))]) });
        if (tactic && !on.length) continue;
      }
    }
    if (later) for (const n of on.length ? on : [from]) goingOn.set(n, step);
    // A line that leaves the goal it works on as it was, and makes nothing, is
    // the head of a step written over several lines: drawn when its block shows what it made.
    if (kept && !made.length) {
      if (opens) heads.push({ step, from, acted, move: null, inline });
      if (step.refused) blocked.add(from.id);
      continue;
    }
    const move = putMove(step, on.length ? on : [from], acted, !made.length && !step.unproved && !later);
    line.drawn = { move, on: on.length ? on : [from] };
    if (step.unproved) for (const n of on.length ? on : [from]) blocked.add(n.id);
    if (opens) heads.push({ step, from, acted, move, inline });
    // New: what Lean marks new, and a fact whose type the line changed
    // (\`obtain ⟨k, rfl⟩ := hp\` puts \`2 * k\` for \`p\` everywhere), which it
    // does not mark: one no goal before the line had.
    const had = new Set(step.before.flatMap((g) => g.facts.map(factKey)));
    putMade(move, on.length ? on : [from], made, step.line, (f) => !!f.inserted || !had.has(factKey(f)));
    // (Those that waited when the step with the bracket began.)
    if (closed) share(goneOn, closed, waitingAt(heads, steps.indexOf(closed.step)));
  }

  // Done: worked on, and everything it led to done (a move that made nothing closed it).
  const memo = new Map<string, boolean>();
  const done = (id: string): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    memo.set(id, false);
    const ok = worked.has(id) && !blocked.has(id) && !goingOn.has(byId.get(id)!) && (children.get(id) ?? []).every(done);
    memo.set(id, ok);
    return ok;
  };
  // What Lean lists as still to prove is drawn open somewhere. Where it is not, the map
  // missed how a goal went on, and no goal that reads like it is called done.
  const reads = (a: MapGoal, b: MapGoal) => sameButNames(a.target, b.target) && (!a.caseName || !b.caseName || within(a.caseName, b.caseName));
  // The goal of a case refused on its own line is not drawn: the goal that was split stands for it, and for no other.
  // Of what such a case leaves, that is the one goal which is its own, perhaps with more facts.
  const over = [...left];
  const facts = (g: MapGoal) => g.facts.map(factKey);
  for (const [s] of inSplit) {
    const own = s.leaves?.find((l) => reads(l, s.before[0]) && facts(s.before[0]).every((f) => facts(l).includes(f)));
    const at = own ? over.findIndex((l) => sameGoal(l, own) && facts(l).join("\n") === facts(own).join("\n")) : -1;
    if (at >= 0) over.splice(at, 1);
  }
  const split = new Set(inSplit.values());
  // (A refused line that leaves its own goal has it in `left` already.)
  const toProve = [...over, ...steps.filter((s) => s.refused && s.text && !inSplit.has(s)).flatMap((s) => s.before.slice(0, 1).filter((g) => (!g.id || !goalNode.has(g.id)) && !s.leaves?.some((l) => reads(l, g))))];
  const missed = toProve.filter((g) => toProve.filter((o) => reads(o, g)).length > [...goalAt].filter(([n, o]) => !done(n.id) && !split.has(n) && !(children.get(n.id) ?? []).some((c) => !done(c)) && reads(o, g)).length);
  for (const [n, g] of goalAt) if (missed.some((o) => reads(o, g))) blocked.add(n.id);
  memo.clear();
  for (const n of nodes) if (n.kind === "goal") n.state = accepted || done(n.id) ? "done" : worked.has(n.id) ? "worked" : "open";

  return { nodes, edges, lanes: Math.max(lanes, 1), rows: nodes.reduce((m, n) => Math.max(m, n.row + 1), 1) };
}
