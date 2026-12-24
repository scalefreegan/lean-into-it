import assert from "node:assert/strict";
import { test } from "node:test";
import { leavesGoals, placeOf, searchFound, stopsShort, suggestion, NOT_SPLITTABLE, UNCHANGED, around, explain, LEFT_FALSE, leftFalse, chainNotStrict, whatIsLeft } from "./explain.ts";

// The messages are Lean 4.36's own, copied from a real run.

test("apply with a fact that ends in something else", () => {
  const said = "Tactic `apply` failed: could not unify the conclusion of `hPQ`\n  Q\nwith the goal\n  R\n\nNote: The full type of `hPQ` is\n  P → Q\n\nP Q R : Prop\n⊢ R";
  assert.equal(explain(said), "hPQ ends in “Q”, but the goal is “R”. apply needs a fact whose conclusion is the goal.");
});

test("apply with a plain fact that is not the goal", () => {
  assert.match(explain("Tactic `apply` failed: could not unify the type of `hP`\n  P\nwith the goal\n  R\n\n⊢ R") ?? "", /hP says “P”, which is not the goal “R”/);
});

test("exact with a fact of the wrong type", () => {
  assert.match(explain("Type mismatch\n  hP\nhas type\n  P\nbut is expected to have type\n  R") ?? "", /hP says “P”, but the goal is “R”/);
});

test("intro with nothing to assume, an unknown name, a line too many", () => {
  assert.match(explain("Tactic `introN` failed: There are no additional binders or `let` bindings in the goal to introduce\n\n⊢ R") ?? "", /nothing to assume/);
  assert.match(explain("Unknown identifier `hQ`") ?? "", /called hQ/);
  assert.match(explain("No goals to be solved") ?? "", /already finished/);
});

test("a message with no explanation is left to Lean's own words", () => {
  assert.equal(explain("failed to synthesize\n  Decidable P"), null);
});

test("rfl on two sides that differ, and on a goal that is not an equation", () => {
  // Both messages as Lean 4.36 prints them (checked against the real Lean).
  assert.match(explain("Tactic `rfl` failed: The left-hand side\n  2 + 2\nis not definitionally equal to the right-hand side\n  5\n\n⊢ 2 + 2 = 5") ?? "", /“2 \+ 2” and “5” out to the same thing/);
  assert.match(explain("Tactic `rfl` failed: The left-hand side\n  a\nis not definitionally equal to the right-hand side\n  b\n\na b : ℕ\nh : a = b\n⊢ a = b") ?? "", /“a” and “b”/);
  assert.match(explain("Tactic `rfl` failed: Expected the goal to be a binary relation\n\nHint: Reflexivity tactics can only be used on goals of the form `x ~ x` or `R x x`\n\n⊢ 2 + 2 ≠ 5") ?? "", /not an equation/);
});

test("a move that changed nothing is said to have changed nothing", () => {
  assert.match(explain(UNCHANGED) ?? "", /exactly as they were/);
});

test("a bracket left open is said as that, not as Lean's complaint about what follows the proof", () => {
  assert.match(explain("unexpected token '#print'; expected ')'") ?? "", /bracket is still open/);
  assert.match(explain("unexpected token ')'; expected '{' or tactic") ?? "", /not finished/);
});

test("the Level 1 moves' refusals, with the messages Lean really gives", () => {
  assert.match(explain("Tactic `constructor` failed: target is not an inductive datatype\n\nP Q : Prop\nhP : P\n⊢ P") ?? "", /constructor splits/);
  assert.match(explain("Tactic `left` failed: left tactic works for inductive types with exactly 2 constructors\n\n⊢ P ∧ Q") ?? "", /^left chooses a side/);
  assert.match(explain("Tactic `right` failed: target is not an inductive datatype\n\n⊢ P") ?? "", /^right chooses a side/);
  assert.equal(
    explain("Tactic `rcases` failed: `hP : P → Q` is not an inductive datatype"),
    "hP says “P → Q”, which has no parts to take apart. obtain works on an “and”, an “or”, an “if and only if” or a “there exists”.",
  );
  assert.match(explain("Tactic `contradiction` failed\n\nP Q : Prop\nhP : P\n⊢ P ∧ Q") ?? "", /contradict each other/);
  assert.match(explain("numerals are data in Lean, but the expected type is a proposition\n  P : Prop") ?? "", /A number was given/);
  assert.match(
    explain("Tactic `apply` failed: could not unify the conclusion of `hnP`\n  False\nwith the goal\n  Q\n\nNote: The full type of `hnP` is\n  ¬P\n\n⊢ Q") ?? "",
    /hnP ends in “False”, but the goal is “Q”/,
  );
});

