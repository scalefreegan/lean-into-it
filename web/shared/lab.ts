// The Lab (web/src/pages/Lab.tsx): the open side of the app, where nothing is
// scored. Here, as data: one small Lean example for every move the
// curriculum teaches, to run and change, and the explorers on offer, each a
// registered widget with the parameters the Lab starts it with. Pure, so the
// tests can hold it to the curriculum (every move has an example), to the
// registry (every explorer's parameters are ones its widget takes) and to
// Lean (every example is accepted).

import { MOVES } from "./moves.ts";
import type { Params, WidgetType } from "./registry.ts";

/** Moves typed in a proof and not on the board, so not in MOVES. */
export const TYPED_ONLY: Record<string, string> = {
  calc: "Prove a chain of equations or inequalities one link at a time, each with its own reason.",
  have: "State a new fact in the middle of a proof, prove it, and add it to your facts.",
  "exact?": "Ask Lean to search the library for a fact that finishes the goal.",
  ext: "Prove two sets equal by showing they have the same members: the goal A = B becomes x ∈ A ↔ x ∈ B.",
  rintro: "Introduce and take apart in one line: rintro x ⟨h1, h2⟩ splits an “and”, rintro x (h | h) an “or” into two cases.",
  refine: "Give the shape of the proof with a ?_ for each part still to prove; each ?_ becomes a goal of its own.",
  funext: "Prove two functions equal by showing they give the same output at every input.",
  show: "Say the goal in another form that means the same, so it reads as what it is.",
  change: "Say the goal, or with at h a fact, in another form that means the same.",
  specialize: "Use a “for every” fact for one value only: specialize h x replaces h with what it says about x.",
  choose: "Turn “for every x there is a y” into a function: choose g hg using h names the y for each x as g x.",
  filter_upwards: "Prove an “eventually” goal from “eventually” facts: the goal becomes one about any n from which all of them hold, with no place to name.",
  rify: "Move a fact about natural numbers into the real numbers, so linarith can use it beside facts about reals.",
  push: "With push Not at h, move a “not” inwards through “for every”, “there is” and the comparisons, changing each as it passes.",
  fun_prop: "Prove that a function built from known pieces is continuous, or differentiable: it takes the formula apart and looks up each piece.",
  continuity: "Prove that a function is continuous by a general search (aesop) through the library's continuity facts; try fun_prop first.",
  unfold: "Replace a definition's name in the goal by its body, so the next steps can work on what the definition says.",
  split: "Take apart an if (or a match) in the goal: one goal for each branch, with that branch's condition, or its negation, as a fact.",
  split_ifs: "Take apart every if in the goal at once, one goal for each way the conditions can go, each condition or its negation named as a fact (with h, …).",
  simp_all: "Simplify every fact and the goal together, each with the others, until nothing changes; the goal is closed if that leaves it true.",
  "apply?": "Ask Lean which library facts have a conclusion that fits the goal: a finished line if one finishes it, or else lines that leave you something to prove.",
  aesop: "Search for a proof by rules: take apart “and”, “or” and “there is”, use the facts, simplify, and go back when a choice leads nowhere.",
};

/** One line on what a move does, in plain words; empty when nothing is written for it. */
export function moveDoes(tactic: string): string {
  return Object.hasOwn(MOVES, tactic) ? MOVES[tactic].does : Object.hasOwn(TYPED_ONLY, tactic) ? TYPED_ONLY[tactic] : "";
}

export interface TacticExample {
  /** A whole `example … := by …` that Lean accepts, using the move. */
  lean: string;
  /** What to look at when it is run. */
  watch: string;
}

