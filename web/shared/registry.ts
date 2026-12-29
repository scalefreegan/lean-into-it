import { isLadder, onBoard } from "./ladder.ts";
import { checkExpr } from "./expr.ts";
import { stateBlocks } from "./goals.ts";
import { isMove } from "./moves.ts";
import { readInterval, readPoint } from "./numberline.ts";
import { escapesIn, fillBody, fillProblem, GAP, lex } from "./proof.ts";
import { splitStatement, valuesProblem } from "./truefalse.ts";
import { lettersOf, MAX_LETTERS, parseFormula } from "./truthtable.ts";
import { optionProblem } from "./recognize.ts";
import { readSteps } from "./paired.ts";
import { parseTerm, unboundedNear } from "./limits.ts";
import { readArrows } from "./arrows.ts";
import { readSetDiagram } from "./setdiagram.ts";
import { MAX_LABEL, MAX_NODES as MAX_BLUEPRINT, MAX_PER_ROW, readBlueprint } from "./blueprint.ts";
import { evaluate as evalExpr, parseExpr } from "./expr.ts";
import { MAX_NODES, readStepper } from "./stepper.ts";

// The catalogue of widgets a lesson may embed and exercise kinds it may
// declare, with the parameters each accepts. This file is the single source
// of truth: the loader validates content against it, docs/CONTENT.md
// describes it for authors (human and agent), the Gallery page (#/gallery)
// lists it, and the UI implements it. Adding a widget or an exercise kind
// starts here: the two name types below are what make the UI's component
// tables (web/src/widgets/registry.ts, web/src/exercises/registry.ts)
// fail to compile until the new entry has a component.

/** How a parameter value is checked. `x[]` means a list of x. */
export type ParamType =
  | "string" // one line of text
  | "text" // text that may run over several lines (Lean code, a proof)
  | "number"
  | "boolean"
  | "string[]"
  | "number[]"
  | "move[]" // ids from web/shared/moves.ts: ["intro", "exact"]
  | "state" // a proof state as Lean prints it: facts, then a line starting ⊢
  | "expr[]" // expressions in x: ["2x + 1", "x^2"] (web/shared/expr.ts)
  | "range" // two numbers, the smaller first: [-5, 5]
  | "point[]" // numbers on a line, each optionally labelled: [0, "1/2", "sqrt(2): √2"]
  | "interval[]" // ["(2, 4)", "[0, 1]", "(-inf, 3]"]
  | `enum:${string}` // one of a|b|c
  | `enum[]:${string}`; // a list drawn from a|b|c

export interface ParamSpec {
  type: ParamType;
  required?: boolean;
  /** Shown in the Gallery and in a refusal; keep it to one line. */
  doc: string;
  /** Bounds for a `number` (or each entry of a `number[]`), inclusive. */
  min?: number;
  max?: number;
  /** The number must be whole. */
  integer?: boolean;
}
export type ParamSpecs = Record<string, ParamSpec>;
export type Params = Record<string, unknown>;

export interface WidgetSpec {
  doc: string;
  params: ParamSpecs;
  /** Parameters the Gallery renders the widget with. Each must pass the
   *  checks (registry.test.ts), so they double as examples for authors. */
  examples: Params[];
  /** Checks that involve more than one parameter. */
  check?: (params: Params) => string[];
}

export interface ExerciseSpec {
  doc: string;
  /** The words above an exercise of this kind: "Prove it". */
  label: string;
  params: ParamSpecs;
  /** Whole exercises of this kind, for authors (docs/CONTENT-REFERENCE.md
   *  prints them). Each must pass the checks and load (reference.test.ts),
   *  and Lean must accept it, a board example line by line as the board
   *  writes it (lean.test.ts). */
  examples: Params[];
  check?: (params: Params) => string[];
}

/** An expression in x, or why it cannot be read. */
function readFunction(source: string): ReturnType<typeof parseExpr> | string {
  try {
    return parseExpr(source);
  } catch (e) {
    return `\`function\`: ${(e as Error).message}`;
  }
}

/** For the limit explorers: the function reads, and f(a) exists when no limit is given. */
function limitAt(p: Params): string[] {
  if (typeof p.function !== "string" || typeof p.at !== "number") return [];
  const f = readFunction(p.function);
  if (typeof f === "string") return [f];
  if (typeof p.limit !== "number" && !Number.isFinite(evalExpr(f, p.at))) return [`\`function\` has no value at x = ${p.at}: give the \`limit\` it approaches there`];
  const x = p.x;
  if (Array.isArray(x) && typeof x[0] === "number" && typeof x[1] === "number" && !(x[0] < p.at && p.at < x[1])) return [`\`at\` (${p.at}) must be inside the \`x\` range shown`];
  return [];
}

/** A widget block's own key: `type:` names the widget, so no parameter may
 *  be called that (YAML would refuse the duplicate key). */
export const WIDGET_KEYS = ["type"] as const;
/** What every exercise carries whatever its kind. A kind's parameters may
 *  not reuse these names. */
export const EXERCISE_KEYS = ["id", "kind", "title", "concept"] as const;

export type WidgetType = "proof-state" | "move-list" | "plot" | "number-line" | "square-of-sum" | "truth-table" | "induction-dominoes" | "informal-formal" | "epsilon-delta" | "secant-tangent" | "riemann-sum" | "sequence-limit" | "set-diagram" | "function-arrows" | "program-stepper" | "blueprint-graph";

/** At most this many curves on one plot: each has its own line style. */
export const MAX_CURVES = 4;

const LISTS = `def len : List ℕ → ℕ
  | [] => 0
  | _ :: xs => len xs + 1

def app : List ℕ → List ℕ → List ℕ
  | [], ys => ys
  | x :: xs, ys => x :: app xs ys`;

const pair = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length === 2 ? (v as [number, number]) : null);

