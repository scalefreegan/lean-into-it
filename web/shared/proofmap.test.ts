import assert from "node:assert/strict";
import { test } from "node:test";
import { buildMap, namesInLine, type MapGoal, type ProofMap } from "./proofmap.ts";

const g = (id: string, target: string, facts: [string, string, boolean?][], caseName?: string): MapGoal => ({
  id,
  target,
  ...(caseName ? { caseName } : {}),
  facts: facts.map(([name, type, inserted]) => ({ name, type, ...(inserted ? { inserted: true as const } : {}) })),
});
const label = (m: ProofMap, id: string) => m.nodes.find((n) => n.id === id)?.label;
const arrows = (m: ProofMap) => m.edges.map((e) => `${label(m, e.from)} -${e.kind}-> ${label(m, e.to)}`);

test("P → Q, P ⊢ Q by apply then exact: both facts, the goal Q, the goal P between, and every arrow", () => {
  const facts: [string, string][] = [["hP", "P"], ["hPQ", "P → Q"]];
  const start = [g("q", "Q", facts)];
  const m = buildMap(start, [
    { line: 0, text: "apply hPQ", before: start, after: [g("p", "P", facts)] },
    { line: 1, text: "exact hP", before: [g("p", "P", facts)], after: [] },
  ]);
  assert.deepEqual(
    m.nodes.map((n) => `${n.kind} ${n.label} ${n.state ?? ""}`.trim()),
    ["fact hP : P", "fact hPQ : P → Q", "goal ⊢ Q done", "move apply hPQ", "goal ⊢ P done", "move exact hP closes"],
  );
  assert.deepEqual(arrows(m), ["⊢ Q -acts-> apply hPQ", "hPQ : P → Q -uses-> apply hPQ", "apply hPQ -makes-> ⊢ P", "⊢ P -acts-> exact hP", "hP : P -uses-> exact hP"]);
  // Each node points back at its Lean line; the statement's at none.
  assert.deepEqual(m.nodes.map((n) => n.line), [null, null, null, 0, 0, 1]);
});

test("constructor branches in two lanes; closing one marks only that branch done", () => {
  const facts: [string, string][] = [["hP", "P"], ["hQ", "Q"]];
  const start = [g("pq", "P ∧ Q", facts)];
  const left = g("l", "P", facts, "left");
  const right = g("r", "Q", facts, "right");
  const m = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [left, right] },
    { line: 1, text: "· exact hP", before: [left, right], after: [] },
  ]);
  const goals = m.nodes.filter((n) => n.kind === "goal").map((n) => [n.label, n.state, n.col]);
  assert.deepEqual(goals, [
    ["⊢ P ∧ Q", "worked", 0],
    ["left: ⊢ P", "done", 0],
    ["right: ⊢ Q", "open", 1],
  ]);
  // The bullet is not part of the move's name.
  assert.ok(m.nodes.some((n) => n.kind === "move" && n.label === "exact hP"));
  assert.equal(m.lanes, 2);
});

test("a fact a move brings in is a node of its own, made by that move; adding a line moves nothing already drawn", () => {
  const start = [g("a", "P → Q", [["hPQ", "P → Q"]])];
  const one = [{ line: 0, text: "intro hP", before: start, after: [g("b", "Q", [["hPQ", "P → Q"], ["hP", "P", true]])] }];
  const m1 = buildMap(start, one);
  assert.ok(arrows(m1).includes("intro hP -makes-> hP : P"));
  const m2 = buildMap(start, [...one, { line: 1, text: "exact hPQ hP", before: one[0].after, after: [] }]);
  for (const n of m1.nodes) assert.deepEqual(m2.nodes.find((k) => k.id === n.id) && [m2.nodes.find((k) => k.id === n.id)!.col, m2.nodes.find((k) => k.id === n.id)!.row], [n.col, n.row], n.id);
  assert.deepEqual(arrows(m2).filter((a) => a.endsWith("exact hPQ hP")), ["⊢ Q -acts-> exact hPQ hP", "hPQ : P → Q -uses-> exact hPQ hP", "hP : P -uses-> exact hPQ hP"]);
});