/** An example for every move in content/curriculum.yaml (lab.test.ts holds it to that list; lean.test.ts gives each to Lean). */
export const TACTIC_EXAMPLES: Record<string, TacticExample> = {
  exact: {
    lean: "example (P : Prop) (hP : P) : P := by\n  exact hP",
    watch: "The goal is P and the fact hP says P, so hP finishes it.",
  },
  rfl: {
    lean: "example : 2 + 2 = 4 := by\n  rfl",
    watch: "Both sides work out to 4. Change the 4 and Lean refuses.",
  },
  norm_num: {
    lean: "example : (7 : ℝ) * 8 < 60 := by\n  norm_num",
    watch: "Lean calculates 56 and compares. Try 50 in place of 60.",
  },
  intro: {
    lean: "example (P : Prop) : P → P := by\n  intro hP\n  exact hP",
    watch: "Put the cursor at the start of the intro line, and then at the start of the line after it: P leaves the goal and joins the facts as hP.",
  },
  apply: {
    lean: "example (P Q : Prop) (hP : P) (hPQ : P → Q) : Q := by\n  apply hPQ\n  exact hP",
    watch: "After apply the goal is P, not Q: with “if P then Q” in hand, it is enough to prove P.",
  },
  constructor: {
    lean: "example (P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q := by\n  constructor\n  · exact hP\n  · exact hQ",
    watch: "After constructor there are two goals, P and Q. Each · line proves one.",
  },
  obtain: {
    lean: "example (P Q : Prop) (h : P ∧ Q) : Q ∧ P := by\n  obtain ⟨hP, hQ⟩ := h\n  constructor\n  · exact hQ\n  · exact hP",
    watch: "The fact h, “P and Q”, becomes two facts, hP and hQ.",
  },
  left: {
    lean: "example (P Q : Prop) (hP : P) : P ∨ Q := by\n  left\n  exact hP",
    watch: "The goal “P or Q” becomes P. With right here, you would be stuck: there is no proof of Q.",
  },
  right: {
    lean: "example (P Q : Prop) (hQ : Q) : P ∨ Q := by\n  right\n  exact hQ",
    watch: "The goal “P or Q” becomes Q.",
  },
  exfalso: {
    lean: "example (P : Prop) (h : False) : P := by\n  exfalso\n  exact h",
    watch: "The goal P becomes False, and the fact h is exactly that.",
  },
  contradiction: {
    lean: "example (P Q : Prop) (hP : P) (hnP : ¬P) : Q := by\n  contradiction",
    watch: "hP and hnP cannot both hold, so any goal follows, Q included.",
  },
  by_contra: {
    lean: "example (P : Prop) (h : ¬¬P) : P := by\n  by_contra hnP\n  apply h\n  exact hnP",
    watch: "After by_contra you hold hnP, “not P”, and the goal is False.",
  },
  use: {
    lean: "example : ∃ n : ℕ, n * n = 49 := by\n  use 7",
    watch: "You name the number. Lean checks 7 * 7 = 49 itself; with use 6 the goal 6 * 6 = 49 is left, and it is false.",
  },
  decide: {
    lean: "example : ¬ (3 ∣ 10) := by\n  decide",
    watch: "Lean checks that 3 does not divide 10 by trying it.",
  },
  rw: {
    lean: "example (a b : ℕ) (h : a = b) : a + 1 = b + 1 := by\n  rw [h]",
    watch: "Every a in the goal becomes b. Both sides are then the same, and that finishes it.",
  },
  simp: {
    lean: "example (n : ℕ) : 0 + n = n * 1 := by\n  simp",
    watch: "simp knows 0 + n = n and n * 1 = n, and uses both.",
  },
  induction: {
    lean: "example (n : ℕ) : 0 + n = n := by\n  induction n with\n  | zero => rfl\n  | succ n ih => rw [← Nat.add_assoc, ih]",
    watch: "Two cases: 0, and n + 1. Put the cursor on the last line, after the =>, to see ih, the claim for n, among the facts.",
  },
  omega: {
    lean: "example (a b : ℕ) (h : a < b) : a + 1 ≤ b := by\n  omega",
    watch: "A fact about whole numbers that needs only adding and comparing. It uses h.",
  },
  calc: {
    lean: "example (a b : ℝ) (h : a = 2 * b) (hb : b = 3) : a = 6 := by\n  calc a = 2 * b := h\n    _ = 2 * 3 := by rw [hb]\n    _ = 6 := by norm_num",
    watch: "Three links, each with its reason after :=. The _ stands for the right side of the line before.",
  },
  "exact?": {
    lean: "example (a b : ℕ) : a + b = b + a := by\n  exact?",
    watch: "Lean finds the fact in its library and tells you its name, under Messages.",
  },
  ring: {
    lean: "example (a b : ℝ) : (a + b)^2 = a^2 + 2*a*b + b^2 := by\n  ring",
    watch: "True by algebra alone. Change a coefficient and ring fails.",
  },
  linarith: {
    lean: "example (x y : ℝ) (h1 : x < y) (h2 : y < 3) : x < 3 := by\n  linarith",
    watch: "It adds h1 and h2. Take h2 out of the statement and it cannot.",
  },
  field_simp: {
    lean: "example (x : ℝ) (hx : x ≠ 0) : (x^2 + x) / x = x + 1 := by\n  field_simp",
    watch: "It multiplies through by x, which it may do because hx says x is not zero.",
  },
  nlinarith: {
    lean: "example (x y : ℝ) : 2 * x * y ≤ x^2 + y^2 := by\n  nlinarith [sq_nonneg (x - y)]",
    watch: "The hint in brackets is the fact it needs: (x - y)² is not negative.",
  },
  positivity: {
    lean: "example (x : ℝ) : 0 < x^2 + 1 := by\n  positivity",
    watch: "A square plus 1 is positive from the way it is built.",
  },
  have: {
    lean: "example (a : ℝ) (h : 0 < a) : 0 < a * a + a := by\n  have h2 : 0 < a * a := by positivity\n  linarith",
    watch: "On the last line h2 is among the facts, and linarith adds it to h.",
  },
  gcongr: {
    lean: "example (a b c : ℝ) (h : a ≤ b) : a + c ≤ b + c := by\n  gcongr",
    watch: "Both sides are “something + c”, so it is enough that a ≤ b, and h says so.",
  },
  ext: {
    lean: "example (A B : Set ℕ) : A ∩ B = B ∩ A := by\n  ext x\n  exact and_comm",
    watch: "After ext x the goal is x ∈ A ∩ B ↔ x ∈ B ∩ A: “in both” in one order or the other, which and_comm says.",
  },
  rintro: {
    lean: "example (A B : Set ℕ) : A ∪ B ⊆ B ∪ A := by\n  rintro x (h | h)\n  · exact Or.inr h\n  · exact Or.inl h",
    watch: "One line takes x and splits “x is in A or in B” into two cases, each with its own h. intro can split an “and” this way, but not an “or”: try intro x (h | h).",
  },
  refine: {
    lean: "example (P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q := by\n  refine ⟨?_, ?_⟩\n  · exact hP\n  · exact hQ",
    watch: "Each ?_ is a gap left to fill, and after refine there is a goal for each: P, then Q.",
  },
  funext: {
    lean: "example : (fun n : ℕ => 2 * n) = (fun n => n + n) := by\n  funext n\n  omega",
    watch: "After funext n the goal is 2 * n = n + n, about one n: the two functions agree there.",
  },
  show: {
    lean: "example : (5 : ℕ) ∈ {n : ℕ | n > 2} := by\n  show 5 > 2\n  norm_num",
    watch: "Being in {n | n > 2} means being more than 2, so the goal can be written 5 > 2. Try show 5 > 3: Lean refuses, since that is not what the goal says.",
  },
  change: {
    lean: "example (x : ℕ) (h : x ∈ {n : ℕ | n > 2}) : x ≠ 0 := by\n  change x > 2 at h\n  omega",
    watch: "The fact h now reads x > 2, which omega can use; as a membership it could not.",
  },
  specialize: {
    lean: "example (a : ℕ → ℝ) (h : ∀ ε > 0, |a 0| < ε) : |a 0| < 1 := by\n  specialize h 1 (by norm_num)\n  exact h",
    watch: "h was about every ε > 0. After specialize it is about ε = 1 only, and the condition 1 > 0 is proved in the brackets. The other values of ε are gone from h.",
  },
  choose: {
    lean: "example (h : ∀ n : ℕ, ∃ m : ℕ, m > n) : ∃ g : ℕ → ℕ, ∀ n, g n > n := by\n  choose g hg using h\n  exact ⟨g, hg⟩",
    watch: "h gives some m for each n. After choose there is a function g, with g n the m for n, and hg says g n > n for every n.",
  },
  filter_upwards: {
    lean: "example (f : ℕ → ℝ) (h1 : ∀ᶠ n in Filter.atTop, 0 < f n) (h2 : ∀ᶠ n in Filter.atTop, f n < 1) : ∀ᶠ n in Filter.atTop, 0 < f n ∧ f n < 1 := by\n  filter_upwards [h1, h2] with n hn1 hn2\n  exact ⟨hn1, hn2⟩",
    watch: "h1 and h2 hold from different places on. After filter_upwards the goal is about an n, with hn1 and hn2 saying both hold there. No place is named.",
  },
  rify: {
    lean: "example (N n : ℕ) (hn : n ≥ N) (x : ℝ) (hx : x < N) : x < n := by\n  rify at hn\n  linarith",
    watch: "hn is about natural numbers and the goal about reals. After rify at hn, hn reads ↑N ≤ ↑n: N and n as real numbers. Delete the rify line: linarith fails.",
  },
  push: {
    lean: "example (f : ℕ → ℕ) (h : ¬∀ n, f n ≤ 10) : ∃ n, 10 < f n := by\n  push Not at h\n  exact h",
    watch: "h said “not every value is at most 10”. After push Not it says some value is more than 10: the “not” went through the “for every” and turned ≤ into <.",
  },
  fun_prop: {
    lean: "example : Continuous (fun x : ℝ => x ^ 2 + Real.sin x) := by\n  fun_prop",
    watch: "x ^ 2 and Real.sin are continuous, and so is a sum of continuous functions: fun_prop puts that together. Change Real.sin x to x⁻¹, which is not continuous at 0: fun_prop fails and says what it could not prove.",
  },
  continuity: {
    lean: "example : Continuous (fun x : ℝ => Real.exp x * Real.cos x) := by\n  continuity",
    watch: "A product of two continuous functions is continuous, and the search finds the facts that say so. Change Real.cos x to (⌊x⌋ : ℝ), which jumps at every whole number: continuity fails and shows the piece it was left with.",
  },
  unfold: {
    lean: "example (f g : ℕ → ℕ) (x : ℕ) : (f ∘ g) x = f (g x) := by\n  unfold Function.comp\n  rfl",
    watch: "f ∘ g is defined in the library as Function.comp. After unfold the goal says f (g x) = f (g x), the definition's body, and rfl finishes it. In a lesson the name unfolded is usually your own definition.",
  },
  split: {
    lean: "example (n : ℕ) : (if n = 0 then 1 else n) > 0 := by\n  split\n  · omega\n  · omega",
    watch: "Put the cursor on each omega: the first goal has n = 0 among its facts and asks 1 > 0, the second has ¬n = 0 and asks n > 0.",
  },
  split_ifs: {
    lean: "example (n : ℕ) : (if n = 0 then 1 else n) > 0 := by\n  split_ifs with h\n  · omega\n  · omega",
    watch: "Like split, but it names the condition: h is n = 0 in the first goal and ¬n = 0 in the second. It splits every if in the goal, and an if in a fact with at h.",
  },
  simp_all: {
    lean: "example (a b : ℕ) (h1 : a = 2) (h2 : b = a + 1) : b = 3 := by\n  simp_all",
    watch: "h1 rewrites h2 into b = 3, and that rewrites the goal into 3 = 3. Change simp_all to simp: it uses no facts of yours, and makes no progress.",
  },
  "apply?": {
    lean: "example (a b : ℕ) (h : a ≤ b) : a < b + 1 := by\n  apply?",
    watch: "Under Messages Lean prints a finished line, starting with exact. Put it in place of apply?, and the proof says what it rests on. Where no one fact finishes the goal, exact? fails, and apply? prints lines with a ?_ for each part still to prove.",
  },
  aesop: {
    lean: "example (P Q R : Prop) (h : P ∧ (Q ∨ R)) : (P ∧ Q) ∨ (P ∧ R) := by\n  aesop",
    watch: "It takes h apart, looks at the case Q and the case R, and chooses the side of the goal in each. Change the goal to P ∧ Q, which does not follow: aesop stops, and the goal left shows the case it could not do, where only P and R are known.",
  },
};