test("messages Lean gave for a fact with a colon in it, a wrong kind of witness, and an iff applied whole", () => {
  assert.equal(
    explain("Tactic `rcases` failed: `hPQ : ∀ (n : ℕ), P n → Q n` is not an inductive datatype"),
    "hPQ says “∀ (n : ℕ), P n → Q n”, which has no parts to take apart. obtain works on an “and”, an “or”, an “if and only if” or a “there exists”.",
  );
  assert.equal(
    explain("Type mismatch\n  h4\nhas type\n  P 4\nof sort `Prop` but is expected to have type\n  ℕ\nof sort `Type`"),
    "h4 is a fact (it says “P 4”), but what is wanted here is a thing of the kind ℕ, such as a number.",
  );
  const hint = "\n\nHint: Type class instance resolution failures can be inspected with the `set_option trace.Meta.synthInstance true` command.";
  assert.match(explain(`failed to synthesize instance of type class\n  Neg ℕ${hint}`) ?? "", /ℕ has no negative numbers/);
  assert.match(explain(`failed to synthesize instance of type class\n  OfScientific ℕ${hint}`) ?? "", /no numbers with a decimal point/);
  assert.match(explain("Tactic `apply` failed: could not unify the type of `h`\n  P ↔ Q\nwith the goal\n  Q\n\nP Q : Prop\nh : P ↔ Q\nhP : P\n⊢ Q") ?? "", /Take it apart with obtain first/);
  assert.match(explain("numerals are data in Lean, but the expected type is a proposition\n  6 * 6 = 49 : Prop") ?? "", /Undo takes it back/);
  assert.match(explain(NOT_SPLITTABLE) ?? "", /^constructor splits/);
});

test("the Level 2 moves' refusals, from Lean's own messages", () => {
  assert.match(explain("Tactic `rewrite` failed: Did not find an occurrence of the pattern\n  b\nin the target expression\n  a = c\n\na b c : ℕ\n⊢ a = c") ?? "", /^There is no “b” in the goal “a = c”/);
  assert.match(explain("Invalid rewrite argument: Expected an equality or iff proof or definition name, but `h` is a proof of\n  a ≤ b") ?? "", /^h says “a ≤ b”, which is not an equation/);
  assert.match(explain("omega could not prove the goal:\na possible counterexample may satisfy the constraints\n  d ≥ 0") ?? "", /does not multiply two letters/);
  assert.equal(explain("Tactic `decide` proved that the proposition\n  3 = 5\nis false"), "decide checked it, and “3 = 5” is false.");
  assert.match(explain("Expected type must not contain free variables\n  n + 1 ≠ 0\n\nHint: Use the `+revert` option") ?? "", /has a letter in it/);
  assert.match(explain("`simp` made no progress") ?? "", /^simp found nothing/);
  // Lean v4.36.0's words for push Not with nothing to push, and for push not with a small n.
  assert.match(explain("`push Not` made no progress at `h`") ?? "", /found no “not” to move/);
  assert.match(explain("`push Bool.not` made no progress at `h`") ?? "", /capital N/);
  // filter_upwards on a goal that is not an "eventually" (Lean v4.36.0).
  assert.match(explain("Type mismatch\n  Filter.mp_mem h1 ?m.15\nhas type\n  ?m.20 ∈ Filter.atTop\nbut is expected to have type\n  ∀ (n : ℕ), 0 < f n") ?? "", /^filter_upwards proves a goal that says something holds eventually/);
  // Level 6's moves, on a function that is not continuous everywhere (Lean v4.36.0).
  assert.match(explain("`fun_prop` was unable to prove `Continuous fun x => x ^ 2 + x⁻¹`\n\nIssues:\n  Failed to prove necessary assumption `∀ (x : ℝ), x ≠ 0` when applying theorem `Continuous.fun_inv₀`.") ?? "", /^fun_prop could not prove “Continuous fun x => x \^ 2 \+ x⁻¹”\. One piece needs “∀ \(x : ℝ\), x ≠ 0”/);
  assert.match(explain("Tactic `aesop` failed, failed to prove the goal after exhaustive search.\nInitial goal:\n  ⊢ Continuous fun x => Real.exp x * ↑⌊x⌋\nRemaining goals after safe rules:\n  case hg.hf\n  ⊢ Continuous Int.floor") ?? "", /^The search \(continuity, or aesop\) found no proof that “Continuous fun x => Real\.exp x \* ↑⌊x⌋”\. It got as far as “Continuous Int\.floor”/);
  // Level 7's moves (Lean v4.36.0).
  assert.match(explain("simp_all made no progress") ?? "", /^simp_all found nothing to simplify/);
  assert.match(explain("Tactic `split` failed: Could not split an `if` or `match` expression in the goal\n\nHint: Use `set_option trace.split.failure true` to display additional diagnostic information\n\nn : ℕ\n⊢ n + 0 = n") ?? "", /^split takes apart an if or a match in the goal.*unfold the definition first/s);
  assert.match(explain("Tactic `unfold` failed to unfold `Function.comp` in\n  n + 1 > 0") ?? "", /^unfold replaces a name by its definition, and Function\.comp does not appear where you asked/);
  // A partial def is there, and has no definition to open (Lean v4.36.0).
  assert.match(explain("Tactic `unfold` failed to unfold `collatz` in\n  collatz 1 = 0") ?? "", /^collatz is there, but unfold could not open it/);
  assert.match(explain("Tactic `split` failed: Could not split an `if` or `match` expression in the goal\n\nHint: Use `set_option trace.split.failure true` to display additional diagnostic information\n\n⊢ ∀ (n : ℕ), (if n = 0 then 1 else n) > 0") ?? "", /under a ∀ cannot be split until its variable is introduced/);
  assert.match(explain("Tactic `split` failed: Could not split an `if` or `match` expression in the type `n + 0 = 1` of `h`\n\nHint: Use `set_option trace.split.failure true` to display additional diagnostic information\n\nn : ℕ\nh : n + 0 = 1\n⊢ True") ?? "", /^split at h takes apart an if or a match in h/);
  // Level 8's: aesop with no rule that fits (Lean v4.36.0).
  assert.match(explain("Tactic `aesop` failed, made no progress\nInitial goal:\n  a b : ℕ\n  h : a < b\n  ⊢ a * a < b * b") ?? "", /^aesop found nothing to do.*does not show the goal is false/s);
  assert.match(explain("Tactic `rfl` failed: The left-hand side\n  0 + a\nis not definitionally equal to the right-hand side\n  a\n\na : ℕ\n⊢ 0 + a = a") ?? "", /“0 \+ a” and “a”/);
});