test("a line that leaves its goal as it was and makes nothing (the head of a step over several lines) draws nothing", () => {
  const start = [g("a", "Q", [])];
  const m = buildMap(start, [{ line: 0, text: "induction n with", before: start, after: start }]);
  assert.equal(m.nodes.filter((n) => n.kind === "move").length, 0);
});

test("the names a line writes are whole identifiers, comments aside", () => {
  assert.deepEqual([...namesInLine("exact hPQ hP -- not h")], ["exact", "hPQ", "hP"]);
  assert.ok(namesInLine("rw [h₁] at h'").has("h₁"));
  assert.ok(namesInLine("obtain ⟨x, hx⟩ := h").has("hx"));
});

test("case names show only where they tell a move's goals apart", () => {
  const start = [g("r", "R", [])];
  const m = buildMap(start, [{ line: 0, text: "apply h", before: start, after: [g("p", "P", [], "a"), g("q", "Q", [], "a")] }]);
  assert.deepEqual(m.nodes.filter((n) => n.kind === "goal").map((n) => n.label), ["⊢ R", "⊢ P", "⊢ Q"]);
});

test("goals first seen inside a block are made by the line that opened it, and a refused head keeps its goal unfinished", () => {
  const start = [g("n", "0 + n = n", [])];
  const zero = g("z", "0 + 0 = 0", []);
  const succ = g("s", "0 + (k + 1) = k + 1", [["ih", "0 + k = k"]]);
  const head = { line: 0, text: "induction n with", before: start, after: start };
  const full = buildMap(start, [head, { line: 1, text: "| zero => rfl", before: [zero], after: [] }, { line: 2, text: "| succ k ih => omega", before: [succ], after: [] }]);
  assert.deepEqual(arrows(full).filter((a) => a.startsWith("induction")), ["induction n with -makes-> ⊢ 0 + 0 = 0", "induction n with -makes-> ⊢ 0 + (k + 1) = k + 1", "induction n with -makes-> ih : 0 + k = k"]);
  assert.equal(full.nodes.find((n) => n.label === "⊢ 0 + n = n")?.state, "done");
  // "Alternative succ has not been provided": the head is refused, the zero case still drawn, the whole not done.
  const part = buildMap(start, [{ ...head, refused: true }, { line: 1, text: "| zero => rfl", before: [zero], after: [] }]);
  assert.equal(part.nodes.find((n) => n.label === "⊢ 0 + 0 = 0")?.state, "done");
  assert.equal(part.nodes.find((n) => n.label === "⊢ 0 + n = n")?.state, "worked");
});

test("all_goals works on every goal it closes; a goal Lean shows again is not drawn twice", () => {
  const start = [g("pp", "P ∧ P", [])];
  const l = g("l", "P", [], "left");
  const r = g("r", "P", [], "right");
  const m = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "all_goals exact hP", before: [l, r], after: [] },
  ]);
  assert.deepEqual(m.nodes.filter((n) => n.kind === "goal").map((n) => n.state), ["done", "done", "done"]);
  // The end of a bullet's last line can show the goals outside it: they are not made again.
  const again = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "· exact hP", before: [l, r], after: [r] },
  ]);
  assert.equal(new Set(again.nodes.map((n) => n.id)).size, again.nodes.length);
  assert.equal(again.nodes.filter((n) => n.kind === "goal").length, 3);
});

test("a part proved on its own line (`have h : P := by linarith`) keeps the rest of the proof, which Lean shows under a new goal", () => {
  const start = [g("a", "False", [["hP", "P"]])];
  const rest = g("b", "False", [["hP", "P"], ["hQ", "Q"]]);
  const m = buildMap(start, [
    { line: 0, text: "have hQ : Q := by simp", before: start, after: [] },
    { line: 1, text: "exact absurd hQ hP", before: [rest], after: [] },
  ]);
  assert.deepEqual(arrows(m), ["⊢ False -acts-> have hQ : Q := by simp", "have hQ : Q := by simp -makes-> ⊢ False", "have hQ : Q := by simp -makes-> hQ : Q", "⊢ False -acts-> exact absurd hQ hP", "hP : P -uses-> exact absurd hQ hP", "hQ : Q -uses-> exact absurd hQ hP"]);
  // It closed its own part, not the goal it worked on.
  assert.equal(m.nodes.find((n) => n.kind === "move" && n.line === 0)?.state, undefined);
  assert.deepEqual(m.nodes.filter((n) => n.kind === "goal").map((n) => n.state), ["done", "done"]);
});