/** The file the Lab gives Lean for an example: the same shape as a Playground file. */
export function labSource(lean: string): string {
  return `import Mathlib\n\n${lean}\n`;
}

/** Where the example's first line is in `labSource`, for the cursor to start in the proof. */
export const LAB_FIRST_LINE = 2;

export interface Explorer {
  id: string;
  title: string;
  blurb: string;
  /** Registered widgets, each started with these parameters. */
  widgets: { type: WidgetType; params: Params; note: string }[];
}

/** The explorers there are so far. One is added here as its widget is built. */
export const EXPLORERS: Explorer[] = [
  {
    id: "functions",
    title: "Functions",
    blurb: "Graphs to drag, zoom and read values from.",
    widgets: [
      { type: "plot", params: { functions: ["x^2", "2x + 1"], x: [-4, 4], trace: 1 }, note: "A parabola and a line. Move the point along them and read both values; find where they cross." },
      { type: "plot", params: { functions: ["1/x"], x: [-4, 4], y: [-6, 6], trace: 2 }, note: "A function with no value at 0. Zoom in near 0 on either side." },
      { type: "plot", params: { functions: ["sin(x)", "x", "x - x^3/6"], x: [-4, 4], y: [-3, 3], trace: 0.5 }, note: "Near 0, sin x is close to x, and closer still to x − x³/6. Zoom in to see how close." },
      { type: "plot", params: { functions: ["|x|", "sqrt(x^2 + 0.05)"], x: [-2, 2], y: [-0.5, 2.5], trace: 0 }, note: "|x| has a corner at 0. The second curve is nearly the same and has none." },
    ],
  },
  {
    id: "numbers",
    title: "The number line",
    blurb: "Points, intervals and distance.",
    widgets: [
      { type: "number-line", params: { range: [-3, 4], points: [0, 1, "1/2", "sqrt(2): √2", "pi: π", "-7/3"] }, note: "Whole numbers, fractions and two numbers that are neither, on one line." },
      { type: "number-line", params: { range: [0, 6], distance: [2, 5], points: ["2: a", "5: b"] }, note: "The distance between two numbers is |a − b|, whichever is larger." },
      { type: "number-line", params: { range: [0, 8], distance: [1, 3], via: 6, points: ["1: a", "3: c", "6: b"] }, note: "Going from a to c by way of b is never shorter than going directly: the triangle inequality." },
    ],
  },
  {
    id: "algebra",
    title: "Algebra you can see",
    blurb: "An identity as a picture.",
    widgets: [{ type: "square-of-sum", params: { a: 3, b: 2 }, note: "Why (a + b)² is a² + 2ab + b² and not a² + b²: move the sliders and watch the two rectangles." }],
  },
  {
    id: "limits",
    title: "Limits",
    blurb: "Epsilon and delta, tangents, areas and sequences, to move.",
    widgets: [
      { type: "epsilon-delta", params: { function: "x^2", at: 2, epsilon: 1, delta: 1 }, note: "Pick ε, then find a δ that turns the box green. Make ε smaller and do it again: there is always a δ, and it shrinks." },
      { type: "epsilon-delta", params: { function: "abs(x)/x", at: 0, limit: 1, epsilon: 0.5, delta: 1, y: [-2, 2] }, note: "A jump. Try any δ: the points just left of 0 are always 2 away from the limit you guessed. There is no limit here." },
      { type: "secant-tangent", params: { function: "x^3 - x", at: 1, h: 1, x: [-1.5, 2.5], y: [-2, 6] }, note: "Slide h toward 0 from either side: the secant turns into the tangent, and its slope settles at 2." },
      { type: "riemann-sum", params: { function: "sin(x)", from: 0, to: 3.14159, n: 4 }, note: "The area under one arch of sin is 2. Compare the three rules as n grows." },
      { type: "sequence-limit", params: { term: "(-1)^n/n", limit: 0, epsilon: 0.2 }, note: "Every ε has an N past which the terms stay inside. That is what it means to converge." },
    ],
  },
  {
    id: "logic",
    title: "Truth tables and dominoes",
    blurb: "Every case of a formula, and the chain behind induction.",
    widgets: [
      { type: "truth-table", params: { formula: "P → Q", fill: true }, note: "Fill in the column for if-then, then check it. Which row is the only F?" },
      { type: "truth-table", params: { formula: "(P → Q) ↔ (¬Q → ¬P)" }, note: "An implication and its contrapositive agree in every row." },
      { type: "truth-table", params: { formula: "(P → Q) ↔ (Q → P)" }, note: "An implication and its converse do not: two rows differ." },
      { type: "induction-dominoes", params: {}, note: "Push, then take away the base case or the step and push again." },
      { type: "induction-dominoes", params: { count: 6, start: 1, gap: 3 }, note: "A step that fails once: the chain stops there, whatever comes after." },
    ],
  },
  {
    id: "sets",
    title: "Sets and arrows",
    blurb: "Regions that formulas name, and functions drawn as arrows.",
    widgets: [
      { type: "set-diagram", params: { formula: "(A ∪ B)ᶜ", against: "Aᶜ ∩ Bᶜ" }, note: "Outside the union, and outside both: the same region. This is De Morgan's law for sets." },
      { type: "set-diagram", params: { formula: "A ∩ (B ∪ C)", fill: true }, note: "Shade the regions the formula names, then check." },
      { type: "set-diagram", params: { formula: "A ∪ (B ∩ C)", against: "(A ∪ B) ∩ C" }, note: "Moving the brackets changes the set. Which regions differ?" },
      { type: "function-arrows", params: { from: ["1", "2", "3"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b"] }, note: "Re-aim one arrow to make it injective. What else becomes true?" },
      { type: "function-arrows", params: { from: ["1", "2", "3", "4"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b", "4 -> c"] }, note: "Four into three: can you make it injective?" },
      { type: "function-arrows", params: { from: ["1", "2", "3"], to: ["a", "b", "c"], arrows: ["1 -> a", "2 -> a", "3 -> b"], preimage: ["a", "c"] }, note: "What lands in the set on the right? Nothing has to land on c." },
    ],
  },
];