test("the line exact? proposes is read out of Lean's note", () => {
  assert.equal(suggestion("Try this:\n  [apply] exact Nat.le_trans h1 h2"), "exact Nat.le_trans h1 h2");
  assert.equal(suggestion("Try this: exact h"), "exact h");
  assert.equal(suggestion("unsolved goals"), null);
});

test("a line apply? proposes that leaves goals is told from one that finishes", () => {
  // Lean 4.36 + Mathlib, `example (a b : ℕ) : a < b + 1 := by apply?`.
  const partial = "Try this:\n  [apply] refine Nat.lt_add_right 1 ?_\n  -- Remaining subgoals:\n  -- ⊢ a < b";
  assert.equal(suggestion(partial), "refine Nat.lt_add_right 1 ?_");
  assert.equal(leavesGoals(partial), true);
  assert.equal(leavesGoals("Try this:\n  [apply] exact Order.lt_add_one_iff.mpr h"), false);
  // The same Lean's rw?: what is left after the dashes, or that nothing is.
  assert.equal(leavesGoals("Try this:\n  [apply] rw [Nat.left_distrib]\n  -- a * b + a * c = a * c + a * b"), true);
  assert.equal(leavesGoals("Try this:\n  [apply] rw [Nat.add_comm]\n  -- no goals"), false);
});

test("the whole script aesop? proposes is read, and one that stops at sorry is told from one that finishes", () => {
  // Lean 4.36 + Mathlib, `aesop?` on (p ∨ r) ∧ (q ∨ r) from p ∧ q ∨ r.
  const cases = "Try this:\n\n  [apply]   cases h with\n    | inl h_1 => simp_all only [true_or, and_self]\n    | inr h_2 => simp_all only [or_true, and_self]";
  assert.equal(suggestion(cases), "cases h with\n  | inl h_1 => simp_all only [true_or, and_self]\n  | inr h_2 => simp_all only [or_true, and_self]");
  assert.equal(leavesGoals(cases), false);
  // Several steps in a row are pushed further in.
  const steps = "Try this:\n\n  [apply]     simp_all only [gt_iff_lt]\n    obtain ⟨w, h⟩ := h\n    apply Exists.intro\n    · exact left";
  assert.equal(suggestion(steps), "simp_all only [gt_iff_lt]\nobtain ⟨w, h⟩ := h\napply Exists.intro\n· exact left");
  const stopped = "Try this:\n\n  [apply]     simp_all only [true_and]\n    obtain ⟨left, right⟩ := h\n    sorry";
  assert.equal(suggestion(stopped), "simp_all only [true_and]\nobtain ⟨left, right⟩ := h\nsorry");
  assert.equal(stopsShort(suggestion(stopped)!), true);
  assert.equal(leavesGoals(stopped), false, "Lean assumed nothing: the goal is still there");
  assert.equal(stopsShort("exact sorry_free h"), false);
  assert.equal(stopsShort(suggestion(steps)!), false);
  // One long line Lean wrapped, and one with what it leaves after it.
  assert.equal(suggestion("Try this:\n  [apply] exact of_eq_true\n    (Eq.trans h (and_self True))"), "exact of_eq_true\n  (Eq.trans h (and_self True))");
  assert.equal(suggestion("Try this:\n  [apply] refine f\n    ?_\n  -- Remaining subgoals:\n  -- ⊢ a < b"), "refine f\n  ?_");
});

