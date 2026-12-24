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
 */
export function buildMap(start: MapGoal[], steps: StepGoals[]): ProofMap {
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
  let row = 1;
  /** Lines that open a block (`induction n with`, `have h : P := by`): the
   *  goals inside it are made by that line, though Lean shows them only on
   *  the lines in the block. */
  const heads: { step: StepGoals; from: MapNode; acted: MapGoal; move: MapNode | null; inline: boolean }[] = [];
  /** A head that proves a part on its own line (\`have h : P := by simp\`)
   *  makes only the goal the proof goes on with: the same target, with every
   *  fact it had. Not the next case of an \`induction … with\` it sits in. */
  const continues = (h: (typeof heads)[number], g: MapGoal) => !h.inline || (g.target === h.acted.target && h.acted.facts.every((f) => g.facts.some((k) => factKey(k) === factKey(f))));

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
    return (text.match(/[([{⟨]/g)?.length ?? 0) > (text.match(/[)\]}⟩]/g)?.length ?? 0);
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
  for (const step of steps) {
    // The steps this line is inside of (`exact ⟨hP,` then `sorry⟩`, `have h : P :=`
    // then `sorry`) assumed it too, or were refused with it.
    if (step.unproved || step.refused) for (const d of around(step)) {
      delete d.move.state;
      for (const n of d.on) blocked.add(n.id);
    }
    const goesOnAt = goesOn(step);
    const line: (typeof lines)[number] = { step, indent: indentOf(step.text), text: step.text, goal: step.before.length > 0, drawn: null };
    lines.push(line);
    const acted = step.before[0];
    const draws = !step.refused || OPENS.test(codeOf(step.text));
    if (!draws && CASE.test(step.text)) {
      // A case refused on its own line (`| inr b => exact foo`) draws no goal: the
      // split it belongs to, the nearest line above that is not a case
      // (or is one that splits again, `| inr r => cases r with`), is not done.
      const indent = step.text.search(/\S/);
      const above = lines.slice(0, -1).findLast((l) => l.text.search(/\S/) <= indent && (!CASE.test(l.text) || /\bwith$/.test(codeOf(l.text))));
      const split = heads.findLast((h) => h.step === above?.step);
      if (split && /\bwith$/.test(codeOf(split.step.text))) blocked.add(split.from.id);
      continue;
    }

    // If acted is undefined (no before goals reported by Lean), try to find a context
    // from a previous block (e.g., inside a calc or case block).
    let actuallyActed = acted;
    if (!actuallyActed && step.before.length === 0) {
      // Find the block this line is inside of
      const indent = indentOf(step.text);
      // Look for a previous line that is less indented and opened a block
      const prevBlock = lines.slice(0, -1).reverse().find((l) => {
        if (!l.goal || l.indent >= indent || !l.step.before.length) return false;
        // Check if this line left its goal unchanged and made no new goals
        const pOld = new Set(l.step.before.map((g) => g.id));
        const pMade = l.step.after.filter((g) => g.id && !pOld.has(g.id));
        const pKept = l.step.after.some((g) => g.id === l.step.before[0]!.id);
        // A line that leaves its goal unchanged and makes no new goals is a block opener
        return pKept && pMade.length === 0;
      });

      if (prevBlock && prevBlock.step.before[0]) {
        // Found a previous block; use its goal
        actuallyActed = prevBlock.step.before[0];
        // If this block wasn't drawn, draw it now so lines inside can attach
        if (!prevBlock.drawn && actuallyActed.id) {
          const prevFrom = goalNode.get(actuallyActed.id);
          if (prevFrom) {
            const move = putMove(prevBlock.step, [prevFrom], actuallyActed, false);
            prevBlock.drawn = { move, on: [prevFrom] };
          }
        }
      }
    }

    if (!actuallyActed?.id) continue;
    let from = goalNode.get(actuallyActed.id);
    if (!from) {
      // A refused line inside a step (`by exact foo)`) has a goal of its own, which no head made.
      if (!draws && (goesOnAt || lines.slice(0, -1).findLast((l) => l.goal && l.indent <= line.indent)?.indent !== line.indent)) continue;
      // First seen inside a block: made by the last line before it, no more
      // indented, that opened one (for \`| succ k ih => …\`, \`induction n with\`).
      const indent = step.text.search(/\S/);
      const head = [...heads].reverse().find((h) => h.step.line < step.line && h.step.text.search(/\S/) <= indent && continues(h, actuallyActed));
      if (!head) continue;
      head.move ??= putMove(head.step, [head.from], head.acted, false);
      // It finished its own part, not the goal it worked on: that goes on below.
      if (head.inline) delete head.move.state;
      putMade(head.move, [head.from], [actuallyActed], head.step.line, () => true);
      from = goalNode.get(actuallyActed.id)!;
    }
    // Its goal is still to prove; the line itself did nothing.
    if (!draws) continue;
    const old = new Set(step.before.map((g) => g.id));
    const made = step.after.filter((g) => g.id && !old.has(g.id) && !goalNode.has(g.id));
    const kept = step.after.some((g) => g.id === actuallyActed.id);
    // \`all_goals t\`, \`t <;> u\`: the line works on every goal before it, not the first only.
    const every = /^\s*(all_goals|any_goals)\b|<;>/.test(step.text);
    const after = new Set(step.after.map((g) => g.id));
    const on = every ? step.before.filter((g) => g.id && !after.has(g.id) && goalNode.has(g.id)).map((g) => goalNode.get(g.id!)!) : [from];
    // A line that opens a block, or (\`have h : P := by linarith\`) proves a
    // part on the spot: the rest of the proof comes back under a new goal.
    const code = codeOf(step.text);
    const ends = OPENS.test(code);
    const inline = !ends && /:=\s*by\b/.test(code);
    const opens = ends || inline;
    // A line that leaves the goal it works on as it was, and makes nothing, is
    // the head of a step written over several lines: drawn when its block shows what it made.
    if (kept && !made.length) {
      if (opens) heads.push({ step, from, acted, move: null, inline });
      if (step.refused) blocked.add(from.id);
      continue;
    }
    const move = putMove(step, on.length ? on : [from], actuallyActed, !made.length && !step.unproved);
    line.drawn = { move, on: on.length ? on : [from] };
    if (step.unproved) for (const n of on.length ? on : [from]) blocked.add(n.id);
    if (opens) heads.push({ step, from, acted: actuallyActed, move, inline });
    // New: what Lean marks new, and a fact whose type the line changed
    // (\`obtain ⟨k, rfl⟩ := hp\` puts \`2 * k\` for \`p\` everywhere), which it
    // does not mark: one no goal before the line had.
    // If step.before is empty (line inside a block), use actuallyActed's facts
    const beforeFacts = step.before.length > 0 ? step.before : [actuallyActed];
    const had = new Set(beforeFacts.flatMap((g) => g.facts.map(factKey)));
    putMade(move, on.length ? on : [from], made, step.line, (f) => !!f.inserted || !had.has(factKey(f)));
  }

  // Done: worked on, and everything it led to done (a move that made nothing closed it).
  const memo = new Map<string, boolean>();
  const done = (id: string): boolean => {
    if (memo.has(id)) return memo.get(id)!;
    memo.set(id, false);
    const ok = worked.has(id) && !blocked.has(id) && (children.get(id) ?? []).every(done);
    memo.set(id, ok);
    return ok;
  };
  for (const n of nodes) if (n.kind === "goal") n.state = done(n.id) ? "done" : worked.has(n.id) ? "worked" : "open";

  return { nodes, edges, lanes: Math.max(lanes, 1), rows: nodes.reduce((m, n) => Math.max(m, n.row + 1), 1) };
}