test("a case with `:= by` inside it does not make the next case: that is still the block's head's", () => {
  const start = [g("n", "0 + n = n", [])];
  const zero = g("z", "0 + 0 = 0", []);
  const succ = g("s", "0 + (k + 1) = k + 1", [["ih", "0 + k = k"]]);
  const m = buildMap(start, [
    { line: 0, text: "induction n with", before: start, after: start },
    { line: 1, text: "| zero => exact (show 0 + 0 = 0 := by rfl)", before: [zero], after: [] },
    { line: 2, text: "| succ k ih => omega", before: [succ], after: [] },
  ]);
  assert.deepEqual(arrows(m).filter((a) => a.includes("-makes->")), ["induction n with -makes-> ⊢ 0 + 0 = 0", "induction n with -makes-> ⊢ 0 + (k + 1) = k + 1", "induction n with -makes-> ih : 0 + k = k"]);
  assert.equal(m.nodes.find((n) => n.kind === "move" && n.line === 1)?.state, "closes");
  // Nor when the next case has the same target: it lacks the fact the first case had.
  const pq = g("pq", "Q", [["h", "P ∨ P"]]);
  const inl = g("l", "Q", [["hp", "P"]]);
  const inr = g("r", "Q", [["hp'", "P"]]);
  const c = buildMap([pq], [
    { line: 0, text: "cases h with", before: [pq], after: [pq] },
    { line: 1, text: "| inl hp => exact (show Q := by simp [hp])", before: [inl], after: [] },
    { line: 2, text: "| inr hp' => exact f hp'", before: [inr], after: [] },
  ]);
  const makes = arrows(c).filter((a) => a.includes("-makes->"));
  assert.equal(makes.filter((a) => a === "cases h with -makes-> ⊢ Q").length, 2);
  assert.ok(makes.every((a) => a.startsWith("cases h with")), makes.join("; "));
  assert.equal(c.nodes.find((n) => n.kind === "move" && n.line === 1)?.state, "closes");
});

test("a fact whose type a line changed, which Lean does not mark new, is drawn as made by that line", () => {
  const start = [g("a", "False", [["hp", "2 ∣ p"], ["h", "p ^ 2 = 2"]])];
  const m = buildMap(start, [{ line: 0, text: "obtain ⟨k, rfl⟩ := hp", before: start, after: [g("b", "False", [["h", "(2 * k) ^ 2 = 2"]])] }]);
  assert.ok(arrows(m).includes("obtain ⟨k, rfl⟩ := hp -makes-> h : (2 * k) ^ 2 = 2"));
});

test("no lines: the statement alone", () => {
  const m = buildMap([g("q", "Q", [["hP", "P"]])], []);
  assert.deepEqual(m.nodes.map((n) => `${n.kind} ${n.state ?? ""}`.trim()), ["fact", "goal open"]);
  assert.equal(m.rows, 1);
});