test("what a search found is written so that it can go where the search is", () => {
  const steps = "Try this:\n\n  [apply]     simp_all only\n    obtain ⟨w, h⟩ := h\n    exact h";
  const note = (body: string, message: string, search = "aesop?", nth = 0) => {
    const at = body.indexOf(search, nth);
    const line = body.slice(0, at).split("\n").length - 1;
    const character = at - (body.lastIndexOf("\n", at) + 1);
    return { severity: "info" as const, line, message, range: { start: { line, character }, end: { line, character: character + search.length } } };
  };
  const found = (body: string, ...messages: string[]) => searchFound(body, messages.map((m) => note(body, m)));
  const plain = "simp_all only\nobtain ⟨w, h⟩ := h\nexact h";
  const inBrackets = "(simp_all only\n obtain ⟨w, h⟩ := h\n exact h)";
  for (const body of ["aesop?", "intro x\naesop?", "· aesop?", "have k : p := by aesop?\nexact k"]) assert.equal(found(body, steps)?.script, plain, body);
  for (const body of ["intro x hx; aesop?", "constructor <;> aesop?", "constructor <;> -- both\n  aesop?", "aesop? <;> rfl", "exact ⟨by aesop?, h⟩"]) assert.equal(found(body, steps)?.script, inBrackets, body);
  assert.equal(found("intro x; exact?", "Try this:\n  [apply] exact h")?.script ?? null, "exact h");
  // After <;> there is a note for each goal: the same steps serve them all, different ones do not.
  assert.equal(found("constructor <;> aesop?", steps, steps)?.differs, false);
  assert.equal(found("constructor <;> aesop?", "Try this:\n  [apply] simp_all only", steps)?.differs, true);
  assert.equal(found("constructor <;> aesop?", "Try this:\n  [apply] simp_all only", "Try this:\n\n  [apply]   sorry")?.differs, true);
  // apply? lists many steps for one goal, and a bare sorry says nothing.
  const partial = "Try this:\n  [apply] refine f ?_\n  -- Remaining subgoals:\n  -- ⊢ a < b";
  assert.deepEqual(searchFound("apply?", [note("apply?", partial, "apply?"), note("apply?", partial.replace("f", "g"), "apply?")]), { script: "refine f ?_", line: 0, partial: true, short: false, differs: false });
  // After <;>, though, an apply? that finishes a goal has found only that goal's line.
  const both = "constructor <;> apply?";
  assert.equal(searchFound(both, [note(both, "Try this:\n  [apply] exact h", "apply?"), note(both, "Try this:\n  [apply] exact k", "apply?")])?.differs, true);
  assert.equal(searchFound(both, [note(both, partial, "apply?"), note(both, "Try this:\n  [apply] exact k", "apply?")])?.differs, true);
  assert.equal(found("aesop?", "Try this:\n\n  [apply]   sorry"), null);
  // Of two searches, the one that finished, with its line.
  const two = "constructor\n· aesop?\n· aesop?";
  assert.equal(searchFound(two, [note(two, "Try this:\n\n  [apply]     simp_all only\n    sorry"), note(two, steps, "aesop?", 22)])?.line, 2);
});

test("a rewrite pattern with a gap in it, and omega with nothing to go on", () => {
  assert.match(explain("Tactic `rewrite` failed: Did not find an occurrence of the pattern\n  f (?k + 1)\nin the target expression\n  f 0 = 0\n") ?? "", /like \?k, stands for anything/);
  assert.match(explain("omega could not prove the goal:\nNo usable constraints found. You may need to unfold definitions so `omega` can see linear arithmetic facts") ?? "", /taken apart with obtain/);
  assert.match(explain("omega could not prove the goal:\nNo usable constraints found. You may need to unfold definitions so `omega` can see linear arithmetic facts") ?? "", /set membership has to be written as its property first/);
});

test("the moves of algebra and inequalities, refused", () => {
  assert.match(explain("The `ring` tactic failed to close the goal.") ?? "", /does not read/);
  assert.doesNotMatch(explain("The `ring` tactic failed to close the goal.") ?? "", /ring_nf/);
  assert.match(explain("`ring_nf` made no progress on the goal") ?? "", /could not even tidy either side/);
  assert.match(explain("linarith failed to find a contradiction\na b c : ℝ\nh : a ≤ b\nhc : 0 ≤ c\na✝ : b * c < a * c\n⊢ False\nfailed") ?? "", /a product of two letters, such as ab or x², is a single unknown quantity/);
  // No assumed opposite of the goal among the facts: the goal was not a comparison.
  assert.match(explain("linarith failed to find a contradiction\na b : ℝ\nh : a < b\n⊢ False\nfailed") ?? "", /^linarith found no comparison to prove in this goal.*taken apart first/);
  assert.match(explain("not a positivity goal") ?? "", /0 < A, 0 ≤ A or A ≠ 0/);
  assert.match(explain("failed to prove positivity/nonnegativity/nonzeroness") ?? "", /subtraction/);
  assert.match(explain("`gcongr` did not make progress.\n\na b : ℝ\nh : a ≤ b\n⊢ a - 1 ≤ b + a") ?? "", /same form/);
  assert.match(explain("`field_simp` made no progress on the goal") ?? "", /no fraction/);
  // decide on a real number: Lean's message is about its internals.
  assert.match(explain("Tactic `decide` failed to reduce\n  @decide (2 + 2 = 4) ((2 + 2).decidableEq 4)\nto `true` or `false`.\n\nAfter unfolding the instances `Classical.propDecidable`, `LinearOrder.toDecidableEq`, and `Real.decidableEq`, reduction got stuck at\n  Classical.choice ⋯") ?? "", /norm_num/);
});