export const WIDGETS: Record<WidgetType, WidgetSpec> = {
  "proof-state": {
    doc: "A proof state drawn as the proof board draws it: what it is about, the facts in hand on teal cards, the goal on an amber card. For showing a state in the prose where no proof is being asked for.",
    params: {
      state: { type: "state", required: true, doc: "The state as Lean prints it: one `name : statement` line per fact, then `⊢ goal`. A blank line starts another goal; `case name` may come first." },
      caption: { type: "string", doc: "One line shown under the cards." },
    },
    examples: [
      { state: "P Q R : Prop\nhPQ : P → Q\nhQR : Q → R\n⊢ P → R" },
      { state: "case left\nP Q : Prop\nhP : P\nhQ : Q\n⊢ P\n\ncase right\nP Q : Prop\nhP : P\nhQ : Q\n⊢ Q", caption: "After constructor on the goal P ∧ Q: two goals, the first one in full." },
    ],
  },
  "move-list": {
    doc: "Some of the proof board's moves, each with the sentence that says what it does. For a lesson's summary, or for introducing a move before the exercise that uses it.",
    params: {
      moves: { type: "move[]", required: true, doc: "The moves to list, by id, in the order to show them." },
    },
    examples: [{ moves: ["intro", "apply", "exact"] }, { moves: ["ring", "linarith", "positivity"] }],
  },
  plot: {
    doc: "The graph of one or more functions of x. A point can be moved along the curves to read off values; the view can be dragged, zoomed and reset.",
    params: {
      functions: { type: "expr[]", required: true, doc: `The functions to draw, at most ${MAX_CURVES}: \`["2x + 1", "x^2"]\`. Arithmetic, powers, abs or |…|, sqrt, sin, cos, tan, exp, log, pi, e.` },
      x: { type: "range", doc: "The stretch of the x-axis shown at first. Default [-5, 5]." },
      y: { type: "range", doc: "The stretch of the y-axis shown at first. Default: fitted to the curves." },
      domain: { type: "range", doc: "Draw the curves only for x between these two numbers, as for a function looked at on an interval." },
      trace: { type: "number", doc: "Where the movable point starts on the x-axis. Default: the middle of the view." },
      caption: { type: "string", doc: "One line shown under the graph." },
    },
    examples: [
      { functions: ["2x + 1"], x: [-3, 3] },
      { functions: ["x^2", "|x|"], x: [-3, 3], trace: -1, caption: "Two functions that come down on the left of 0 and go up on the right." },
      { functions: ["2x + 1", "3"], x: [-1, 2], y: [-1, 5], domain: [0, 1], caption: "Between x = 0 and x = 1 the line stays under height 3." },
      { functions: ["1/x"], x: [-4, 4], y: [-4, 4] },
    ],
    check: (p) => {
      const out: string[] = [];
      if (Array.isArray(p.functions) && p.functions.length > MAX_CURVES) out.push(`\`functions\` has ${p.functions.length} functions, and a plot can tell at most ${MAX_CURVES} apart`);
      const x = pair(p.x) ?? [-5, 5];
      const domain = pair(p.domain);
      if (domain && (domain[1] <= x[0] || domain[0] >= x[1])) out.push(`\`domain\` [${domain.join(", ")}] is outside the part of the x-axis shown, [${x.join(", ")}]`);
      if (typeof p.trace === "number" && (p.trace < x[0] || p.trace > x[1])) out.push(`\`trace\` ${p.trace} is outside the part of the x-axis shown, [${x.join(", ")}]`);
      else if (typeof p.trace === "number" && domain && (p.trace < domain[0] || p.trace > domain[1])) out.push(`\`trace\` ${p.trace} is outside \`domain\` [${domain.join(", ")}], where the curves are drawn`);
      return out;
    },
  },
  "number-line": {
    doc: "A number line with points, intervals and distances marked on it. With `probe`, a point x that can be moved along the line, with a readout of where it is.",
    params: {
      range: { type: "range", doc: "The stretch of the line shown. Default [-5, 5]." },
      points: { type: "point[]", doc: 'Points to mark: a number, or text giving a number and the label to write above it, as in `[0, 1, "1/2", "sqrt(2): √2"]`.' },
      intervals: { type: "interval[]", doc: 'Stretches to shade, in interval notation: `["(2, 4)", "[0, 1]", "(-inf, 3]"]`. A round bracket leaves the end out, a square one includes it.' },
      distance: { type: "range", doc: "Two numbers a and b: draws the distance between them and labels it |a − b|." },
      via: { type: "number", doc: "With `distance`: a third point b. Also draws the distances from a to b and from b to c, the detour of the triangle inequality." },
      near: { type: "number[]", doc: "A centre c and a radius r, as `[3, 1]`: shades the points within r of c, the window |x − c| < r." },
      probe: { type: "number", doc: "Where a movable point x starts. The readout says where x is, which intervals it is in, and how far it is from the centre of `near`." },
      caption: { type: "string", doc: "One line shown under the line." },
    },
    examples: [
      { range: [-3, 4], points: [0, 1, "1/2", "sqrt(2): √2", "pi: π", "-7/3"] },
      { range: [0, 6], distance: [2, 5], points: ["2: a", "5: b"], caption: "The distance from 2 to 5 is 3, whichever way you subtract." },
      { range: [0, 8], distance: [1, 3], via: 6, points: ["1: a", "3: c", "6: b"], caption: "From a to c directly, and by way of b." },
      { range: [0, 6], near: [3, 1], probe: 3.4, caption: "The points within 1 of 3." },
      { range: [-5, 5], intervals: ["(-inf, -1]", "(2, 4)"], probe: 0 },
    ],
    check: (p) => {
      const out: string[] = [];
      const [lo, hi] = pair(p.range) ?? [-5, 5];
      const on = (v: number) => v >= lo && v <= hi;
      const off = (what: string) => `${what} is off the line, which runs from ${lo} to ${hi}`;
      for (const source of Array.isArray(p.points) ? p.points : []) {
        const point = readPoint(source);
        if (point && !on(point.value)) out.push(off(`the point ${JSON.stringify(source)}`));
      }
      for (const source of Array.isArray(p.intervals) ? p.intervals : []) {
        const i = readInterval(source);
        // Off the line unless some point of it is on the line: an end on the edge counts only if it is included.
        if (typeof i !== "string" && (i.hi < lo || i.lo > hi || (i.hi === lo && !i.hiClosed) || (i.lo === hi && !i.loClosed))) out.push(off(`the interval ${source}`));
      }
      const distance = pair(p.distance);
      if (distance && !(on(distance[0]) && on(distance[1]))) out.push(off(`\`distance\` [${distance.join(", ")}]`));
      if (typeof p.via === "number") {
        if (!distance) out.push("`via` needs `distance`: it is the point the detour between those two goes through");
        else if (!on(p.via)) out.push(off(`\`via\` ${p.via}`));
      }
      if (p.near !== undefined && p.near !== null) {
        const near = pair(p.near);
        if (!near) out.push("`near` must be two numbers, a centre and a radius, like [3, 1]");
        else if (!(near[1] > 0)) out.push("`near`: the radius must be more than 0");
        else if (!(on(near[0] - near[1]) && on(near[0] + near[1]))) out.push(off(`the window of \`near\`, from ${near[0] - near[1]} to ${near[0] + near[1]},`));
      }
      if (typeof p.probe === "number" && !on(p.probe)) out.push(off(`\`probe\` ${p.probe}`));
      return out;
    },
  },
  "truth-table": {
    doc: "The truth table of a formula built from letters with and, or, not, implies and iff: one row for every way of making the letters true or false. With `fill`, the learner fills in the formula's column and checks it. A table checks every case, one by one; a proof argues once for all of them.",
    params: {
      formula: { type: "string", required: true, doc: "The formula: one-letter propositions (not T or F) with `∧ ∨ ¬ → ↔`, or `/\\ \\/ ~ -> <->`, `True`, `False` and brackets, as in `(p → q) ∧ ¬q → ¬p`. At least one connective, at most five letters. As in Lean, a chain of ↔ needs brackets." },
      steps: { type: "boolean", doc: "Show a column for each part of the formula, innermost first, before the whole. Default true." },
      fill: { type: "boolean", doc: "The learner fills in the formula's own column (each cell T or F), then checks it against the table. Default false: the table is shown complete." },
      caption: { type: "string", doc: "One line shown under the table." },
    },
    examples: [
      { formula: "p → q", steps: false, caption: "An implication is false in one row only: true, then false." },
      { formula: "(p → q) ∧ ¬q → ¬p", caption: "True in every row: modus tollens holds whatever p and q are." },
      { formula: "¬(p ∧ q) ↔ ¬p ∨ ¬q", fill: true },
    ],
    check: (p) => {
      if (typeof p.formula !== "string") return [];
      const f = parseFormula(p.formula);
      if (typeof f === "string") return [`\`formula\`: ${f}`];
      if (f.op === "var" || f.op === "const") return ["`formula` needs at least one connective: a single letter's table is just the letter"];
      const letters = lettersOf(f);
      return letters.length > MAX_LETTERS ? [`\`formula\` has ${letters.length} letters; at most ${MAX_LETTERS} (${2 ** MAX_LETTERS} rows) fit`] : [];
    },
  },
  "set-diagram": {
    doc: "A Venn diagram of two or three sets, with the regions a formula names shaded. With `against`, a second diagram beside it, and whether the two shade the same regions. With `fill`, the learner shades the regions and checks them. A picture shows every way a point can sit in two or three sets; a proof takes one point and argues.",
    params: {
      formula: { type: "string", required: true, doc: "The set to shade: single capital letters with `∪ ∩ \\ ᶜ ∅ univ` and brackets, as in `(A ∪ B)ᶜ`. A \\ beside another \\ or ∩ needs brackets." },
      against: { type: "string", doc: "A second formula, drawn beside the first and compared with it." },
      sets: { type: "string[]", doc: "The circles to draw, two or three, when the formulas do not name them all: `[\"A\", \"B\"]`." },
      empty: { type: "string", doc: "A set declared to have no members, its regions crossed out: `A \\ B` draws A ⊆ B." },
      fill: { type: "boolean", doc: "The learner shades the formula's regions, then checks them. Default false. Not with `against`." },
      caption: { type: "string", doc: "One line shown under the diagram." },
    },
    examples: [
      { formula: "A ∩ B", caption: "x ∈ A ∩ B means x ∈ A and x ∈ B." },
      { formula: "(A ∪ B)ᶜ", against: "Aᶜ ∩ Bᶜ" },
      { formula: "A ∩ (B ∪ C)", fill: true },
      { formula: "A", empty: "A \\ B", caption: "A ⊆ B: nothing is in A and outside B." },
    ],
    check: (p) => {
      if (typeof p.formula !== "string") return [];
      const read = readSetDiagram(p);
      if (typeof read === "string") return [read];
      return p.fill === true && p.against !== undefined ? ["`fill` asks for one formula's regions, so it does not go with `against`"] : [];
    },
  },
  "function-arrows": {
    doc: "A function between two small finite sets, drawn as arrows. Two arrows that meet (not injective) and an element no arrow reaches (not surjective) are coloured and named. The learner can re-aim an arrow: select an element on the left, then where it should go. With `image` or `preimage` it shows where a set goes, or what lands in one, instead, and the learner can change the set.",
    params: {
      from: { type: "string[]", required: true, doc: "The elements on the left, names of at most 4 characters in quotes: `[\"1\", \"2\"]`. At most 7." },
      to: { type: "string[]", required: true, doc: "The elements on the right." },
      arrows: { type: "string[]", required: true, doc: "One arrow for each element on the left: `[\"1 -> a\", \"2 -> a\"]`." },
      show: { type: "enum:both|injective|surjective", doc: "Which property is judged. Default both." },
      edit: { type: "boolean", doc: "The learner can re-aim the arrows. Default true. With `image` or `preimage` they change the set instead." },
      image: { type: "string[]", doc: "A set on the left: the diagram shows its image. The list may be empty." },
      preimage: { type: "string[]", doc: "A set on the right: the diagram shows its preimage. Not with `image`." },
      caption: { type: "string", doc: "One line shown under the diagram." },
    },
    examples: [
      { from: ["1", "2", "3"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b"], caption: "Neither injective nor surjective. Re-aim one arrow to make it both." },
      { from: ["1", "2", "3"], to: ["a", "b"], arrows: ["1 -> a", "2 -> b", "3 -> b"], show: "surjective" },
      { from: ["1", "2", "3"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b"], image: ["1", "3"] },
      { from: ["1", "2", "3"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b"], preimage: ["a", "c"] },
    ],
    check: (p) => {
      if (![p.from, p.to, p.arrows].every(Array.isArray)) return [];
      const read = readArrows(p);
      if (typeof read === "string") return [read];
      return Array.isArray(p.image) && Array.isArray(p.preimage) ? ["`image` and `preimage` are two different pictures: give one"] : [];
    },
  },
  "informal-formal": {
    doc: "A proof as a mathematician writes it, sentence by sentence, beside the Lean proof of one of the lesson's exercises (its reference solution, which Lean accepts). Selecting a sentence lights the lines that say it in Lean, and selecting a line lights its sentences and shows the proof state after it. A line no sentence covers is marked: Lean needed a step the prose left unsaid.",
    params: {
      exercise: { type: "string", required: true, doc: "The id of a `prove` exercise in this lesson. Its statement and `solution` are the Lean side." },
      steps: { type: "string[]", required: true, doc: "The sentences, in order, each `<lines>: <sentence>` with the solution's lines counted from 1: `\"2-3: To show R, it is enough to show Q.\"`. Lines may be `2`, `2-4` or `1, 3`; a line may be in more than one sentence." },
      lesson: { type: "string", doc: "Gallery and Lab only: the lesson the exercise is in. In a lesson it is always the lesson's own, and the loader refuses this." },
      caption: { type: "string", doc: "One line shown under the two sides." },
    },
    examples: [
      {
        lesson: "logic-1-if-then",
        exercise: "chain",
        steps: ["1: Suppose P; we show R.", "2: Since Q implies R, it is enough to show Q.", "3: Since P implies Q, it is enough to show P.", "4: And P is what we supposed."],
        caption: "Each sentence is one line of Lean here; often one sentence is several.",
      },
    ],
    check: (p) => readSteps(p.steps).problems.map((m) => `\`steps\`: ${m}`),
  },
  "epsilon-delta": {
    doc: "The definition of a limit, to play with: the learner sets ε (a band around the limit L) and δ (a strip around a), and the box turns green when every x in the strip, except a itself, has f(x) inside the band. Decided by sampling the strip finely: a picture of the definition, not a proof.",
    params: {
      function: { type: "string", required: true, doc: "f, an expression in x: `x^2`, `sin(x)/x`." },
      at: { type: "number", required: true, doc: "a, where the limit is taken." },
      limit: { type: "number", doc: "L, the limit. Default f(a), which must then exist; give it for a hole like sin(x)/x at 0." },
      epsilon: { type: "number", min: 0.001, doc: "Where the ε slider starts. Default 0.5." },
      delta: { type: "number", min: 0.001, doc: "Where the δ slider starts. Default 1." },
      x: { type: "range", doc: "The stretch of x shown. Default a − 3 to a + 3." },
      y: { type: "range", doc: "The stretch of y shown. Default L − 3 to L + 3." },
      caption: { type: "string", doc: "One line under the picture." },
    },
    examples: [
      { function: "x^2", at: 2, epsilon: 1, delta: 0.5, caption: "Shrink δ until the box turns green. The smaller ε, the smaller δ must be." },
      { function: "sin(x)/x", at: 0, limit: 1, epsilon: 0.2, delta: 2, x: [-4, 4], y: [-0.5, 1.5], caption: "No value at 0, and still a limit: the hole is left out." },
    ],
    check: (p) => limitAt(p),
  },
  "secant-tangent": {
    doc: "A secant through (a, f(a)) and (a + h, f(a + h)), with a slider for h: as h shrinks toward 0 from either side, the secant turns into the tangent and its slope settles. The slope (f(a + h) − f(a))/h is shown as it changes.",
    params: {
      function: { type: "string", required: true, doc: "f, an expression in x." },
      at: { type: "number", required: true, doc: "a, where the tangent touches; f(a) must exist." },
      h: { type: "number", doc: "Where the h slider starts, not 0. Default 1." },
      x: { type: "range", doc: "The stretch of x shown. Default a − 3 to a + 3." },
      y: { type: "range", doc: "The stretch of y shown. Default fitted to the curve." },
      caption: { type: "string", doc: "One line under the picture." },
    },
    examples: [{ function: "x^2", at: 1, h: 1.5, caption: "The slope is 2 + h: as h goes to 0 it goes to 2, the derivative of x² at 1." }],
    check: (p) => {
      const wrong = limitAt({ ...p, limit: undefined });
      if (p.h === 0) wrong.push("`h` cannot start at 0: there is no secant through one point");
      return wrong;
    },
  },
  "riemann-sum": {
    doc: "Rectangles under a curve from a to b, as tall as the function at each one's left end, right end or middle, with a slider for how many. Their total area is shown beside the area itself (to a few places, from a thousand thin rectangles): more rectangles, closer.",
    params: {
      function: { type: "string", required: true, doc: "f, an expression in x, defined on all of [from, to]." },
      from: { type: "number", required: true, doc: "a, where the area starts." },
      to: { type: "number", required: true, doc: "b, where it ends; more than `from`." },
      n: { type: "number", integer: true, min: 1, max: 100, doc: "How many rectangles at the start. Default 4." },
      rule: { type: "enum:left|right|midpoint", doc: "Where each rectangle meets the curve. Default left; the learner can change it." },
      caption: { type: "string", doc: "One line under the picture." },
    },
    examples: [{ function: "x^2", from: 0, to: 2, n: 4, caption: "The area under x² from 0 to 2 is 8/3. Watch the sum close in on it." }],
    check: (p) => {
      if (typeof p.function !== "string" || typeof p.from !== "number" || typeof p.to !== "number") return [];
      if (p.to <= p.from) return ["`to` must be more than `from`"];
      const f = readFunction(p.function);
      if (typeof f === "string") return [f];
      const bad = [...Array(201).keys()].map((i) => p.from as number + ((p.to as number) - (p.from as number)) * (i / 200)).find((x) => !Number.isFinite(evalExpr(f, x)));
      if (bad !== undefined) return [`\`function\` has no value at x = ${+bad.toFixed(4)}, inside [${p.from}, ${p.to}]`];
      const pole = unboundedNear(f, p.from as number, p.to as number);
      return pole === null ? [] : [`\`function\` seems unbounded near x = ${+pole.toFixed(3)}: its area there does not settle`];
    },
  },
  "sequence-limit": {
    doc: "The terms of a sequence as dots, with a band of width ε around its limit and a slider for ε. The widget finds the first N from which every term shown stays in the band; past the last term shown it claims nothing, which is what a proof is for.",
    params: {
      term: { type: "string", required: true, doc: "The n-th term, an expression in n: `1/n`, `(-1)^n/n`, `(n+1)/n`." },
      limit: { type: "number", required: true, doc: "L, the limit the band is drawn around." },
      epsilon: { type: "number", min: 0.001, doc: "Where the ε slider starts. Default 0.2." },
      start: { type: "number", integer: true, min: 0, max: 10, doc: "The first n. Default 1." },
      count: { type: "number", integer: true, min: 10, max: 200, doc: "How many terms are drawn. Default 40." },
      caption: { type: "string", doc: "One line under the picture." },
    },
    examples: [
      { term: "(-1)^n/n", limit: 0, epsilon: 0.2, caption: "The terms swing either side of 0 and close in. Make ε smaller: N grows, but there always is one." },
      { term: "(n+1)/n", limit: 1, epsilon: 0.1, count: 30 },
    ],
    check: (p) => {
      if (typeof p.term !== "string") return [];
      try {
        const t = parseTerm(p.term);
        const from = typeof p.start === "number" ? p.start : 1;
        return Number.isFinite(evalExpr(t, from)) ? [] : [`\`term\` has no value at n = ${from}`];
      } catch (e) {
        return [`\`term\`: ${(e as Error).message}`];
      }
    },
  },
  "induction-dominoes": {
    doc: "Induction as a row of dominoes. The base case knocks over the first; the step is the rule that if domino n falls, so does domino n + 1. The learner can take either away and push again: without the base nothing falls, without the step only the first does.",
    params: {
      count: { type: "number", integer: true, min: 4, max: 12, doc: "How many dominoes are drawn (the row stands for all of ℕ). Default 8." },
      claim: { type: "string", doc: "What P(n) says, shown with the dominoes: `2⁰ + … + 2ⁿ = 2ⁿ⁺¹ − 1`." },
      start: { type: "number", integer: true, min: 0, max: 5, doc: "The number on the first domino, where the base case is. Default 0." },
      gap: { type: "number", integer: true, min: 0, max: 16, doc: "Leave the step out at this domino only: the one numbered `gap` falls but does not knock the next. For a proof whose step fails at one n." },
      caption: { type: "string", doc: "One line shown under the dominoes." },
    },
    examples: [
      { claim: "0 + 1 + … + n = n(n + 1)/2", caption: "Push the first. Then take away the base case, or the step, and push again." },
      { count: 6, start: 1, gap: 2, caption: "A step that holds everywhere but from 2 to 3: the chain stops at 2." },
    ],
    check: (p) => {
      const count = typeof p.count === "number" ? p.count : 8;
      const start = typeof p.start === "number" ? p.start : 0;
      return typeof p.gap === "number" && (p.gap < start || p.gap >= start + count - 1) ? [`\`gap\` must be the number of a domino with another after it: ${start} to ${start + count - 2}`] : [];
    },
  },
  "program-stepper": {
    doc: `A small Lean program run one step at a time. Each call of the function is a node of a tree, drawn as it is entered and given its result when it returns: its arguments, the case of the definition it matched, and what it has become so far. With \`property\`, a statement about the function checked at every call; with \`proof\`, the induction proving it beside the tree, its case lit for the call selected: a base case is a leaf, a step case is a node whose induction hypothesis is the property at the call below it. Lean has computed every value shown and accepted the proof (check:content). Runs \`def\`s by cases on ℕ, Bool, lists and simple inductive types, up to ${MAX_NODES} calls; a \`def\` by one body may also recurse on something that shrinks (\`termination_by\`, with \`decreasing_by\`), and each of its calls then shows that measure's value going down. A \`def\` written as a loop (\`:= Id.run do\`, its \`let mut\` state, one \`for x in … do\`, a \`return\`) is stepped one pass at a time, the state before and after each pass shown; with \`invariant\`, a statement about the state after k passes is checked at every state. Lean has run the same loop over the list's first k elements and agreed on every state, and on the invariant at each (check:content).`,
    params: {
      program: { type: "text", required: true, doc: "The Lean definitions: `def`s by cases (`| [] => 0`) or by one body (`:= …`), and `inductive` types. A `def` by one body may end with `termination_by` (what shrinks, in its arguments' names) and `decreasing_by` (the tactics proving it does, from a few: `omega`, `all_goals omega`, `simp_wf`, `decreasing_tactic`); its body may use `let x := …` and `if h : … then … else …`. Or a loop, `def f (n : ℕ) : ℕ := Id.run do`, then indented: one or more `let mut x := …`, one `for i in <list> do` (a list argument, or `List.range n`) with its body indented under it, one change to a line (`x := …`, or `if … then x := … else y := …` on one line), then `return …`; no `while`, `break`, `return` inside the loop, or nested loop. No `theorem` or `lemma` here (write the proof with `proof`)." },
      call: { type: "string", required: true, doc: "What to run, a function of the program applied to its arguments: `app [1, 2] [3]`, `mirror (.node .leaf 1 .leaf)`." },
      follow: { type: "string[]", doc: "The functions whose calls are drawn, as `[rev, app]`. Default: the one `call` calls." },
      property: { type: "string", doc: "A statement checked at each call of the function called (with `follow`, the first one it names), its variables that call's arguments in order, written as an exercise's statement is: `(xs ys : List ℕ) : len (app xs ys) = len xs + len ys`. It may fail at some calls, which are marked." },
      proof: { type: "text", doc: "A proof of `property` by `induction x with`, one `| case … =>` per line, shown beside the tree. Lean must accept it. Not with a loop: prove a loop's invariant in an exercise." },
      invariant: { type: "string", doc: "For a loop: a statement about its state after k passes, checked before the first pass and after every pass, and marked where it fails. Its variables, in order, are the function's arguments, then the passes done (k), then the loop's `let mut` variables: `(n k s : ℕ) : 2 * s = k * (k - 1)`. Its own parameter, not `property`, because its variables are not the function's arguments alone." },
      caption: { type: "string", doc: "One line shown under the stepper." },
    },
    examples: [
      { program: LISTS, call: "len [5, 7, 9]", caption: "Step through it: each call waits for the one below it, then adds 1." },
      {
        program: LISTS,
        call: "app [1, 2] [3]",
        property: "(xs ys : List ℕ) : len (app xs ys) = len xs + len ys",
        proof: "induction xs with\n| nil => simp [app, len]\n| cons x xs ih =>\n  simp [app, len, ih]\n  omega",
        caption: "The call on [] is the base case, nil; each call on x :: xs is the step, cons, and its ih is the property at the call below it.",
      },
      {
        program: `${LISTS}\n\ndef rev : List ℕ → List ℕ\n  | [] => []\n  | x :: xs => app (rev xs) [x]`,
        call: "rev [1, 2, 3]",
        follow: ["rev", "app"],
        caption: "rev waits for the reverse of the rest, then app puts the first element at the end, one call at a time.",
      },
      {
        program: "def total : List ℕ → ℕ\n  | [] => 0\n  | x :: xs => x + total xs\n\ndef sumAcc : List ℕ → ℕ → ℕ\n  | [], acc => acc\n  | x :: xs, acc => sumAcc xs (acc + x)",
        call: "sumAcc [1, 2, 3] 0",
        property: "(xs : List ℕ) (acc : ℕ) : sumAcc xs acc = total xs",
        caption: "The plain statement holds where acc is 0 and fails at every call below: the accumulator has moved. The proof needs acc + total xs.",
      },
      {
        program: "inductive BTree where\n  | leaf : BTree\n  | node : BTree → ℕ → BTree → BTree\n\ndef size : BTree → ℕ\n  | .leaf => 0\n  | .node l _ r => size l + 1 + size r\n\ndef mirror : BTree → BTree\n  | .leaf => .leaf\n  | .node l x r => .node (mirror r) x (mirror l)",
        call: "mirror (.node (.node .leaf 1 .leaf) 2 .leaf)",
        property: "(t : BTree) : size (mirror t) = size t",
        proof: "induction t with\n| leaf => rfl\n| node l x r ihl ihr =>\n  simp [mirror, size, ihl, ihr]\n  omega",
        caption: "A tree's node has two subtrees, so its case has two induction hypotheses, one for each call below it.",
      },
      {
        program: "def get : List ℕ → ℕ → ℕ\n  | [], _ => 0\n  | x :: _, 0 => x\n  | _ :: xs, n + 1 => get xs n\n\ndef search (xs : List ℕ) (t lo hi : ℕ) : ℕ :=\n  if h : lo < hi then\n    let mid := (lo + hi) / 2\n    if get xs mid < t then search xs t (mid + 1) hi else search xs t lo mid\n  else lo\ntermination_by hi - lo\ndecreasing_by all_goals omega",
        call: "search [1, 3, 5, 7, 9, 11, 13, 15] 11 0 8",
        caption: "Not a list's tail this time: hi − lo shrinks at every call, so the search stops. Each call shows it.",
      },
      {
        program: "def sumTo (n : ℕ) : ℕ := Id.run do\n  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  return s",
        call: "sumTo 5",
        invariant: "(n k s : ℕ) : 2 * s = k * (k - 1)",
        caption: "A loop, one pass at a time: the invariant holds before the first pass, each pass keeps it, and after all five it says 2 · 10 = 5 · 4.",
      },
    ],
    check: (p) => {
      const s = readStepper(p);
      return typeof s === "string" ? [s] : [];
    },
  },
  "blueprint-graph": {
    doc: `A blueprint: a long proof cut into lemmas, each with an arrow to the lemmas and definitions it uses, drawn in layers so every arrow points down. One node, the theorem, is used by nothing, and sits at the top; every other node is something it rests on. Each node is proved (green), ready (everything it uses is proved, so it can be started now) or stated (waiting on something below it). A node may name one of the lesson's \`prove\` exercises, and turns proved when the learner solves it, so the lesson grows its own blueprint; the author may give other nodes as proved; and the learner may mark a ready node proved to explore the order the work can go in (never one tied to an exercise: Lean decides those). A mark is drawn as marked, not as proved, and unmarking a node takes down the marks on what rests on it. Selecting a node shows what it states, what it uses, what uses it, and what a proved node still rests on. At most ${MAX_BLUEPRINT} nodes, ${MAX_PER_ROW} to a layer.`,
    params: {
      nodes: { type: "string[]", required: true, doc: `Each node as \`"id: label"\`: an id (lowercase letters, digits and hyphens) and a label of at most ${MAX_LABEL} characters, as in \`"main: no largest prime"\`. The order given is kept where arrows allow.` },
      uses: { type: "string[]", doc: "The arrows, each from a node to one it uses: `\"main -> big-factor\"`. No circles: a proof cannot rest on itself." },
      says: { type: "string[]", doc: "What a node states, one line each, shown when it is selected: `\"main: For every n there is a prime bigger than n.\"`. A node tied to an exercise shows the exercise's `says` when it has none here." },
      definitions: { type: "string[]", doc: "The nodes that are definitions: written down, never proved, and settled for whatever uses them. A definition uses only definitions." },
      exercises: { type: "string[]", doc: "Nodes tied to the lesson's `prove` exercises, as `\"node-id: exercise-id\"`: each is proved when its exercise is solved, and only then." },
      proved: { type: "string[]", doc: "Nodes the picture starts with as proved, by id. Not one tied to an exercise." },
      mark: { type: "boolean", doc: "The learner can mark a ready node proved, or unmark one they marked. Default true." },
      lesson: { type: "string", doc: "Gallery and Lab only: the lesson the `exercises` are in. In a lesson they are always the lesson's own, and the loader refuses this." },
      caption: { type: "string", doc: "One line shown under the graph." },
    },
    examples: [
      {
        nodes: ["prime: prime", "factor: a prime factor", "divides: k divides n!", "big: a big prime", "main: no largest prime"],
        definitions: ["prime"],
        uses: ["factor -> prime", "big -> prime", "big -> divides", "main -> factor", "main -> big"],
        says: ["prime: A prime is a number p ≥ 2 whose only divisors are 1 and p.", "factor: Every n ≥ 2 has a prime factor.", "divides: Every k with 1 ≤ k ≤ n divides n!.", "big: Every prime factor of n! + 1 is bigger than n.", "main: For every n there is a prime bigger than n."],
        proved: ["divides"],
        caption: "Euclid's proof as a blueprint. Mark a ready lemma proved and watch what can be started next.",
      },
      {
        lesson: "programs-7-loops",
        nodes: ["sum-to: sumTo", "fold: loop is a fold", "pass: one pass", "inv: the invariant", "spec: what it computes"],
        definitions: ["sum-to"],
        uses: ["fold -> sum-to", "spec -> sum-to", "spec -> fold", "spec -> inv", "inv -> pass"],
        exercises: ["fold: sum-fold", "pass: sum-pass", "inv: sum-inv", "spec: sum-spec"],
        mark: false,
        caption: "The lesson Loops and invariants as a blueprint: each lemma turns green when its exercise there is solved.",
      },
    ],
    check: (p) => {
      if (!Array.isArray(p.nodes)) return [];
      const read = readBlueprint(p);
      if (typeof read === "string") return [read];
      return p.lesson !== undefined && !Array.isArray(p.exercises) ? ["`lesson` says where the `exercises` are, so it goes only with them"] : [];
    },
  },
  "square-of-sum": {
    doc: "A square of side a + b cut into a square of side a, a square of side b and two a-by-b rectangles, with sliders for a and b: the picture behind (a + b)² = a² + 2ab + b².",
    params: {
      a: { type: "number", min: 0.5, max: 10, doc: "The first length at the start. Default 3." },
      b: { type: "number", min: 0.5, max: 10, doc: "The second length at the start. Default 2." },
    },
    examples: [{}, { a: 1, b: 4 }],
  },
};

export type ExerciseKind = "prove" | "fill" | "truefalse" | "predict" | "read" | "match" | "flaw";

/** Two to `max` distinct choices, the solution among them. */
function choiceProblems(p: Params, max = 5): string[] {
  const out: string[] = [];
  if (!Array.isArray(p.options)) return out;
  const options = p.options.map((o) => String(o).trim());
  if (options.length < 2 || options.length > max) out.push(`\`options\` must offer two to ${max} choices`);
  if (new Set(options).size !== options.length) out.push("`options` lists the same choice twice");
  if (typeof p.solution === "string" && !options.includes(p.solution.trim())) out.push("`options` must include the `solution`");
  return out;
}

/** What is wrong with a statement and its definitions, whatever the kind. */
function statementProblems(p: Params): string[] {
  const out: string[] = [];
  const statement = typeof p.statement === "string" ? p.statement : "";
  const given = typeof p.given === "string" ? p.given : "";
  if (statement && !statement.includes(":")) out.push("needs a Lean `statement` (binders, a colon, the claim)");
  if (/:=|\bsorry\b/.test(statement)) out.push("the statement must not contain := or sorry");
  if (/\b(sorry|admit|axiom)\b/.test(given)) out.push("`given` must not contain sorry, admit or an axiom");
  return out;
}

export const EXERCISES: Record<ExerciseKind, ExerciseSpec> = {
  prove: {
    doc: "A statement to prove. Lean decides whether it is solved. On the proof board (ladder rungs 1 and 2) the learner clicks moves and each click writes one line of Lean; in the editor (rungs 3 and 4) they write the Lean with the goals beside it, at rung 3 with the moves to hand.",
    label: "Prove it",
    params: {
      mode: { type: "enum:board|typed", doc: "`board`: the solution is lines the board's moves write, so it can be clicked (at rungs 1 and 2) or typed (3 and 4). `typed`: it needs the editor. Default board, or typed for a `ladder` of 3 or 4." },
      ladder: { type: "number", doc: "How much help the input gives: 1 the board with only `moves`, 2 the board with every move learned so far, 3 the editor with the moves behind a control, 4 the editor alone. Default: the level's `ladder` (curriculum.yaml), and at least 3 for a typed exercise." },
      says: { type: "string", required: true, doc: "The claim in plain English, as a mathematician would say it. Shown above the exercise." },
      statement: { type: "text", required: true, doc: "The Lean statement after the keyword: binders, a colon, the claim. Quote it: it contains colons." },
      given: { type: "text", doc: "Lean definitions the statement is about, placed before the theorem. No `sorry`, no `axiom`." },
      moves: { type: "move[]", doc: "Board mode, required there: the moves on offer. Every line of the solution must be one of them." },
      forbid: { type: "string[]", doc: "Tactic and theorem names that may not appear in an answer. A name also forbids its family: itself followed by digits, `_…` or primes (`simp` forbids `simp_all`, `and_not_self` forbids `and_not_self_iff`). An entry `+name` lets that one family member through. Some names bring along tactics that do the same work (`aesop` forbids `bound`; docs/CONTENT.md lists them). Forbidding anything also forbids `try?`, `∎` and `hint`. The names are also checked against the theorems Lean reports the finished proof refers to, so a forbidden lemma reached through `have` or a rewrite is refused too. An entry with a `*` is a pattern over those theorems' full names only (`*jective*` refuses `OrderIso.surjective` and `StrictMono.injective`), not over the text: for a subject the library proves through structures no list could name, where a tactic's own lemmas rule out `theorems`." },
      theorems: { type: "string[]", doc: "The only library theorems the proof may refer to, by full name (`Set.ext`), judged on Lean's report of the finished proof, not on its text: any other is refused whatever it is called, and so is taking a law out of a library instance (transitivity through `Trans.trans` aside, written or under `calc`: forbid `calc` and `Trans` where that matters). The logic the moves produce (`And.left`, `Iff.mp`, `Iff.rfl`, `congrArg`…) is always allowed, and so is a definition's own equation (`Function.Injective.eq_1`, which `unfold` uses). An entry with a `*` is a pattern (`\"Nat.*\"`, quoted): it allows a whole namespace, such as the arithmetic a tactic like `omega` rests on. For exercises where some lemma would do the work and no forbid list could name them all. The reference solution must keep within it." },
      solution: { type: "text", required: true, doc: "A proof body, one tactic per line, that Lean accepts. `npm run check:content` checks it against the real Lean." },
    },
    examples: [
      {
        mode: "board",
        says: "Suppose P is true, and suppose that if P then Q. Then Q is true.",
        statement: "(P Q : Prop) (hP : P) (hPQ : P → Q) : Q",
        moves: ["apply", "exact"],
        solution: "apply hPQ\nexact hP",
      },
      {
        mode: "typed",
        says: "For every natural number n, double n = 2 * n.",
        statement: "(n : ℕ) : double n = 2 * n",
        given: "def double (n : ℕ) : ℕ := n + n",
        forbid: ["simp", "grind"],
        solution: "unfold double\nomega",
      },
    ],
    check: (p) => {
      const out = statementProblems(p);
      if (p.ladder !== undefined && !isLadder(p.ladder)) out.push("`ladder` must be 1, 2, 3 or 4");
      const mode = p.mode ?? (isLadder(p.ladder) && !onBoard(p.ladder) ? "typed" : "board");
      if (isLadder(p.ladder) && onBoard(p.ladder) && mode === "typed") out.push(`\`ladder: ${p.ladder}\` is the board, and the exercise is \`mode: typed\` (make it a board exercise, with \`moves\`, or use 3 or 4)`);
      if (mode === "board" && !(Array.isArray(p.moves) && p.moves.length)) out.push("a board exercise needs `moves`");
      return out;
    },
  },
  fill: {
    doc: `A proof that is written out except for one step, marked \`${GAP}\`. The learner supplies the step: by typing one line, or, when \`options\` are given, by choosing one of them. Lean checks the completed proof either way; a choice is not compared with a stored answer.`,
    label: "Fill the gap",
    params: {
      says: { type: "string", required: true, doc: "The claim in plain English. Shown above the exercise." },
      statement: { type: "text", required: true, doc: "The Lean statement after the keyword: binders, a colon, the claim. Quote it: it contains colons." },
      given: { type: "text", doc: "Lean definitions the statement is about, placed before the theorem. No `sorry`, no `axiom`." },
      proof: { type: "text", required: true, doc: `The proof body with \`${GAP}\` exactly once, where the missing step goes: a whole line, or part of one.` },
      solution: { type: "string", required: true, doc: "What goes in the gap: one line. `npm run check:content` checks the completed proof against the real Lean." },
      options: { type: "string[]", doc: "The choice form: two to five fills to choose from, the solution among them. `npm run check:content` checks that Lean accepts the solution and refuses every other option." },
      forbid: { type: "string[]", doc: "Names that may not appear in what is typed into the gap (the proof around it may use them). A name also forbids its family: itself followed by digits, `_…` or primes (`simp` forbids `simp_all`, `and_not_self` forbids `and_not_self_iff`). An entry `+name` lets that one family member through." },
    },
    examples: [
      {
        says: "For any real number x, |x + 1| ≤ |x| + 1.",
        statement: "(x : ℝ) : |x + 1| ≤ |x| + 1",
        proof: `calc |x + 1| ≤ |x| + |1| := ${GAP}\n  _ = |x| + 1 := by rw [abs_one]`,
        forbid: ["grind", "simp", "gcongr"],
        solution: "abs_add_le x 1",
      },
      {
        says: "Suppose a ≤ b and b ≤ c. Then a ≤ c.",
        statement: "(a b c : ℝ) (h1 : a ≤ b) (h2 : b ≤ c) : a ≤ c",
        proof: `calc a ≤ b := h1\n  _ ≤ c := ${GAP}`,
        options: ["h1", "h2", "le_refl c"],
        solution: "h2",
      },
    ],
    check: (p) => {
      const out = statementProblems(p);
      const proof = typeof p.proof === "string" ? p.proof : "";
      if (proof && proof.split(GAP).length !== 2) out.push(`\`proof\` must contain ${GAP} exactly once (it has ${proof.split(GAP).length - 1})`);
      else if (proof && !lex(proof).bare.includes(GAP)) out.push(`\`proof\` has its ${GAP} inside a comment or a string, where Lean would never read what is put there`);
      if (/\b(sorry|admit)\b/.test(proof)) out.push("`proof` must not contain sorry or admit");
      // What every answer would be refused for is refused here, where the author sees it.
      if (typeof p.solution === "string" && !fillProblem(p.solution)) for (const e of escapesIn(fillBody(proof, p.solution))) out.push(`\`proof\` line ${e.line + 1}: ${e.message}`);
      const fills = [...(typeof p.solution === "string" ? [p.solution] : []), ...(Array.isArray(p.options) ? p.options.filter((o) => typeof o === "string") : [])];
      for (const fill of new Set(fills)) {
        const wrong = fillProblem(fill);
        if (wrong) out.push(`${JSON.stringify(fill)} cannot go in a gap: ${wrong}`);
      }
      if (Array.isArray(p.options)) {
        const options = p.options.map((o) => String(o).trim());
        if (options.length < 2 || options.length > 5) out.push("`options` must offer two to five choices");
        if (new Set(options).size !== options.length) out.push("`options` lists the same choice twice");
        if (typeof p.solution === "string" && !options.includes(p.solution.trim())) out.push("`options` must include the `solution`");
      }
      return out;
    },
  },
  truefalse: {
    doc: "A claim to decide. The learner says whether it is true or false, then backs that up: a proof when it is true, a counterexample when it is false (a value for each variable of the statement, which Lean checks by proving the claim's negation). Picking the side Lean has not backed up is answered at once with `why`. Lean decides either way.",
    label: "True or false",
    params: {
      says: { type: "string", required: true, doc: "The claim in plain English, as a mathematician would say it. Shown above the exercise." },
      statement: { type: "text", required: true, doc: "The claim in Lean: binder groups, a colon, the claim. A false claim's conditions go in the claim (`n > 0 → …`), not in binders: a counterexample gives a value for every `( )` binder." },
      given: { type: "text", doc: "Lean definitions the statement is about, placed before the theorem. No `sorry`, no `axiom`." },
      truth: { type: "boolean", required: true, doc: "Whether the claim holds. `npm run check:content` checks the reference answer on that side against the real Lean." },
      why: { type: "text", required: true, doc: "Said to a learner who picks the other side: why the claim is true, or where it fails, in a sentence or two." },
      solution: { type: "text", doc: "The reference proof: required when `truth` is true (a proof of the statement), and with `witness: proof` (a proof of False from hc, the claim at the counterexample's values)." },
      counterexample: { type: "string", doc: "Required when `truth` is false: a value for each variable, in order, separated by commas, like `1` or `2, 3`. Numbers only." },
      close: { type: "string", doc: "With `witness: values`: the tactic that shows the claim fails at the values given. Default norm_num; decide for small cases." },
      witness: { type: "enum:values|proof", doc: "What a counterexample takes from the learner: only the values (default; `close` does the rest), or the values and the proof that they work." },
      forbid: { type: "string[]", doc: "Names that may not appear in what the learner writes. A name also forbids its family: itself followed by digits, `_…` or primes (`simp` forbids `simp_all`, `and_not_self` forbids `and_not_self_iff`). An entry `+name` lets that one family member through." },
    },
    examples: [
      {
        says: "For every natural number n, n² is at least 2n.",
        statement: "(n : ℕ) : n ^ 2 ≥ 2 * n",
        truth: false,
        why: "At n = 1, n² is 1 and 2n is 2. (From n = 2 on it does hold.)",
        counterexample: "1",
      },
      {
        says: "For every natural number n, n² + n is even.",
        statement: "(n : ℕ) : Even (n ^ 2 + n)",
        truth: true,
        why: "n² + n = n(n + 1), and one of two numbers in a row is even.",
        solution: "have h : n ^ 2 + n = n * (n + 1) := by ring\nrw [h]\nexact Nat.even_mul_succ_self n",
      },
      {
        says: "For all whole numbers a and b, (a + b)² = a² + b².",
        statement: "(a b : ℤ) : (a + b) ^ 2 = a ^ 2 + b ^ 2",
        truth: false,
        why: "(a + b)² = a² + 2ab + b², so it fails whenever ab is not 0: at a = b = 1 the left side is 4 and the right side 2.",
        counterexample: "1, 1",
        witness: "proof",
        solution: "norm_num at hc",
      },
    ],
    check: (p) => {
      const out = statementProblems(p);
      const statement = typeof p.statement === "string" ? p.statement : "";
      const split = statement ? splitStatement(statement) : null;
      if (statement && !split) out.push("the `statement` must be binder groups like `(n : ℕ)`, then a colon, then the claim");
      const witness = p.witness === "proof" ? "proof" : "values";
      const solution = typeof p.solution === "string" ? p.solution.trim() : "";
      if (p.truth === true) {
        if (!solution) out.push("a true claim needs a `solution`: the proof of the statement");
        if (p.counterexample !== undefined) out.push("a true claim has no `counterexample`");
      }
      if (p.truth === false) {
        if (typeof p.counterexample !== "string") out.push("a false claim needs a `counterexample`: a value for each variable");
        else if (split) {
          if (!split.names.length) out.push("a false claim needs variables in `( )` binders for a counterexample to give values to");
          const wrong = valuesProblem(p.counterexample.split(",").map((v) => v.trim()), split.names);
          if (split.names.length && wrong) out.push(`\`counterexample\`: ${wrong}`);
        }
        if (witness === "proof" && !solution) out.push("with `witness: proof` a `solution` is needed: the proof of False from hc");
        if (witness === "values" && solution) out.push("with `witness: values` there is no `solution`: `close` shows the values work");
      }
      if (typeof p.close === "string" && (p.truth !== false || witness === "proof")) out.push("`close` is only for a false claim with `witness: values`");
      return out;
    },
  },
  predict: {
    doc: "Before a move runs, say what the goal becomes. The learner sees the state, the move, and states to choose from; Lean decides, by running the move and comparing the state it leaves with the one chosen. `npm run check:content` holds the `solution` to Lean: it must be the state Lean leaves, and no other option may be.",
    label: "Predict the goal",
    params: {
      says: { type: "string", required: true, doc: "What the proof is about, in plain English. Shown above the exercise." },
      statement: { type: "text", required: true, doc: "The Lean statement after the keyword: binders, a colon, the claim." },
      given: { type: "text", doc: "Lean definitions the statement is about, placed before the theorem. No `sorry`, no `axiom`." },
      before: { type: "text", doc: "Proof lines that run first, to reach the state shown. Default: none, so the state is the statement's own." },
      move: { type: "string", required: true, doc: "The one tactic line whose effect is predicted, like `intro h` or `apply hpq`." },
      options: { type: "string[]", required: true, doc: "Two to five states, each as Lean prints it (facts, then a line starting ⊢; several goals one after another), or `no goals`. Write the misreadings learners make." },
      solution: { type: "text", required: true, doc: "The option Lean leaves. Facts may be in any order and spacing does not matter, but names and types must be as Lean prints them." },
    },
    examples: [
      {
        says: "Using an implication to change what is left to prove.",
        statement: "(p q : Prop) (hp : p) (hpq : p → q) : q",
        move: "apply hpq",
        options: ["p q : Prop\nhp : p\nhpq : p → q\n⊢ p", "p q : Prop\nhp : p\nhpq : p → q\n⊢ q", "p q : Prop\nhp : p\nhpq : p → q\n⊢ p → q"],
        solution: "p q : Prop\nhp : p\nhpq : p → q\n⊢ p",
      },
      {
        says: "Taking a conjunction apart.",
        statement: "(P Q : Prop) : P ∧ Q → Q ∧ P",
        before: "intro h",
        move: "obtain ⟨hp, hq⟩ := h",
        options: ["P Q : Prop\nhp : P\nhq : Q\n⊢ Q ∧ P", "P Q : Prop\nh : P ∧ Q\nhp : P\nhq : Q\n⊢ Q ∧ P", "P Q : Prop\nhp : P\nhq : Q\n⊢ Q\n\nP Q : Prop\nhp : P\nhq : Q\n⊢ P"],
        solution: "P Q : Prop\nhp : P\nhq : Q\n⊢ Q ∧ P",
      },
    ],
    check: (p) => {
      const out = statementProblems(p);
      if (typeof p.move === "string" && (p.move.includes("\n") || !p.move.trim())) out.push("`move` is one line of Lean");
      for (const o of Array.isArray(p.options) ? p.options : []) {
        const wrong = optionProblem(String(o));
        if (wrong) out.push(`${JSON.stringify(o)}: ${wrong}`);
      }
      for (const text of [p.before, p.move].filter((t): t is string => typeof t === "string")) if (/\b(sorry|admit)\b/.test(text)) out.push("`before` and `move` must not contain sorry or admit");
      // What the server would refuse to run is refused here, where the author sees it.
      const lines = [p.before, p.move].filter((t): t is string => typeof t === "string" && t.trim() !== "").join("\n");
      for (const e of escapesIn(lines)) out.push(`\`before\`/\`move\` line ${e.line + 1}: ${e.message}`);
      out.push(...choiceProblems(p));
      return out;
    },
  },
  read: {
    doc: "A Lean statement and sentences that say what it might claim; the learner chooses the one that says what it does. A fixed answer: marked against `solution`. Lean checks that the statement is one it can read.",
    label: "Read the Lean",
    params: {
      statement: { type: "text", required: true, doc: "The Lean statement to read: binders, a colon, the claim." },
      given: { type: "text", doc: "Lean definitions the statement is about, placed before it. No `sorry`, no `axiom`." },
      options: { type: "string[]", required: true, doc: "Two to five sentences, one of them right. Write the misreadings learners make: a quantifier order swapped, an implication reversed." },
      solution: { type: "string", required: true, doc: "The sentence that says what the statement claims." },
      why: { type: "text", doc: "Shown after the answer, right or wrong: how to read the statement." },
    },
    examples: [
      {
        statement: "(f : ℕ → ℕ) : ∀ n, ∃ m, f m > n",
        options: ["Whatever number you name, f takes a value above it somewhere.", "There is one place where f is larger than every number.", "f is increasing."],
        solution: "Whatever number you name, f takes a value above it somewhere.",
        why: "∀ n, ∃ m: the m may depend on n. With ∃ m, ∀ n one m would have to beat every n at once.",
      },
    ],
    check: (p) => [...statementProblems(p), ...choiceProblems(p)],
  },
  flaw: {
    doc: "A plausible argument with one wrong step; the learner says which. A fixed answer: marked against `flaw`, and `why` is shown once the right step is found. For an argument written in words, where Lean has nothing to check.",
    label: "Spot the flaw",
    params: {
      says: { type: "string", required: true, doc: "What the argument claims to show. Shown above it." },
      steps: { type: "string[]", required: true, doc: "The argument, two to eight steps in order, each a sentence or two. Exactly one is wrong." },
      flaw: { type: "number", required: true, integer: true, min: 1, max: 8, doc: "The number of the wrong step, counting from 1." },
      why: { type: "text", required: true, doc: "What is wrong with that step, shown once the learner finds it (after a wrong pick they are only told that step holds up)." },
    },
    examples: [
      {
        says: "A proof that 2 = 1.",
        steps: ["Let a and b be numbers with a = b.", "Multiply both sides by a: a² = ab.", "Subtract b² from both sides: a² − b² = ab − b².", "Factor both sides: (a + b)(a − b) = b(a − b).", "Divide both sides by a − b: a + b = b.", "Since a = b, that says 2b = b, and dividing by b gives 2 = 1."],
        flaw: 5,
        why: "Since a = b, a − b is 0, and dividing by 0 is not allowed: it turns the true 0 = 0 into the false a + b = b. (Step 6 divides by b, which is fine as long as b is not 0; the trouble is already there.)",
      },
    ],
    check: (p) => {
      const out: string[] = [];
      const steps = Array.isArray(p.steps) ? p.steps : [];
      if (steps.length < 2 || steps.length > 8) out.push("`steps` must have two to eight steps");
      if (typeof p.flaw === "number" && p.flaw > steps.length) out.push(`\`flaw\` is step ${p.flaw}, but there are only ${steps.length} steps`);
      return out;
    },
  },
  match: {
    doc: "Sentences and Lean statements to pair up, each sentence with the statement that says it. A fixed answer: the pairs as written are the right ones, and the Lean is shown in another order. Lean checks that every statement is one it can read.",
    label: "Match them up",
    params: {
      says: { type: "string", required: true, doc: "What to look for, in a sentence. Shown above the pairs." },
      english: { type: "string[]", required: true, doc: "Two to six sentences, in order." },
      lean: { type: "string[]", required: true, doc: "The Lean proposition for each sentence, in the same order: `∀ n : ℕ, ∃ m, m > n`. Lean checks each can be read, as a theorem's statement after `given`." },
      given: { type: "text", doc: "Lean definitions the statements are about. No `sorry`, no `axiom`." },
    },
    examples: [
      {
        says: "Quantifier order changes what is claimed.",
        english: ["Every natural number has a larger one.", "Some natural number is at least every natural number.", "Every natural number is at least 0."],
        lean: ["∀ n : ℕ, ∃ m, m > n", "∃ m : ℕ, ∀ n, n ≤ m", "∀ n : ℕ, 0 ≤ n"],
      },
    ],
    check: (p) => {
      const out = statementProblems(p);
      const en = Array.isArray(p.english) ? p.english : [];
      const ln = Array.isArray(p.lean) ? p.lean : [];
      if (en.length < 2 || en.length > 6) out.push("`english` must have two to six sentences");
      if (ln.length !== en.length) out.push("`lean` must have one statement for each sentence of `english`, in the same order");
      if (new Set(ln.map((l) => String(l).trim())).size !== ln.length) out.push("`lean` lists the same statement twice");
      for (const l of ln) if (/:=|\bsorry\b/.test(String(l))) out.push("a `lean` statement must not contain := or sorry");
      return out;
    },
  },
};

/** A value as YAML that reads back as itself, on one line. Text is written
 *  bare only where YAML cannot take it for anything else. */
function yamlScalar(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(yamlScalar).join(", ")}]`;
  if (typeof value !== "string") return String(value);
  return /^[A-Za-z][A-Za-z0-9 .()'-]*$/.test(value) && !/^(true|false|null|yes|no|on|off|y|n)$/i.test(value) && value === value.trim() ? value : JSON.stringify(value);
}

/** Text that can be written as a YAML block (`key: |`): more than one
 *  line, and a first line that is not indented, which YAML would take for
 *  the indentation of the whole block. */
const asBlock = (value: string) => value.includes("\n") && !/^\s/.test(value);

/** A widget block as it is written in a lesson file. The Gallery prints
 *  each example this way, to be copied; registry.test.ts checks that what
 *  it prints loads back as the same parameters. */
export function widgetBlock(type: WidgetType, params: Params): string {
  const lines = [`type: ${type}`];
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" && asBlock(value)) lines.push(`${key}: |`, ...value.replace(/\n+$/, "").split("\n").map((l) => (l ? `  ${l}` : "")));
    else lines.push(`${key}: ${yamlScalar(value)}`);
  }
  return ["```widget", ...lines, "```"].join("\n");
}

/** An exercise as it is written under `exercises:` in a lesson's frontmatter. */
export function exerciseBlock(kind: ExerciseKind, id: string, title: string, params: Params): string {
  const lines = [`  - id: ${yamlScalar(id)}`, `    kind: ${kind}`, `    title: ${yamlScalar(title)}`];
  for (const [key, value] of Object.entries(params)) {
    const text = EXERCISES[kind].params[key]?.type === "text" && key !== "statement";
    if (typeof value === "string" && (asBlock(value) || (text && !/^\s/.test(value)))) {
      lines.push(`    ${key}: |`, ...value.replace(/\n+$/, "").split("\n").map((l) => (l ? `      ${l}` : "")));
    } else lines.push(`    ${key}: ${yamlScalar(value)}`);
  }
  return lines.join("\n");
}

export function isWidget(type: string): type is WidgetType {
  return Object.hasOwn(WIDGETS, type);
}

export function isExerciseKind(kind: string): kind is ExerciseKind {
  return Object.hasOwn(EXERCISES, kind);
}

const isText = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";

/** Why `value` is not a `type`, or null when it is one. */
export function checkParam(type: ParamType, value: unknown): string | null {
  if (type.startsWith("enum:")) {
    const options = type.slice(5).split("|");
    return typeof value === "string" && options.includes(value) ? null : `must be one of ${options.join(", ")}`;
  }
  if (type.startsWith("enum[]:")) {
    const options = type.slice(7).split("|");
    if (!Array.isArray(value)) return `must be a list drawn from ${options.join(", ")}`;
    const bad = value.find((v) => typeof v !== "string" || !options.includes(v));
    return bad === undefined ? null : `${JSON.stringify(bad)} is not one of ${options.join(", ")}`;
  }
  switch (type) {
    case "string":
      if (!isText(value)) return "must be text";
      return value.trim().includes("\n") ? "must be one line of text" : null;
    case "text":
      return isText(value) ? null : "must be text";
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? null : "must be a number";
    case "boolean":
      return typeof value === "boolean" ? null : "must be true or false";
    case "string[]":
      return Array.isArray(value) && value.every(isText) ? null : "must be a list of text, like [a, b]";
    case "number[]":
      return Array.isArray(value) && value.every((v) => typeof v === "number" && Number.isFinite(v)) ? null : "must be a list of numbers, like [1, 2]";
    case "move[]": {
      if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) return "must be a list of moves, like [intro, exact]";
      const bad = value.find((v) => !isMove(v));
      return bad === undefined ? null : `move "${bad}" is not in web/shared/moves.ts`;
    }
    case "expr[]": {
      if (!Array.isArray(value) || !value.length) return "must be a list of expressions in x, like [\"2x + 1\", \"x^2\"]";
      for (const v of value) {
        const wrong = checkExpr(typeof v === "number" ? String(v) : v);
        if (wrong) return wrong;
      }
      return null;
    }
    case "range": {
      if (!Array.isArray(value) || value.length !== 2 || !value.every((v) => typeof v === "number" && Number.isFinite(v))) return "must be two numbers, like [-5, 5]";
      if (value.some((v) => Math.abs(v) > 1e6)) return "must stay between -1000000 and 1000000";
      return value[0] < value[1] ? null : `must have the smaller number first: [${value[1]}, ${value[0]}]`;
    }
    case "point[]": {
      if (!Array.isArray(value)) return "must be a list of points, like [0, \"1/2\", \"sqrt(2): √2\"]";
      const bad = value.find((v) => !readPoint(v));
      return bad === undefined ? null : `${JSON.stringify(bad)} is not a point: write a number, or a number and a label as "sqrt(2): √2"`;
    }
    case "interval[]": {
      if (!Array.isArray(value)) return "must be a list of intervals, like [\"(2, 4)\", \"[0, 1]\"]";
      for (const v of value) {
        const read = readInterval(v);
        if (typeof read === "string") return read;
      }
      return null;
    }
    case "state": {
      if (!isText(value)) return "must be a proof state: lines of `name : statement`, then `⊢ goal`";
      const blocks = stateBlocks(value);
      for (const [i, block] of blocks.entries()) {
        const wrong = checkGoalText(block);
        if (wrong) return blocks.length > 1 ? `goal ${i + 1} ${wrong}` : wrong;
      }
      return null;
    }
  }
  return `has a type the registry does not know (${type})`;
}

/** One goal as Lean prints it: an optional `case` line, `name : statement`
 *  lines (a long one may continue, indented), then `⊢` and the goal. */
function checkGoalText(block: string): string | null {
  const lines = block.split("\n");
  const turnstile = lines.findIndex((l) => l.startsWith("⊢"));
  if (turnstile < 0) return "has no line starting with ⊢, which is where the goal goes";
  if (!lines[turnstile].slice(1).trim()) return "has nothing after ⊢";
  for (const [i, line] of lines.slice(0, turnstile).entries()) {
    if (i === 0 && line.startsWith("case ")) continue;
    if (i > 0 && /^\s/.test(line)) continue;
    // `h :` alone is how Lean starts a statement too long for one line; it
    // goes on, indented, on the lines below.
    const goesOn = /\S :$/.test(line) && /^\s+\S/.test(lines[i + 1] ?? "");
    if (!/\S : \S/.test(line) && !goesOn) return `has the line “${line.trim()}”, which is not \`name : statement\``;
  }
  // Lean indents a goal that runs over a line. Anything else after ⊢ is a
  // second goal with no blank line before it, or something that is not a state.
  const after = lines.slice(turnstile + 1).find((line) => !/^\s/.test(line));
  if (after !== undefined) return `has the line “${after.trim()}” after the goal. A blank line starts another goal, and a goal that runs on is indented`;
  return null;
}

function checkBounds(spec: ParamSpec, value: unknown): string | null {
  for (const n of Array.isArray(value) ? value : [value]) {
    if (typeof n !== "number") continue;
    if (spec.integer && !Number.isInteger(n)) return `${n} must be a whole number`;
    if (spec.min !== undefined && n < spec.min) return `${n} is below the least allowed, ${spec.min}`;
    if (spec.max !== undefined && n > spec.max) return `${n} is above the most allowed, ${spec.max}`;
  }
  return null;
}

/**
 * Everything wrong with `params` for an entry of the registry, one sentence
 * each: a parameter it does not take, a required one missing, a value of the
 * wrong kind, then the entry's own checks across parameters. Empty when the
 * parameters are good. `ignore` names keys that belong to the block and not
 * to the entry (`WIDGET_KEYS`, `EXERCISE_KEYS`).
 */
export function checkParams(spec: { params: ParamSpecs; check?: (params: Params) => string[] }, params: Params, ignore: readonly string[] = []): string[] {
  const out: string[] = [];
  const known = Object.keys(spec.params);
  for (const key of Object.keys(params)) {
    if (ignore.includes(key) || Object.hasOwn(spec.params, key)) continue;
    out.push(`has no parameter \`${key}\`${known.length ? ` (it takes ${known.map((k) => `\`${k}\``).join(", ")})` : ""}`);
  }
  for (const [key, p] of Object.entries(spec.params)) {
    const value = params[key];
    // A required list with nothing in it is as good as missing.
    if (value === undefined || value === null || (p.required && Array.isArray(value) && !value.length)) {
      if (p.required) out.push(`needs \`${key}\`: ${p.doc}`);
      continue;
    }
    const wrong = checkParam(p.type, value) ?? checkBounds(p, value);
    // A checker's sentence that already names what is wrong ("move …") stands alone.
    if (wrong) out.push(/^(move|goal) |^[“"]/.test(wrong) ? `\`${key}\`: ${wrong}` : `\`${key}\` ${wrong}`);
  }
  // Checks across parameters assume each one is of the right kind.
  if (!out.length && spec.check) out.push(...spec.check(params));
  return out;
}