test("a line that left its goal assumed is not done, wherever it is; the other branches keep their own state", () => {
  const start = [g("pq", "P ∧ Q", [["hQ", "Q"]])];
  const l = g("l", "P", [["hQ", "Q"]], "left");
  const r = g("r", "Q", [["hQ", "Q"]], "right");
  const state = (m: ProofMap, name: string) => m.nodes.find((n) => n.label === name)?.state;
  const m = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "· apply?", before: [l, r], after: [], unproved: true },
    { line: 2, text: "· exact hQ", before: [r], after: [] },
  ]);
  assert.deepEqual([state(m, "apply?"), state(m, "left: ⊢ P"), state(m, "⊢ P ∧ Q")], [undefined, "worked", "worked"]);
  assert.deepEqual([state(m, "exact hQ"), state(m, "right: ⊢ Q")], ["closes", "done"]);
  // On the second line of a step: the step's first line is the one drawn.
  const two = buildMap(start, [
    { line: 0, text: "exact ⟨", before: start, after: [] },
    { line: 1, text: "  sorry, hQ⟩", before: [], after: [], unproved: true },
  ]);
  assert.deepEqual([state(two, "exact ⟨"), state(two, "⊢ P ∧ Q")], [undefined, "worked"]);
  // Under a goal of its own, which nothing drawn made, or under the goal that comes after.
  const own = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "· exact id (", before: [l, r], after: [] },
    { line: 2, text: "    by sorry)", before: [g("own", "P", [])], after: [], unproved: true },
    { line: 3, text: "· exact hQ", before: [r], after: [] },
  ]);
  assert.deepEqual([state(own, "exact id ("), state(own, "left: ⊢ P"), state(own, "right: ⊢ Q")], [undefined, "worked", "done"]);
  const next = g("next", "Q", [["k", "Q", true]]);
  const later = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "· exact hP", before: [l, r], after: [] },
    { line: 2, text: "· have k : Q :=", before: [r], after: [next] },
    { line: 3, text: "    sorry", before: [next], after: [next], unproved: true },
    { line: 4, text: "  exact k", before: [next], after: [] },
  ]);
  // A bare `calc` is a step of its own, not the step before it: its goal is worked on, not done.
  const bare = buildMap(start, [
    { line: 0, text: "constructor", before: start, after: [l, r] },
    { line: 1, text: "· exact hP", before: [l, r], after: [] },
    { line: 2, text: "· calc", before: [r], after: [r] },
    { line: 3, text: "    a = b := h1", before: [], after: [] },
    { line: 4, text: "    _ = c := by sorry", before: [], after: [], unproved: true },
  ]);
  assert.deepEqual([state(bare, "exact hP"), state(bare, "left: ⊢ P"), state(bare, "right: ⊢ Q"), state(bare, "⊢ P ∧ Q")], ["closes", "done", "worked", "worked"]);
  // A line that draws nothing still ends the case before it.
  const zero = g("z", "P 0", []);
  const succ = g("s", "P (k + 1)", []);
  const arms = buildMap(start, [
    { line: 0, text: "induction n with", before: start, after: start },
    { line: 1, text: "| zero => exact h0", before: [zero], after: [] },
    { line: 2, text: "| succ k ih =>", before: [succ], after: [succ] },
    { line: 3, text: "  sorry", before: [succ], after: [], unproved: true },
  ]);
  assert.deepEqual([state(arms, "⊢ P 0"), state(arms, "⊢ P (k + 1)"), state(arms, "| zero => exact h0")], ["done", "worked", "closes"]);
  assert.deepEqual([state(later, "left: ⊢ P"), state(later, "right: ⊢ Q"), state(later, "⊢ Q"), state(later, "exact k")], ["done", "worked", "done", "closes"]);
});

test("a refused line draws nothing, and keeps the statement and the step it is inside of unfinished", () => {
  const start = [g("pq", "P ∧ Q", [["hQ", "Q"]])];
  const l = g("l", "P", [["hQ", "Q"]], "left");
  const r = g("r", "Q", [["hQ", "Q"]], "right");
  const states = (m: ProofMap) => m.nodes.filter((n) => n.kind !== "fact").map((n) => `${n.label} ${n.state ?? "-"}`);
  const under = (text: string) =>
    states(buildMap(start, [
      { line: 0, text: "constructor", before: start, after: [l, r] },
      { line: 1, text: "· exact hP", before: [l, r], after: [] },
      { line: 2, text, before: [], after: [], refused: true },
      { line: 3, text: "· exact hQ", before: [r], after: [] },
    ]));
  // Further in than the step above, it is part of that step; level with it, a tactic of its own.
  assert.deepEqual(under("    foo"), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "exact hP -", "exact hQ closes"]);
  assert.deepEqual(under("  foo"), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q done", "exact hP closes", "exact hQ closes"]);
});