test("a rewrite under a for-all or a there-exists is not told the pattern is missing", () => {
  const under = explain("Tactic `rewrite` failed: Did not find an occurrence of the pattern\n  f ?x\nin the target expression\n  ∀ (x y : ℝ), x ≤ y → f x ≤ f y\n\nf : ℝ → ℝ\n⊢ ∀ (x y : ℝ), x ≤ y → f x ≤ f y") ?? "";
  assert.match(under, /^rw found no “f \?x” it can replace/);
  assert.match(under, /“for all” introduces.*intro/);
  assert.doesNotMatch(under, /There is no/);
  assert.match(explain("Tactic `rewrite` failed: Did not find an occurrence of the pattern\n  f ?x\nin the target expression\n  ∃ x, f x = 3\n") ?? "", /“there exists” introduces.*use/);
});

test("a chain whose links point opposite ways", () => {
  const mixed = explain("invalid 'calc' step, failed to synthesize `Trans` instance\n  Trans LE.le GE.ge ?m.14\n\nHint: Additional diagnostic information may be available using the `set_option diagnostics true` command.") ?? "";
  assert.match(mixed, /a “≤” link and then a “≥” link/);
  assert.match(mixed, /point the same way/);
  assert.match(explain("invalid 'calc' step, failed to synthesize `Trans` instance\n  Trans Foo Bar ?m.1") ?? "", /^This chain has two links/);
  assert.match(explain("'calc' expression has type\n  a < c\nbut is expected to have type\n  a ≤ c") ?? "", /^This chain proves “a < c”, but the goal is “a ≤ c”/);
});

test("ring's remark that it did not finish is not a line to try", () => {
  const note = "Try this:\n  [apply] ring_nf\n  \n  The `ring` tactic failed to close the goal. Use `ring_nf` to obtain a normal form.";
  assert.equal(suggestion(note), null);
  assert.equal(suggestion("Try this:\n  [apply] exact Nat.le_trans h1 h2"), "exact Nat.le_trans h1 h2");
});

test("a fact Lean prints unfolded over several lines is not quoted back", () => {
  const said = explain("Tactic `rcases` failed: `h : Quot.lift (fun a₁ ↦ Quotient.lift ((fun x1 x2 ↦ x1 < x2) a₁) ⋯ 1) ⋯\n  (Quotient.map₂ (fun x1 x2 ↦ x1 ⊔ x2) ⋯ (↑3 + -x.cauchy) (-(↑3 + -x.cauchy)))` is not an inductive datatype");
  assert.equal(said, "h is not a fact with parts to take apart. obtain works on an “and”, an “or”, an “if and only if” or a “there exists”.");
});

test("exact? finding nothing, and a goal worked out to False, from Lean's own messages", () => {
  // Lean 4.36 + Mathlib, `example (P Q : Prop) (h : P) : Q := by exact?`.
  assert.match(explain("`exact?` could not close the goal. Try `apply?` to see partial suggestions.") ?? "", /found no single step/);
  // `example : (2:ℕ) + 2 = 5 := by norm_num` leaves the goal False; so does exfalso or by_contra.
  assert.match(explain("unsolved goals\n⊢ False") ?? "", /^What is left to show is False/);
  assert.match(explain("unsolved goals\nP : Prop\nh : P\nhn : ¬P\n⊢ False") ?? "", /contradict each other/);
  // Two goals left, one of them False: the general sentence.
  assert.equal(explain("unsolved goals\ncase a\n⊢ P\n\ncase b\n⊢ False"), "Every line is fine so far, but there is still something left to show.");
  assert.equal(explain("unsolved goals\n⊢ x < y"), "Every line is fine so far, but there is still something left to show.");
});

test("a fact given something it cannot take, from Lean's own messages", () => {
  // Lean 4.36: `example (P Q : Prop) (h : P) (hQ : Q) : P := by exact h hQ`.
  assert.equal(
    explain("Function expected at\n  h\nbut this term has type\n  P\n\nNote: Expected a function because this term is being applied to the argument\n  hQ"),
    "h says “P”, which is not an “if… then” or a “for all”, so nothing can be given to it. Only a fact of that form takes a fact or a thing after its name.",
  );
  // `example (P Q : Prop) (h : P → Q) (hQ : Q) : Q := by exact h hQ`.
  assert.equal(
    explain("Application type mismatch: The argument\n  hQ\nhas type\n  Q\nbut is expected to have type\n  P\nin the application\n  h hQ"),
    "In h hQ, hQ says “Q”, but what goes in that place has to say “P”.",
  );
  // The False sentence names the taught move and the exfalso way in; only one goal False counts.
  assert.match(LEFT_FALSE, /apply a fact of the form “not A”/);
  assert.match(LEFT_FALSE, /exfalso/);
  assert.equal(leftFalse("unsolved goals\nh : P → False\n⊢ Q"), false);
  assert.equal(leftFalse("unsolved goals\n⊢ False ∧ P"), false);
  assert.equal(leftFalse("unsolved goals\ncase h\n⊢ False\n"), true);
});