test("a goal `case … =>` renamed keeps its node; a fact two cases share keeps both its names (goals as Lean gives them)", () => {
  const start = [g("s", "P", [["hp", "A → P"]])];
  const inl = g("l", "P", [["hp", "A → P"], ["h✝", "A", true]], "inl");
  const inr = g("r", "P", [["hp", "A → P"], ["h✝", "A", true]], "inr");
  const a = g("l2", "P", [["hp", "A → P"], ["a", "A"]]);
  const b = g("r2", "P", [["hp", "A → P"], ["b", "A"]]);
  const m = buildMap(start, [
    { line: 0, text: "cases h", before: start, after: [inl, inr] },
    { line: 1, text: "case inl a =>", before: [a], after: [a] },
    { line: 2, text: "  exact hp a", before: [a], after: [] },
    { line: 3, text: "case inr b =>", before: [b], after: [b] },
    { line: 4, text: "  exact hp b", before: [b], after: [] },
  ]);
  assert.deepEqual(m.nodes.filter((n) => n.kind === "goal").map((n) => n.state), ["done", "done", "done"]);
  assert.deepEqual(m.nodes.filter((n) => n.kind === "fact").map((n) => n.label).sort(), ["a : A", "b : A", "hp : A → P"]);
  assert.ok(arrows(m).includes("a : A -uses-> exact hp a") && arrows(m).includes("b : A -uses-> exact hp b"));
  // A goal that says something else is not taken for it.
  const other = g("x", "Q", [["hp", "A → P"], ["a", "A"]]);
  const no = buildMap(start, [
    { line: 0, text: "cases h", before: start, after: [inl, inr] },
    { line: 1, text: "case inl a => exact hq", before: [other], after: [] },
  ]);
  assert.deepEqual(no.nodes.filter((n) => n.kind === "goal").map((n) => n.state), ["worked", "open", "open"]);
});

test("an accepted proof has every goal done; an attempt taken back is not drawn; a turned line ticks its own goal", () => {
  const goal = (id: string, target: string, caseName?: string): MapGoal => ({ id, target, facts: [], ...(caseName ? { caseName } : {}) });
  const states = (m: ReturnType<typeof buildMap>) => m.nodes.map((n) => `${n.label} ${n.state ?? "-"}`);
  const [g, l, r, k] = [goal("g", "P ∧ P"), goal("l", "P", "left"), goal("r", "P", "right"), goal("k", "Q")];
  const split = { line: 0, text: "constructor", before: [g], after: [l, r] };
  // One block Lean ran for both cases: its lines show one of them at most.
  assert.deepEqual(states(buildMap([g], [split], false)), ["⊢ P ∧ P worked", "constructor -", "left: ⊢ P open", "right: ⊢ P open"]);
  assert.deepEqual(states(buildMap([g], [split], true)), ["⊢ P ∧ P done", "constructor -", "left: ⊢ P done", "right: ⊢ P done"]);
  // `try` / `apply f` failed further on: Lean shows the goal again.
  const failed = [{ line: 0, text: "try", before: [g], after: [g] }, { line: 1, text: "  apply f", before: [g], after: [k] }];
  assert.deepEqual(states(buildMap([g], failed)), ["⊢ P ∧ P worked", "apply f -", "⊢ Q open"]);
  const back = buildMap([g], [...failed, { line: 2, text: "exact h", before: [g], after: [] }]);
  assert.deepEqual(states(back), ["⊢ P ∧ P done", "exact h closes"]);
  assert.ok(back.edges.every((e) => back.nodes.some((n) => n.id === e.from) && back.nodes.some((n) => n.id === e.to)));
  // A fact the attempt made and a later line makes again belongs to the later line.
  const more = (id: string): MapGoal => ({ id, target: "P ∧ P", facts: [{ name: "k", type: "P", inserted: true }] });
  const twice = buildMap([g], [
    { line: 0, text: "try", before: [g], after: [g] },
    { line: 1, text: "  have k := h", before: [g], after: [more("m")] },
    { line: 2, text: "have k := h", before: [g], after: [more("n")] },
    { line: 3, text: "exact ⟨k, k⟩", before: [more("n")], after: [] },
  ]);
  assert.deepEqual(twice.nodes.filter((n) => n.kind === "fact").map((n) => [n.label, n.line]), [["k : P", 2]]);
  assert.deepEqual(twice.edges.filter((e) => e.from === "fact:k : P" || e.to === "fact:k : P").map((e) => e.kind), ["makes", "uses"]);
  assert.ok(twice.edges.every((e) => twice.nodes.some((n) => n.id === e.from) && twice.nodes.some((n) => n.id === e.to)));
  // Lean no longer lists the right goal, so that is the one the line proved.
  assert.deepEqual(states(buildMap([g], [split, { line: 1, text: "swap; exact h", before: [l, r], after: [l] }])), ["⊢ P ∧ P worked", "constructor -", "left: ⊢ P open", "right: ⊢ P done", "swap; exact h closes"]);
});