test("a chain that proves ≤ where < is wanted: the c < c Lean adds is named for what it is", () => {
  const weak = "unsolved goals\ncase calc.step\na b c : ℝ\nh1 : a ≤ b\nh2 : b < c\n⊢ c < c";
  const said = chainNotStrict(weak) ?? "";
  assert.match(said, /^This chain gets to c, but none of its links is strict, so it proves less than the goal’s “<”/);
  assert.match(said, /“c < c”, which can never be proved/);
  assert.equal(whatIsLeft(weak), said);
  assert.equal(explain(weak), said);
  // The same with > and a longer expression.
  assert.match(chainNotStrict("unsolved goals\ncase calc.step\nx : ℝ\n⊢ x ^ 2 + 1 > x ^ 2 + 1") ?? "", /gets to x \^ 2 \+ 1, but none of its links is strict, so it proves less than the goal’s “>”/);
  // Inside a bullet or a case, the tag carries that case's name.
  assert.match(chainNotStrict("unsolved goals\ncase left.calc.step\na c : ℝ\n⊢ c < c") ?? "", /^This chain gets to c/);
  // A chain that stops short leaves an honest next link: nothing particular to say.
  assert.equal(chainNotStrict("unsolved goals\ncase calc.step\na b c : ℝ\n⊢ b < c"), null);
  // Not a calc leftover, two goals, or a goal that only looks alike.
  assert.equal(chainNotStrict("unsolved goals\n⊢ c < c"), null);
  assert.equal(chainNotStrict("unsolved goals\ncase calc.step\n⊢ c < c\n\ncase other\n⊢ P"), null);
  assert.equal(chainNotStrict("unsolved goals\ncase calc.step\n⊢ a < b < a"), null);
  assert.equal(chainNotStrict("unsolved goals\ncase calc.step\n⊢ c = c"), null);
  // Only False left is still the False sentence.
  assert.equal(whatIsLeft("unsolved goals\ncase h\n⊢ False\n"), LEFT_FALSE);
});

test("show and change that restate as something else are told what they may write", () => {
  assert.equal(
    explain("`show` tactic failed, pattern\n  5 > 3\nis not definitionally equal to target\n  5 ∈ {n | n > 2}"),
    "show restates the goal as something that means the same by definition, and “5 > 3” is not “5 ∈ {n | n > 2}” by definition. Write exactly what it says with its definitions unfolded, and nothing more. For a membership such as x ∈ {n | n > 2}, that is x > 2. A claim that follows from it but says something else has to be proved.",
  );
  assert.match(explain("'change' tactic failed, pattern\n  a > 3\nis not definitionally equal to target\n  a ∈ {n | n > 2}") ?? "", /^change restates the goal, or the fact after at, as something .* “a > 3” is not “a ∈ \{n \| n > 2\}” by definition/);
  // The counterexample omega shows when a membership in the goal was passed over.
  assert.match(explain("omega could not prove the goal:\na possible counterexample may satisfy the constraints\n  b ≥ 3\nwhere\n b := ↑a") ?? "", /set membership has to be written as its property first/);
});

test("show's sentence gives the membership example only for a membership, and reads the message Lean writes with several goals", () => {
  const eq = explain("`show` tactic failed, pattern\n  0 + x = x\nis not definitionally equal to target\n  x + 0 = x") ?? "";
  assert.match(eq, /“0 \+ x = x” is not “x \+ 0 = x” by definition/);
  assert.doesNotMatch(eq, /membership/);
  assert.match(explain("`show` tactic failed, no goals unify with the given pattern.\n\nIn the first goal, the pattern\n  1 = 2\nis not definitionally equal to the target\n  P\n(Errors for other goals omitted)") ?? "", /^show restates the goal .* “1 = 2” is not “P” by definition\. Write/);
  assert.doesNotMatch(explain("`show` tactic failed, pattern\n  x ∈ {1, 2}\nis not definitionally equal to target\n  x ∈ {1, 3}") ?? "", /membership/);
  const wrapped = explain("`show` tactic failed, no goals unify with the given pattern.\n\nIn the first goal, the pattern\n  a + b + c =\n    c + b + a\nis not definitionally equal to the target\n  a ∈\n    {n | n > 2}\n(Errors for other goals omitted)") ?? "";
  assert.match(wrapped, /“a \+ b \+ c = c \+ b \+ a” is not “a ∈ \{n \| n > 2\}” by definition/);
  assert.match(wrapped, /that is x > 2/);
  assert.doesNotMatch(wrapped, /Errors for other goals/);
  assert.match(explain("'change' tactic failed, no goals unify with the given pattern.\n\nIn the first goal, the pattern\n  a > 3\nis not definitionally equal to the target\n  a > 2\n(Errors for other goals omitted)") ?? "", /^change restates the goal, or the fact after at, .* “a > 3” is not “a > 2” by definition/);
  assert.doesNotMatch(explain("omega could not prove the goal:\nNo usable constraints found.") ?? "", /nothing else|<, and =/);
});

test("omega's membership advice is given only where the statement or the goals have a set-builder membership", () => {
  const none = "omega could not prove the goal:\nNo usable constraints found.";
  const counter = "omega could not prove the goal:\na possible counterexample may satisfy the constraints\n  b ≥ 3";
  // Nothing known of the proof: the advice is given, as before.
  assert.match(explain(none) ?? "", /set membership has to be written/);
  // Level 2's Even: no set anywhere.
  const even = around("(n : ℕ) (h : Even n) : Even (n + 2)", [{ hypotheses: [{ names: ["n"], type: "ℕ" }, { names: ["h"], type: "Even n" }], target: "Even (n + 2)" }]);
  assert.doesNotMatch(explain(none, even) ?? "", /set membership/);
  assert.match(explain(none, even) ?? "", /taken apart with obtain/);
  assert.doesNotMatch(explain(counter, even) ?? "", /set membership/);
  assert.match(explain(counter, even) ?? "", /does not look inside a function\.$/);
  // A membership in the statement, or only in a fact on the board.
  assert.match(explain(none, around("(a : ℕ) (ha : a ∈ {n | n > 2}) : a + 1 > 3", null)) ?? "", /set membership has to be written/);
  assert.match(explain(counter, around("(a : ℕ) : a > 0", [{ hypotheses: [{ names: ["hm"], type: "a ∈ {x : ℕ | x > 1}" }], target: "a > 0" }])) ?? "", /set membership has to be written/);
  // A statement about sets with no ∈ in it: the memberships come after intro.
  assert.match(explain(none, around(": {n : ℕ | ∃ k, n = 6 * k} ⊆ {n : ℕ | ∃ k, n = 3 * k}", [])) ?? "", /set membership has to be written/);
  assert.match(explain(counter, around("(x : ℕ) (h : x ∈ setOf fun n => n > 3) : x > 3", null)) ?? "", /set membership has to be written/);
  // Divides is ∣, not the set-builder's bar.
  assert.doesNotMatch(explain(none, around("(n : ℕ) (h : 3 ∣ n) : 3 ∣ n + 3", null)) ?? "", /set membership/);
  // A finite set listed out is not a set-builder membership.
  assert.doesNotMatch(explain(none, around("(x : ℕ) (h : x ∈ ({1, 2} : Set ℕ)) : x < 3", null)) ?? "", /set membership/);
});

// Messages below from Lean v4.36.0, each at the place it gave.
const at = (body: string, line: number, from: number, to: number) => placeOf(body, { line, range: { start: { line, character: from }, end: { line, character: to } } });

test("the place of an error: what Lean marked, or the rest of the line it named", () => {
  const body = "skip\n  rify at h\nexact h";
  assert.deepEqual(at(body, 1, 2, 11), { before: "skip\n  ", text: "rify at h" });
  assert.deepEqual(placeOf(body, { line: 1 }), { before: "skip\n  ", text: "rify at h" });
  assert.equal(placeOf(body, { line: null }), undefined);
  assert.equal(placeOf(body, { line: 7 }), undefined);
});

test("rify, zify and qify fail as simp: the words are theirs, and simp's are about what it was given", () => {
  const said = "`simp` made no progress";
  assert.equal(
    explain(said, "", at("rify at h", 0, 0, 9)),
    "rify restates a claim about natural numbers, integers or rational numbers as one about real numbers, and found nothing to restate in h. Its numbers may be real numbers already, or of a larger kind, or it may not compare numbers at all.",
  );
  assert.match(explain(said, "", at("skip; rify", 0, 6, 10)) ?? "", /^rify .* nothing to restate in this goal/);
  assert.match(explain(said, "", at("zify at h k ⊢", 0, 0, 13)) ?? "", /^zify .* as one about integers, .* in h or k or the goal/);
  assert.match(explain(said, "", at("first | rify at h | simp", 0, 20, 24)) ?? "", /^simp found nothing .* makes this goal simpler/);
  assert.match(explain(said, "", at("simp at h", 0, 0, 9)) ?? "", /^simp found nothing .* makes h simpler/);
  assert.match(explain(said) ?? "", /^simp found nothing .* makes this goal simpler/);
});

test("choose with using forgotten is told so, and is not told about intro", () => {
  const intro = "Tactic `introN` failed: There are no additional binders or `let` bindings in the goal to introduce\n\n⊢ ∃ g, ∀ (x : ℝ), P x (g x)";
  assert.match(explain(intro, "", at("choose g hg h", 0, 0, 13)) ?? "", /^To say which fact to use, end the line with using/);
  assert.match(explain(intro, "", at("intro x", 0, 6, 7)) ?? "", /^There is nothing to assume here/);
  assert.match(explain(intro, "", at("choose g using h", 0, 0, 16)) ?? "", /^choose needs at least two names before using/);
  const shape = "expected a term of the shape `∀ xs, ∃ a, p xs a` or `∀ xs, p xs ∧ q xs`";
  assert.match(explain(shape, "", at("choose g hg", 0, 0, 11)) ?? "", /With no using, it took the first thing the goal introduces, and either .* or there are more names/);
  assert.match(explain(shape, "", at("choose g hg using h", 0, 0, 19)) ?? "", /The fact after using is not of this form/);
});

test("filter_upwards given what it cannot use: Lean's own lemma and ?m.26 are not quoted", () => {
  const given = (fact: string, says: string, filter = "Filter.atTop") =>
    explain(`Application type mismatch: The argument\n  ${fact}\nhas type\n  ${says}\nbut is expected to have type\n  ?m.26 ∈ ${filter}\nin the application\n  Filter.mp_mem ${fact}`) ?? "";
  const cases: [string, RegExp][] = [
    [given("hp", "∀ (n : ℕ), p n"), /hp says “∀ \(n : ℕ\), p n”, a “for all”, which does not go in the brackets/],
    [given("h3", "p 3"), /h3 says “p 3”, which is not of that form/],
    [given("z", "∀ᶠ (x : ℝ) in nhds 0, x < 1", "nhds 1"), /“∀ᶠ … in nhds 1, …”\. z says .* not about the same thing as the goal/],
    [given("Filter.eventually_ge_atTop", "∀ (a : ?m.28), ∀ᶠ (x : ?m.28) in Filter.atTop, a ≤ x"), /only once it is given what comes before that/],
    [given("hh", "∃ N, ∀ n ≥ N, a n < 5"), /written out\. Put Filter\.eventually_atTop\.mpr hh there instead, if /],
    [given("ha", "∀ ε > 0, ∃ N, ∀ n ≥ N, |a n - L| < ε"), /one such fact for every positive number.* Filter\.eventually_atTop\.mpr \(ha 1 one_pos\) is an “eventually”/],
    [explain("numerals are data in Lean, but the expected type is a proposition\n  ?m.26 ∈ Filter.atTop : Prop") ?? "", /^filter_upwards takes, .* A number is not a fact/],
  ];
  for (const [said, plain] of cases) {
    assert.match(said, plain);
    assert.doesNotMatch(said, /mp_mem|\?m\./);
  }
});

test("filter_upwards: a goal that is not an eventually, a name too many, and the errors that follow a refused fact", () => {
  const goal = "Tactic `apply` failed: could not unify the conclusion of the term\n  ?s ∈ ?f\nwith the goal\n  ∃ n, q n\n\nNote: The full type of the term is\n  ∀ {α : Type ?u.19} {f : Filter α} {s : Set α}, (∀ (a : α), a ∈ s) → s ∈ f\n\n⊢ ∃ n, q n";
  assert.match(explain(goal) ?? "", /This goal is not an “eventually”/);
  const intro = "Tactic `introN` failed: There are no additional binders or `let` bindings in the goal to introduce\n\n⊢ q n";
  assert.match(explain(intro, "", at("filter_upwards [h1] with n hn hm", 0, 30, 32)) ?? "", /^There is nothing left for this name/);
  assert.match(explain(intro, "", at("filter_upwards [h1] with n hn\nintro x", 1, 6, 7)) ?? "", /^There is nothing to assume here/);
  const after = "Invalid rewrite argument: Expected an equality or iff proof or definition name, but `hn` is a proof of\n  n ∈ ?m.26";
  assert.match(explain(after, "", at("filter_upwards [hp] with n hn\nrw [hn]", 1, 4, 6)) ?? "", /^This comes from the filter_upwards line before it/);
  assert.match(explain(after, "", at("rw [hn]", 0, 4, 6)) ?? "", /which is not an equation/);
  // Where Lean only wants a membership, the fact and the filter_upwards line are fine.
  const wants = "Application type mismatch: The argument\n  hn\nhas type\n  p n\nbut is expected to have type\n  ?m.101 ∈ ?m.102 ∩ ?m.103\nin the application\n  Set.mem_of_mem_inter_left hn";
  assert.match(explain(wants, "", at("filter_upwards [h1] with n hn\nhave := Set.mem_of_mem_inter_left hn", 1, 34, 36)) ?? "", /^In Set\.mem_of_mem_inter_left hn, hn says “p n”/);
  assert.match(explain(intro, "", at("filter_upwards [h1] with n hn using by intro x", 0, 45, 46)) ?? "", /^There is nothing to assume here/);
  assert.match(explain("Type mismatch\n  Filter.mp_mem (hl 1 one_pos) ?m.33\nhas type\n  ?m.38 ∈ Filter.atTop\nbut is expected to have type\n  ∃ n, |a n| < 1") ?? "", /This goal is not an “eventually”/);
  // A fact "∃ᶠ" (frequently) is not an "eventually" written out: it does not get that advice.
  const freq = "Application type mismatch: The argument\n  hf\nhas type\n  ∀ ε > 0, ∃ᶠ (n : ℕ) in Filter.atTop, |a n| < ε\nbut is expected to have type\n  ?m.26 ∈ Filter.atTop\nin the application\n  Filter.mp_mem hf";
  assert.match(explain(freq) ?? "", /a “for all”, which does not go in the brackets/);
  // Where the names on both sides of a membership are unknown, the fact is to blame, not the filter_upwards line.
  const unknown = "Type mismatch\n  Set.mem_of_mem_inter_left ?m.112\nhas type\n  ?m.109 ∈ ?m.110\nbut is expected to have type\n  1 = 2";
  assert.match(explain(unknown, "", at("filter_upwards [h1] with n hn\nhave h3 : (1:ℕ) = 2 := Set.mem_of_mem_inter_left hn", 1, 20, 56)) ?? "", /^Set\.mem_of_mem_inter_left \?m\.112 says “\?m\.109 ∈ \?m\.110”/);
});
