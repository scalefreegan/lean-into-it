import assert from "node:assert/strict";
import { test } from "node:test";
import { assemble, axiomsOf, ranOf, bracketOf, leftBrackets, commandsOf, commandsSource, DISPLAY, HEADER, THEOREM, replayOf, usesOf, refusedUses, ALWAYS_ALLOWED, isBlank, bodyLines, endOfBody, escapesIn, forbiddenIn, isLinterRemark, judge as judgeWith, lex, ringFailures, ringNotes, toBody, toSource, ranUnnamed, leanRanIt, type BodyDiagnostic, type Diagnostic, gapPosition, fillBody, fillProblem, GAP, gapLine } from "./proof.ts";

/** judge with nothing forbidden, Lean's report that no axiom is used, and the kernel replay's "ok", unless said otherwise. */
const judge = (diagnostics: BodyDiagnostic[], body: string, forbid: string[] = [], axioms: string[] | null = [], replay: string | null = "ok") => judgeWith(diagnostics, body, forbid, axioms, replay);

const at = (line: number, message: string, severity: Diagnostic["severity"] = "error"): Diagnostic => ({
  severity,
  message,
  start: { line, character: 0 },
  end: { line, character: 1 },
});

test("the source is the statement as a named theorem, the body in brackets under by, then the axiom report", () => {
  assert.equal(
    assemble("(P : Prop)  (hP : P) :\n P", "exact hP\n\n"),
    "import Mathlib import LeanIntoIt.Replay import LeanIntoIt.Uses import LeanIntoIt.Ran import LeanIntoIt.Commands\n\nset_option pp.beta true in theorem lii_exercise (P : Prop) (hP : P) : P := by\n  (\n    exact hP\n  )\n\n#print axioms lii_exercise\n#lii_replay\n#lii_uses lii_exercise\n",
  );
});

test("an empty body is sent as a tactic that does nothing, so Lean reports the opening goal", () => {
  assert.equal(assemble("(P : Prop) : P → P", "  \n"), "import Mathlib import LeanIntoIt.Replay import LeanIntoIt.Uses import LeanIntoIt.Ran import LeanIntoIt.Commands\n\nset_option pp.beta true in theorem lii_exercise (P : Prop) : P → P := by\n  (\n    skip\n  )\n\n#print axioms lii_exercise\n#lii_replay\n#lii_uses lii_exercise\n");
  assert.deepEqual(toSource(endOfBody("")), { line: 4, character: 8 });
});

test("the end of the body is the end of its last non-blank line, in source coordinates", () => {
  assert.deepEqual(bodyLines("intro h\nexact h\n\n  \n"), ["intro h", "exact h"]);
  assert.deepEqual(endOfBody("intro h\nexact h\n\n"), { line: 1, character: 7 });
  assert.deepEqual(toSource({ line: 1, character: 7 }), { line: 5, character: 11 });
});

const FOOTER = "\n\nNote: This linter can be disabled with `set_option linter.unusedVariables false`";

test("diagnostics come back in body lines; one on the statement has no line; a linter's remark is dropped", () => {
  const body = "apply h\nexact hP";
  const out = toBody([at(2, "unsolved goals\n⊢ P"), at(5, "Unknown identifier `hP`"), at(5, `unused variable \`hQ\`${FOOTER}`, "warning")], body);
  assert.deepEqual(out, [
    { severity: "error", message: "unsolved goals\n⊢ P", line: null },
    { severity: "error", message: "Unknown identifier `hP`", line: 1, range: { start: { line: 1, character: 0 }, end: { line: 1, character: 0 } } },
  ]);
});

test("where Lean pointed comes back in the body's own columns, cut off at the body's end", () => {
  const body = "apply h\nexact hP";
  const span = (startLine: number, startChar: number, endLine: number, endChar: number, message = "Unknown identifier `hP`"): Diagnostic => ({ severity: "error", message, start: { line: startLine, character: startChar }, end: { line: endLine, character: endChar } });
  // Source line 5 is body line 1, and the body is indented four columns.
  assert.deepEqual(toBody([span(5, 10, 5, 12)], body)[0].range, { start: { line: 1, character: 6 }, end: { line: 1, character: 8 } });
  // A span running past the body (into the closing bracket) ends where the body does.
  assert.deepEqual(toBody([span(4, 4, 9, 3)], body)[0].range, { start: { line: 0, character: 0 }, end: { line: 1, character: 8 } });
  // On the statement: no line and no range.
  assert.equal(toBody([span(2, 0, 2, 5, "unsolved goals\n⊢ P")], body)[0].range, undefined);
  // Blamed on another line than Lean named (a bracket left open on line 0, noticed at the axiom line): no range.
  const moved = toBody([span(9, 0, 9, 6, "unexpected token '#print'; expected ')'")], "apply (hPQ\nexact hP")[0];
  assert.equal(moved.line, 0);
  assert.equal(moved.range, undefined);
});

test("an error is never dropped, even when its text looks like a linter's", () => {
  // Lean quotes the learner's own names: `exact linter.nope` gives the first, a
  // hypothesis named linter.x the second. Neither may make the proof pass.
  for (const message of ["Unknown identifier `linter.nope`", "unsolved goals\nlinter.x : True\n⊢ Q", `anything${FOOTER}`]) {
    const body = "exact linter.nope";
    const out = toBody([at(4, message)], body);
    assert.equal(out.length, 1, message);
    assert.equal(judge(out, body).solved, false, message);
  }
  assert.equal(isLinterRemark({ severity: "error", message: `x${FOOTER}` }), false);
  assert.equal(isLinterRemark({ severity: "warning", message: `x${FOOTER}` }), true);
  // A warning that merely mentions a linter is kept.
  assert.equal(isLinterRemark({ severity: "warning", message: "declaration uses `sorry` in linter.x" }), false);
});

test("solved means no error and no sorry, for a body that is not empty", () => {
  assert.equal(judge([], "exact hP").solved, true);
  assert.equal(judge([], "").solved, false);
  assert.equal(judge([], "  \n").solved, false);
});

test("sorry is never a solution, in either of Lean's spellings of the warning", () => {
  for (const message of ["declaration uses `sorry`", "declaration uses 'sorry'", "declaration uses sorry"]) {
    assert.equal(judge([{ severity: "warning", message, line: null }], "sorry").solved, false, message);
  }
});

test("unsolved goals is unfinished, not a wrong move; any other error is", () => {
  const unfinished = judge([{ severity: "error", message: "unsolved goals\n⊢ P", line: null }], "apply h");
  assert.deepEqual([unfinished.solved, unfinished.unfinished, unfinished.error], [false, true, null]);
  const wrong = judge([{ severity: "error", message: "Type mismatch", line: 0 }], "exact h");
  assert.equal(wrong.solved, false);
  assert.equal(wrong.unfinished, false);
  assert.equal(wrong.error?.line, 0);
});

test("a forbidden tactic is found as a whole word, outside comments", () => {
  const forbid = ["simp", "tauto", "exact?"];
  assert.deepEqual(forbiddenIn("intro h\n  simp", forbid), ["simp"]);
  assert.deepEqual(forbiddenIn("exact hP", forbid), []);
  assert.deepEqual(forbiddenIn("exact?", forbid), ["exact?"]);
  assert.deepEqual(forbiddenIn("intro h -- then tauto\nexact h", forbid), []);
  // Only notes are skipped; a block comment is refused by escapesIn first (lii-0lv.3.14).
  assert.deepEqual(forbiddenIn("intro h\n/- simp -/ exact h", forbid), ["simp"]);
  assert.deepEqual(forbiddenIn("first | tauto | rfl", forbid), ["tauto"]);
  // A string is not a comment: neither of these hides the tactic after it.
  assert.deepEqual(forbiddenIn('have := "--"; tauto', forbid), ["tauto"]);
  assert.deepEqual(forbiddenIn('have := "/-"\ntauto\n-- -/', forbid), ["tauto"]);
  assert.deepEqual(forbiddenIn("/- a /- nested -/ tauto -/ exact h", forbid), ["tauto"], "a block comment hides nothing (escapesIn refuses it)");
  assert.equal(judge([], "tauto", forbid).solved, false);
});

test("a forbidden name forbids its family: the name followed by _… or by primes, each reported as written", () => {
  // Tactics: forbidding simp, aesop or grind forbids their variants.
  assert.deepEqual(forbiddenIn("simp_all", ["simp"]), ["simp_all"]);
  assert.deepEqual(forbiddenIn("intro x hx\nsimp_intro", ["simp", "aesop"]), ["simp_intro"]);
  assert.deepEqual(forbiddenIn("aesop_graph", ["aesop"]), ["aesop_graph"]);
  assert.deepEqual(forbiddenIn("grind_order", ["grind"]), ["grind_order"]);
  assert.deepEqual(forbiddenIn("induction' n with n ih", ["induction"]), ["induction'"]);
  // Lemmas: the iff form, a longer statement, the primed form, and with a namespace or after a dot.
  assert.deepEqual(forbiddenIn("exact fun _ => (and_not_self_iff _).mp", ["and_not_self"]), ["and_not_self_iff"]);
  assert.deepEqual(forbiddenIn("exact inf_compl_eq_bot'.le", ["inf_compl_eq_bot"]), ["inf_compl_eq_bot'"]);
  assert.deepEqual(forbiddenIn("exact Set.inter_subset_left_iff.mpr h", ["inter_subset_left"]), ["inter_subset_left_iff"]);
  assert.deepEqual(forbiddenIn("exact h.symm_of", ["symm"]), ["symm_of"]);
  // The family is the name and what follows it, never a longer name that merely contains it.
  assert.deepEqual(forbiddenIn("exact add_comm a b", ["comm"]), []);
  assert.deepEqual(forbiddenIn("exact hsimp", ["simp"]), []);
  assert.deepEqual(forbiddenIn("exact simple_fact", ["simp"]), []);
  assert.deepEqual(forbiddenIn("exact comm_of h", ["comm_of_x"]), []);
  // A name ending in ? or ! is itself only, as before.
  assert.deepEqual(forbiddenIn("exact?", ["exact?"]), ["exact?"]);
  assert.deepEqual(forbiddenIn("exact h", ["exact?"]), []);
  assert.deepEqual(forbiddenIn("simp?", ["simp"]), ["simp?"]);
  assert.deepEqual(forbiddenIn("simp_all?", ["simp"]), ["simp_all?"]);
  // Digits after a name are its variants too: ring1, norm_num1.
  assert.deepEqual(forbiddenIn("ring1", ["ring"]), ["ring1"]);
  assert.deepEqual(forbiddenIn("norm_num1", ["norm_num"]), ["norm_num1"]);
  // A name in any script: a letter or digit beyond ASCII belongs to the name around it.
  assert.deepEqual(forbiddenIn("exact hαsimp", ["simp"]), []);
  assert.deepEqual(forbiddenIn("exact le_div_iff₀ h", ["le_div_iff"]), ["le_div_iff₀"]);
  assert.deepEqual(forbiddenIn("exact le_div_iff₀' h", ["le_div_iff₀"]), ["le_div_iff₀'"]);
  assert.deepEqual(forbiddenIn("rw [←and_not_self_iff]", ["and_not_self"]), ["and_not_self_iff"]);
  assert.deepEqual(forbiddenIn("exact ⟨and_not_self, h⟩", ["and_not_self"]), ["and_not_self"]);
  assert.deepEqual(forbiddenIn("exact λ_ => ⟨⟩\nexact λand_not_self", ["and_not_self"]), ["and_not_self"]);
  // _root_. names a thing from the top: it does not hide a dotted name.
  assert.deepEqual(forbiddenIn("exact _root_.Not.imp hnQ hPQ", ["Not.imp"]), ["Not.imp"]);
  // An entry starting with + lets through exactly that member of a forbidden family.
  assert.deepEqual(forbiddenIn("rw [abs_sub_le_iff]", ["abs_sub_le", "+abs_sub_le_iff"]), []);
  assert.deepEqual(forbiddenIn("exact abs_sub_le a b c", ["abs_sub_le", "+abs_sub_le_iff"]), ["abs_sub_le"]);
  assert.deepEqual(forbiddenIn("exact abs_sub_le_iff'", ["abs_sub_le", "+abs_sub_le_iff"]), ["abs_sub_le_iff'"]);
  assert.deepEqual(forbiddenIn("simp", ["+simp_all"]), []);
  // Each name once, as written, however often it is used.
  assert.deepEqual(forbiddenIn("simp_all\nsimp_all\nsimp", ["simp"]), ["simp_all", "simp"]);
  assert.equal(judge([], "simp_intro", ["simp"]).solved, false);
});

test("forbidding intro, left or right leaves the terms h.right and And.intro alone, but not the tactic after a bullet", () => {
  const list = ["intro", "left", "right"];
  for (const b of ["exact h.right", "exact ⟨h.right, h.left⟩", "exact And.right h", "exact And.intro hP hQ", "exact .intro hP hQ", "exact (h).right", "exact h |>.right", "exact h.1.right", "exact (h).1.right", "exact h₁.right", "exact h1.2.1.right", "exact ⟨h.2.right, h.1⟩", "exact h'.left", "exact ⟨hP, hQ⟩.left", "exact ‹P ∧ Q›.right", "exact fun hP => Or.intro_left Q hP", "exact _root_.And.intro hP hQ"]) assert.deepEqual(forbiddenIn(b, list), [], b);
  for (const b of ["intro h", ".intro h", ". intro h", "·intro h", "skip;.intro h", "(.intro h; exact h)", "exact by .intro h; exact h", "all_goals .intro h", "first|.intro h", "skip <;>.intro h", "skip <|>.intro h", "case _ =>.intro h", "exact h.right; intro h", "myexact .intro h", "h.exact .intro h", "skip--exact\n.intro h; exact h", "skip;--exact\n.intro h", "skip--a note, exact\n\n.intro h", "exact by--exact\n  .intro h; exact h", "iterate 0x1.intro h", "iterate 0b1.intro h", "iterate 0o1.intro h", "iterate 1.intro h", "iterate 1_0.intro h", "iterate 0x1.1.intro h"]) assert.deepEqual(forbiddenIn(b, list), ["intro"], b);
  for (const b of ["left", "skip;.left;exact h", "constructor\n.left", "iterate 0x1.left; exact h", "skip--exact\n.left"]) assert.deepEqual(forbiddenIn(b, list), ["left"], b);
  // Only these three: another forbidden name is still found after a dot.
  assert.deepEqual(forbiddenIn("exact h.symm", ["symm"]), ["symm"]);
});

test("forbidding aesop, omega, grind, simp, ring or push forbids the tactics that do its work under another name", () => {
  for (const t of ["lia", "cutsat", "fin_omega", "valid", "decreasing_tactic", "decreasing_trivial_pre_omega", "get_elem_tactic_extensible"]) {
    assert.deepEqual(forbiddenIn(`intro h\n  ${t}`, ["omega"]), [t]);
    assert.deepEqual(forbiddenIn(t, ["tauto"]), [], `${t} is left alone where omega is`);
  }
  for (const t of ["membership", "closedness", "compactness?", "sym", "grobner", "vcgen"]) {
    assert.deepEqual(forbiddenIn(t, ["grind"]), [t]);
    assert.deepEqual(forbiddenIn(t, ["omega"]), []);
  }
  for (const t of ["bound", "cat_disch", "continuity", "continuity?", "measurability!", "cfc_tac", "cfc_zero_tac", "cfc_cont_tac", "finiteness", "arith_mult", "restrict_tac"]) {
    assert.deepEqual(forbiddenIn(t, ["aesop"]), [t]);
    assert.deepEqual(forbiddenIn(t, ["simp"]), []);
  }
  assert.deepEqual(forbiddenIn("continuity", ["aesop", "+continuity"]), [], "the exercise that teaches it lets it through");
  assert.deepEqual(forbiddenIn("exact hbound", ["aesop"]), []);
  assert.deepEqual(forbiddenIn("exact bounded_pos", ["aesop"]), []);
  for (const t of ["decreasing_with done", "decreasing_tactic", "decreasing_trivial", "get_elem_tactic"]) assert.deepEqual(forbiddenIn(t, ["simp"]), [t.split(" ")[0]]);
  for (const t of ["module", "match_scalars", "group", "algebra", "field", "noncomm_ring", "linear_combination'", "abel1", "grobner"]) {
    assert.deepEqual(forbiddenIn(t, ["ring"]), [t]);
    assert.deepEqual(forbiddenIn(t, ["ring1"]), [], `${t} is left alone where ring itself is allowed`);
  }
  assert.deepEqual(forbiddenIn("field_simp", ["ring"]), ["field_simp"], "field's family");
  assert.deepEqual(forbiddenIn("field_simp", ["ring", "+field_simp"]), []);
  for (const word of ["push", "push_neg"]) {
    for (const t of ["push Not", "push_neg at h", "pull Not", "by_contra! h", "by_cases! h : P", "contrapose! h", "wlog! h : P"]) assert.deepEqual(forbiddenIn(t, [word]), [t.split(" ")[0]]);
    for (const t of ["by_contra h", "by_cases h : P", "contrapose h", "wlog h : P"]) assert.deepEqual(forbiddenIn(t, [word]), [], `${t} is the plain one`);
  }
  assert.deepEqual(forbiddenIn("push_cast", ["push"]), ["push_cast"], "push's family");
  assert.deepEqual(forbiddenIn("push_cast", ["push", "+push_cast"]), []);
  assert.deepEqual(forbiddenIn("lia", ["omega", "lia"]), ["lia"], "a list that names it as well says it once");
  assert.deepEqual(forbiddenIn("lia\ncutsat", ["omega", "+lia"]), ["cutsat"], "+ lets one through");
  assert.deepEqual(forbiddenIn("omega", ["lia"]), [], "it does not run the other way");
  assert.deepEqual(forbiddenIn("exact hlia", ["omega"]), []);
  assert.equal(judge([], "lia", ["omega"]).solved, false);
});

test("omega and lia are refused where Lean ran them unasked, by the theorems their proofs leave behind", () => {
  const omega = ["Eq.trans", "Lean.Omega.tidy_sat"];
  const lia = ["Lean.Grind.Nat.lt_eq", "Nat.ToInt.of_le"];
  const said = (t: string) => [`${t} (which Lean ran for you)`];
  assert.deepEqual(ranUnnamed(omega, ["omega"]), said("omega"));
  assert.deepEqual(ranUnnamed(lia, ["omega", "grind"]), said("lia"));
  assert.deepEqual(ranUnnamed(["Nat.ToInt.of_eq"], ["omega", "grind"]), said("lia"));
  assert.deepEqual(ranUnnamed(lia, ["omega"]), [], "grind leaves the same marks, and is allowed here");
  assert.deepEqual(ranUnnamed([...omega, ...lia], ["simp", "grind"]), [], "omega is allowed here");
  assert.deepEqual(ranUnnamed([...omega, ...lia], ["omega", "grind", "+lia"]), [], "a list that lets one of them through");
  assert.deepEqual(ranUnnamed(["Nat.le_of_not_lt", "Eq.trans"], ["omega", "grind"]), []);
  const verdict = judgeWith([], "exact k", ["omega"], [], "ok", "exact k", omega);
  assert.deepEqual([verdict.solved, verdict.forbidden], [false, said("omega")]);
  assert.equal(leanRanIt(verdict.forbidden, "omega", "lia"), true);
  assert.equal(leanRanIt(verdict.forbidden, "aesop"), false);
  assert.equal(leanRanIt(["omega", "simp"], "omega", "lia"), false, "one the learner wrote needs no advice");
  assert.deepEqual(judgeWith([], "omega", ["omega"], [], "ok", "omega", omega).forbidden, ["omega"], "said once where the text names it");
  assert.equal(judgeWith([], "x\nexact k", ["omega"], [], "ok", "exact k", omega).solved, true, "a fill answers for its own text only");
});

test("aesop is refused where Lean ran it unasked, by its own report, which must arrive", () => {
  const note = (line: number, message: string): Diagnostic => ({ severity: "info", message, start: { line, character: 8 }, end: { line, character: 20 } });
  for (const given of ["", "def a := 1\ndef b := 2"]) {
    const line = assemble("True", "trivial", given).split("\n").findIndex((l) => l.includes(`theorem ${THEOREM} `));
    assert.equal(ranOf([note(line, "lii-ran: aesop")], given), "aesop");
    assert.equal(ranOf([note(line, "lii-ran: none")], given), "none");
    assert.equal(ranOf([], given), null, "no report");
    assert.equal(ranOf([note(line + 2, "lii-ran: none")], given), null, "one from the body does not count");
    assert.deepEqual(toBody([note(line, "lii-ran: none")], "trivial", given), [], "the learner is not shown it");
  }
  const said = ["aesop (which Lean ran for you)"];
  assert.deepEqual(ranUnnamed([], ["aesop"], "aesop"), said);
  assert.deepEqual(ranUnnamed([], ["aesop"], "none"), []);
  assert.deepEqual(ranUnnamed([], ["simp"], "aesop"), [], "aesop is allowed here");
  assert.deepEqual(ranUnnamed([], ["aesop", "+continuity"], "aesop"), [], "a list that lets through a tactic that runs it");
  for (const word of ["disch", "says", "discharger"]) {
    assert.deepEqual(ranUnnamed([], ["aesop", `+${word}`], "aesop"), said, `+${word} lets the word through, not aesop (lii-czz)`);
    assert.deepEqual(forbiddenIn(`x ${word} y`, ["aesop", `+${word}`]), [], word);
    assert.deepEqual(forbiddenIn(`x ${word} y`, ["aesop"]), [word]);
  }
  const verdict = judgeWith([], "exact k", ["aesop"], [], "ok", "exact k", [], [], "aesop");
  assert.deepEqual([verdict.solved, verdict.forbidden], [false, said]);
  assert.equal(leanRanIt(verdict.forbidden, "aesop"), true);
  assert.equal(judgeWith([], "x\nexact k", ["aesop"], [], "ok", "exact k", [], [], "aesop").solved, true, "a fill answers for its own text only");
  const silent = judgeWith([], "exact k", [], [], "ok", "exact k", [], [], null);
  assert.equal(silent.solved, false);
  assert.match(silent.refusal!, /which tactics it ran/);
});

test("try? is switched off wherever anything is: it would run the forbidden things itself", () => {
  assert.deepEqual(forbiddenIn("try?", ["simp"]), ["try?"]);
  assert.deepEqual(forbiddenIn("intro h\n  try?", ["two_mul_le_add_sq"]), ["try?"]);
  assert.deepEqual(forbiddenIn("try?", ["simp", "try?"]), ["try?"]);
  // `try` is a different word, and an exercise that forbids nothing forbids nothing.
  assert.deepEqual(forbiddenIn("try simp at h\nexact h", ["tauto"]), []);
  assert.deepEqual(forbiddenIn("try?", []), []);
  assert.equal(judge([], "try?", ["tauto"]).solved, false);
  // `∎` is `try?` to Lean, and a symbol needs no space around it.
  for (const body of ["∎", "exact by∎", "skip;∎"]) assert.deepEqual(forbiddenIn(body, ["simp"]), ["∎"], body);
  assert.deepEqual(forbiddenIn("∎", ["*jective*"]), ["∎"]);
  // `hint` tries every tactic registered with it.
  assert.deepEqual(forbiddenIn("hint", ["tauto"]), ["hint"]);
  assert.deepEqual(forbiddenIn("hint", []), []);
  assert.deepEqual(forbiddenIn("∎", []), []);
  assert.deepEqual(forbiddenIn("exact h.symm", ["grind"]), [], "`sym` is not `symm`");
});

test("comments and strings are told apart the way Lean tells them", () => {
  assert.equal(lex('a -- b "c"\nd').code, "a         \nd");
  assert.equal(lex('a "-- b" c').code, 'a "-- b" c');
  assert.equal(lex('a "-- b" c').bare, "a        c");
  assert.equal(lex('a "x\\"y)" (').bare, "a         (");
  assert.equal(lex('r#"a")"# )').bare, "         )");
  assert.equal(lex("f ')' x").bare, "f     x");
  // h' is a name, not the start of a character.
  assert.equal(lex("h' ) 'x'").bare, "h' )    ");
  assert.equal(lex("/- a /- b -/ ) -/ )").bare, "                  )");
});

test("a body that would step outside a proof is refused, with the line it is on", () => {
  const names = (body: string) => escapesIn(body).map((e) => `${e.line}:${e.name}`);
  assert.deepEqual(names("apply hPQ\nexact hP"), []);
  assert.deepEqual(names("constructor\n· exact (f (g x))\n· exact ⟨a, b⟩"), []);
  assert.deepEqual(names("intro h\nrun_tac Lean.addDecl x"), ["1:run_tac", "1:Lean"]);
  assert.deepEqual(names("exact by_elab foo"), ["0:by_elab"]);
  assert.deepEqual(names("set_option debug.skipKernelTC true in\nexact h"), ["0:set_option"]);
  assert.deepEqual(names("exact hP\n#exit"), ["1:#exit"]);
  assert.deepEqual(names("native_decide"), ["0:native_decide"]);
  assert.deepEqual(names("decide +native"), ["0:native"]);
  assert.deepEqual(names("exact lii_exercise P Q hP hPQ"), ["0:lii_exercise"]);
  assert.deepEqual(names("open Lean in exact h"), ["0:Lean"]);
  // Closing the bracket the body sits in would let commands follow.
  assert.deepEqual(names("exact hPQ hP\n)\nexample : True := (trivial"), ["1:)"]);
  // A `)` in a string is counted too, as it is everywhere since lii-0lv.3.14: where a string starts is a guess.
  assert.deepEqual(names('exact f ")" ( x )'), ['0:"', "0:)"]);
  // Even balanced in a string: its `(` is not counted (a `(` in a literal must not pay for a hidden `)`), its `)` is.
  assert.deepEqual(names('exact f "(x)" ( x )'), ['0:"']);
  assert.deepEqual(names("exact f ')' )"), ["0:)"]);
  // In a comment or a string it is refused too: nothing is hidden by where this reading puts a comment (lii-0lv.3.14).
  assert.deepEqual(names("exact hP -- run_tac"), ["0:run_tac"]);
  assert.deepEqual(names('exact s!"{run_tac x}"'), ["0:run_tac", '0:"', "0:{"]);
  // A `{` in a string may open code Lean reads (an interpolated string), so it is refused.
  assert.deepEqual(names('have _h := s!"{ "--" }"; run_tac pure ()\nexact hP'), ["0:run_tac", '0:"', "0:)", "0:{"]);
  assert.ok(names('have _h := s!"{ "--" }"; skip').includes("0:{"));
  assert.ok(names('exact hP\nhave _ := "a {"').includes("1:{"));
  assert.deepEqual(names('have _ := "a \\{ b"\nexact hP'), ['0:"'], "an escaped brace is a character, but a string is refused (lii-0lv.3.14)");
  assert.deepEqual(names("exact { c with x := 1 }"), [], "braces outside strings are ordinary Lean");
  assert.deepEqual(names("exact f '{' '}'"), [], "a brace as a character literal");
  // Native evaluation written as an option, on one line or across two, after a dot or not.
  // (`config` and a bare `native` are refused besides, lii-nc7: the option spelling is still named.)
  assert.ok(names("exact (by decide (config := { native := true }) : True)").includes("0:native :="));
  assert.ok(names("decide (config := {native:=true})").includes("0:native :="));
  assert.ok(names("decide (config := { native\n  := true })").includes("0:native :="));
  assert.ok(names("exact (Foo.native := 1)").includes("0:native :="));
  // A word counts at the end of any name (what precedes it may be a token, lii-0lv.3.14), so this is refused too.
  assert.ok(names("exact { c with alternative := true }").includes("0:native :="));
  // An array literal is not a command; a name that only contains one of the words is fine.
  assert.deepEqual(names("exact #[1, 2].size_pos"), []);
  // Except the words that run code, which count inside any name (Qq's `run_tacq`, lii-nc7).
  assert.deepEqual(names("exact my_run_tac_lemma h"), ["0:run_tac"]);
  assert.deepEqual(names("exact LeanLike.foo"), []);
  assert.equal(judge([], "run_tac foo").solved, false);
  assert.match(judge([], "run_tac foo").refusal ?? "", /run_tac/);
});

test("the axiom report is read only from its own line, and only as a note", () => {
  const body = "apply hPQ\nexact hP"; // source lines 4 and 5, bracket 6, blank 7, report 8
  const note = (line: number, message: string) => at(line, message, "info");
  assert.deepEqual(axiomsOf([note(8, "'lii_exercise' does not depend on any axioms")], body), []);
  assert.deepEqual(axiomsOf([note(8, "'lii_exercise' depends on axioms: [propext, Classical.choice, Quot.sound]")], body), ["propext", "Classical.choice", "Quot.sound"]);
  assert.deepEqual(axiomsOf([note(8, "'lii_exercise' depends on axioms: [propext,\n Classical.choice]")], body), ["propext", "Classical.choice"]);
  assert.equal(axiomsOf([], body), null);
  // The same words from a line of the body, or as a warning, or about another name, are not the report.
  assert.equal(axiomsOf([note(5, "'lii_exercise' does not depend on any axioms")], body), null);
  assert.equal(axiomsOf([at(8, "'lii_exercise' does not depend on any axioms", "warning")], body), null);
  assert.equal(axiomsOf([note(8, "'other' does not depend on any axioms")], body), null);
  // The report is not shown to the learner as a diagnostic.
  assert.deepEqual(toBody([note(8, "'lii_exercise' does not depend on any axioms")], body), []);
});

test("solved needs the axiom report, and only the axioms of ordinary mathematics in it", () => {
  assert.equal(judge([], "exact hP", [], []).solved, true);
  assert.equal(judge([], "exact hP", [], ["propext", "Classical.choice", "Quot.sound"]).solved, true);
  const missing = judge([], "exact hP", [], null);
  assert.equal(missing.solved, false);
  assert.match(missing.refusal ?? "", /stopped before/);
  for (const axiom of ["cheatAx", "sorryAx", "Lean.ofReduceBool", "lii_exercise._native.native_decide.ax_1_1"]) {
    const v = judge([], "exact hP", [], ["propext", axiom]);
    assert.equal(v.solved, false, axiom);
    assert.ok(v.refusal?.includes(axiom), axiom);
  }
  // An unfinished or wrong proof rests on sorryAx too; that is said as what it is, not as an axiom.
  const unfinished = judge([{ severity: "error", message: "unsolved goals\n⊢ P", line: null }], "apply h", [], ["sorryAx"]);
  assert.deepEqual([unfinished.solved, unfinished.unfinished, unfinished.refusal], [false, true, null]);
});

test("each way to run a program is refused by name", () => {
  for (const word of ["run_tac", "run_cmd", "run_elab", "run_meta", "by_elab", "set_option", "native_decide", "unsafe"]) {
    assert.deepEqual(escapesIn(`exact hP\n${word} foo`).map((e) => `${e.line}:${e.name}`), [`1:${word}`], word);
  }
  assert.deepEqual(escapesIn("exact «run» h").map((e) => e.name), ["«»"]);
});

test("characters outside Unicode's basic plane keep every line and column where it is", () => {
  const body = "exact 𝓝 -- a note\nexact h";
  const { code, bare } = lex(body);
  assert.equal(code, "exact 𝓝" + " ".repeat(10) + "\nexact h");
  assert.equal(code.length, body.length);
  assert.equal(bare.split("\n").length, 2);
  assert.deepEqual(escapesIn("exact 𝔽 \"x\" -- run_tac\nrun_cmd x").map((e) => `${e.line}:${e.name}`), ["0:run_tac", '0:"', "1:run_cmd"]);
});

test("a forbidden tactic cannot hide inside an interpolated string either", () => {
  assert.deepEqual(forbiddenIn("tauto", ["tauto"]), ["tauto"]);
  assert.deepEqual(forbiddenIn("exact hP -- tauto", ["tauto"]), [], "a real comment hides nothing to forbid");
  // The body that would hide it is refused before the forbid list is read.
  assert.ok(escapesIn('have _ := s!"{ "--" }"; tauto').some((e) => e.name === "{"));
});

test("a quote after a name, and an r after a name, do not start a literal", () => {
  // h' is a name: the bracket after it is real, not the inside of a character ')'.
  assert.equal(lex("h')' y").bare, "h')' y");
  assert.deepEqual(escapesIn("exact h')' y").map((e) => e.name), [")"]);
  // bar"…" is the name bar and an ordinary string, where \" does not end it.
  assert.equal(lex('bar"\\" )').bare, "bar" + " ".repeat(5));
  assert.equal(lex('r"\\" )').bare, " ".repeat(5) + ")");
});

test("a body of comments only is an empty proof: sent with the placeholder, never solved", () => {
  assert.equal(isBlank("-- thinking\n/- a plan -/"), true);
  assert.equal(isBlank("exact hP -- done"), false);
  assert.match(assemble("(P : Prop) : P", "-- thinking"), /\n {4}skip -- thinking\n {2}\)\n/);
  assert.deepEqual(endOfBody("-- thinking"), { line: 0, character: 4 });
  assert.equal(judge([], "-- thinking").solved, false);
});

test("an error past the end of the body is put on a line of the body", () => {
  const body = "apply hPQ\nexact (hP"; // source lines 4 and 5; Lean stumbles at the axiom line, 8
  assert.deepEqual(toBody([at(8, "unexpected token '#print'; expected ')'")], body), [{ severity: "error", message: "unexpected token '#print'; expected ')'", line: 1 }]);
});

test("something left open is blamed on the line that opened it, with the messages Lean really gives", () => {
  // Each message and source line below is what Lean 4.36 reported for that body.
  const blamed = (body: string, sourceLine: number, message: string) => toBody([at(sourceLine, message)], body)[0].line;
  const PRINT = "unexpected token '#print'; expected ')'";
  // A round bracket: Lean notices at the axiom line, past the body.
  assert.equal(blamed("apply (hPQ\nexact hP", 9, PRINT), 0);
  assert.equal(blamed("exact (hPQ hP\n-- a note", 9, PRINT), 0);
  // The last one still open, not the first; one that was closed is not blamed.
  assert.equal(blamed("exact (f x)\nintro h\nexact g (h", 10, PRINT), 2);
  assert.equal(blamed("apply (f\nexact (g\n  x)", 10, PRINT), 0);
  // A bracket inside a string or a comment is not a bracket.
  assert.equal(blamed('have s := "("\nexact (h', 9, PRINT), 1);
  assert.equal(blamed("intro h -- (\nexact (h", 9, PRINT), 1);
  // The other kinds: Lean notices on the body's last line, at the bracket the body sits in.
  assert.equal(blamed("have h : P ∧ P := ⟨hP, hP\napply hPQ\nexact hP", 6, "unexpected token ')'; expected '⟩'"), 0);
  assert.equal(blamed("simp only [hP\napply hPQ\nexact hP", 6, "unexpected token ')'; expected ']'"), 0);
  assert.equal(blamed("have h : P := by {\n  exact hP\napply hPQ\nexact h", 5, "unexpected identifier; expected '}'"), 0);
  // A bracket closed by the wrong kind of bracket was never closed.
  assert.equal(blamed("apply hPQ\nexact (f ⟨hP, hP)", 5, "unexpected token ')'; expected '⟩'"), 1);
  // Nothing open: the error stays where Lean put it, or on the last line with code.
  assert.equal(blamed("apply hPQ\nexact hP +", 5, "unexpected token ')'; expected term"), 1);
  assert.equal(blamed("intro h\nexact h\n-- note", 9, "unexpected token '#print'; expected term"), 1);
  // A comment never closed is blamed on the line where it starts.
  assert.equal(blamed("apply hPQ\n/- never closed\nexact hP", 11, "unterminated comment"), 1);
  // An ordinary error is left on its own line.
  assert.equal(blamed("apply (hPQ)\nexact hPQ", 5, "Type mismatch"), 1);
});

test("a forbidden name without a dot is found after one; a tactic's relatives are separate words", () => {
  assert.deepEqual(forbiddenIn("exact n.zero_add", ["zero_add"]), ["zero_add"]);
  assert.deepEqual(forbiddenIn("exact Nat.zero_add n", ["zero_add"]), ["zero_add"]);
  assert.deepEqual(forbiddenIn("exact hab.trans hbc", ["trans"]), ["trans"]);
  assert.deepEqual(forbiddenIn("exact Nat.dvd_trans hab hbc", ["trans"]), []);
  // A dotted name is one particular name.
  assert.deepEqual(forbiddenIn("exact n.zero_add", ["Nat.zero_add"]), []);
  assert.deepEqual(forbiddenIn("simpa", ["simp"]), []);
  assert.deepEqual(forbiddenIn("simpa", ["simp", "simpa"]), ["simpa"]);
  assert.deepEqual(forbiddenIn("rw?", ["rw?"]), ["rw?"]);
  assert.deepEqual(forbiddenIn("rw [h]", ["rw?"]), []);
});

test("an exercise's own definitions sit between the import and the theorem, and every line number moves with them", () => {
  const given = "def twice (n : ℕ) : ℕ := n + n\n\ndef thrice (n : ℕ) : ℕ := n + n + n\n";
  const source = assemble(": twice 2 = 4", "rfl", given).split("\n");
  assert.deepEqual(source.slice(0, 8), ["import Mathlib import LeanIntoIt.Replay import LeanIntoIt.Uses import LeanIntoIt.Ran import LeanIntoIt.Commands", "", "def twice (n : ℕ) : ℕ := n + n", "", "def thrice (n : ℕ) : ℕ := n + n + n", "", "set_option pp.beta true in theorem lii_exercise : twice 2 = 4 := by", "  ("]);
  // Three lines of definitions and a blank: the body starts four lines further down.
  assert.deepEqual(toSource({ line: 0, character: 0 }, given), { line: 8, character: 4 });
  assert.equal(source[8], "    rfl");
  assert.equal(source[11], "#print axioms lii_exercise");
  const at = (line: number): Diagnostic => ({ severity: "info", message: "'lii_exercise' does not depend on any axioms", start: { line, character: 0 }, end: { line, character: 1 } });
  assert.deepEqual(axiomsOf([at(11)], "rfl", given), []);
  // The report on the line it would be on without the definitions does not count.
  assert.equal(axiomsOf([at(7)], "rfl", given), null);
  const err: Diagnostic = { severity: "error", message: "boom", start: { line: 8, character: 4 }, end: { line: 8, character: 7 } };
  assert.equal(toBody([err], "rfl", given)[0].line, 0);
  // An error inside the definitions is not on any line of the learner's.
  assert.equal(toBody([{ ...err, start: { line: 2, character: 0 } }], "rfl", given)[0].line, null);
  // No definitions: the source is what it always was.
  assert.equal(assemble(": 1 = 1", "rfl", ""), assemble(": 1 = 1", "rfl"));
});

test("a ring that left its goal open is an error in a proof Lean has not accepted, and a note everywhere else", () => {
  const ring = at(4, "Try this:\n  [apply] ring_nf\n  \n  The `ring` tactic failed to close the goal. Use `ring_nf` to obtain a normal form.", "info");
  const unsolved = at(2, "unsolved goals\na b : ℝ\n⊢ a * b * 2 + a ^ 2 + b ^ 2 = a ^ 2 + b ^ 2");
  const left = "case left\n⊢ A";
  const right = "case right\n⊢ B";
  const after = (diagnostics: Diagnostic[], goals: (string[] | null)[]) => toBody(ringFailures(diagnostics, ringNotes(diagnostics), goals), "ring");

  // The goal it ran on is still there afterwards, rewritten: the move failed.
  const open = after([ring, unsolved], [["⊢ A"], ["⊢ A'"]]);
  assert.deepEqual({ ...open[0], range: undefined }, { severity: "error", message: "The `ring` tactic failed to close the goal.", line: 0, range: undefined });
  assert.equal(judgeWith(open, "ring", [], [], "ok").error?.message, "The `ring` tactic failed to close the goal.");
  assert.equal(after([ring, unsolved], [[left, right], [left, right]])[0].severity, "error");

  // One goal fewer afterwards: its standard form closed the goal, and the error is about something else.
  assert.equal(after([ring, unsolved], [[left, right], [right]])[0].severity, "info");
  assert.equal(after([ring, unsolved], [["⊢ A"], []])[0].severity, "info");
  assert.equal(judgeWith(after([ring, unsolved], [["⊢ A"], []]), "ring", [], [], "ok").error, null);
  // Lean could not say what the goals were: nothing is called wrong on a guess.
  assert.equal(after([ring, unsolved], [null, null])[0].severity, "info");
  assert.equal(after([ring, unsolved], [])[0].severity, "info");

  // No error anywhere: Lean accepts the proof, a later line having finished from the standard form, and so do we.
  assert.deepEqual(ringNotes([ring]), []);
  assert.equal(after([ring], [["⊢ A"], ["⊢ A'"]])[0].severity, "info");
  // An error of Lean's own is never a ring note, whatever it quotes.
  assert.deepEqual(ringNotes([at(4, "The `ring` tactic failed to close the goal.")]), []);
});

test("a fill is one line that stays in its gap", () => {
  const proof = "intro h\n  rw [<gap>] at h\nlinarith";
  assert.equal(GAP, "<gap>");
  assert.equal(gapLine(proof), 1);
  assert.equal(gapLine("exact h"), -1);
  assert.equal(fillBody(proof, "  abs_lt \r"), "intro h\n  rw [abs_lt] at h\nlinarith");
  // A fill is put in as written: `$&` and the like mean nothing.
  assert.equal(fillBody("exact <gap>", "$& $1 $$"), "exact $& $1 $$");
  assert.deepEqual(gapPosition(proof), { line: 1, character: 6 });
  assert.deepEqual(gapPosition("calc a ≤ b := by <gap>\n  _ = c := h"), { line: 0, character: 17 });
  assert.equal(gapPosition("exact h"), null);

  for (const fine of ["abs_lt", "abs_add_le (a - b) (b - c)", "⟨h1, h2⟩", "simp [foo]; exact h", 'exact "a) -- b".length', "h.1 ▸ rfl"]) assert.equal(fillProblem(fine), null, fine);
  assert.match(fillProblem("abs_lt\nsorry") ?? "", /one line/);
  assert.match(fillProblem("abs_lt] at h -- ") ?? "", /comment/);
  assert.match(fillProblem("abs_lt /- ") ?? "", /comment/);
  assert.match(fillProblem("abs_lt] at h; simp [") ?? "", /“]” closes a bracket that the gap did not open/);
  assert.match(fillProblem("foo)") ?? "", /closes a bracket/);
  assert.match(fillProblem("(foo]") ?? "", /closes a bracket/);
  assert.match(fillProblem("foo (bar") ?? "", /“\(” opens a bracket that is not closed/);
  for (const open of ['"', 'exact "abc', 'r#"x', 's!"{x} and']) assert.match(fillProblem(open) ?? "", /string is opened/, open);
  assert.equal(fillProblem('s!"{x}" ++ r#"a"b"#'), null);
});

test("in a fill-the-gap exercise the forbid list is about the fill, not the proof around it", () => {
  const body = "rw [abs_lt] at h\nlinarith";
  const axioms = ["propext"];
  assert.equal(judgeWith([], body, ["linarith"], axioms, "ok").solved, false, "a whole proof may not use it");
  assert.deepEqual(judgeWith([], body, ["linarith"], axioms, "ok", "abs_lt").forbidden, []);
  assert.equal(judgeWith([], body, ["linarith"], axioms, "ok", "abs_lt").solved, true);
  assert.deepEqual(judgeWith([], body, ["abs_lt"], axioms, "ok", "abs_lt").forbidden, ["abs_lt"]);
  // Everything else is still judged on the whole body.
  assert.match(judgeWith([], "rw [abs_lt] at h\nrun_tac foo", [], axioms, "ok", "abs_lt").refusal ?? "", /run_tac/);
  assert.equal(judgeWith([], body, [], null, "ok", "abs_lt").solved, false);
});

test("solved needs the kernel replay's ok on its own line; a refusal or no report is not solved", () => {
  const body = "exact hP";
  const source = assemble("(P : Prop) (hP : P) : P", body).split("\n");
  const line = source.indexOf("#lii_replay");
  assert.equal(source[line - 1], "#print axioms lii_exercise");
  const ok = at(line, "lii-replay: ok, 1 constants", "info");
  assert.equal(replayOf([ok], body), "ok");
  assert.equal(replayOf([], body), null, "no report");
  assert.equal(replayOf([{ ...ok, start: { line: 4, character: 4 }, end: { line: 4, character: 9 } }], body), null, "an ok from the body's lines does not count");
  assert.match(replayOf([ok, at(line, "lii-replay: the kernel refused this: …")], body) ?? "", /refused/, "a refusal beats an ok");
  assert.equal(judge([], body, [], [], "ok").solved, true);
  const missing = judge([], body, [], [], null);
  assert.equal(missing.solved, false);
  assert.match(missing.refusal ?? "", /a second time/);
  const refused = judge([], body, [], [], "lii-replay: the kernel refused this");
  assert.equal(refused.solved, false);
  assert.match(refused.refusal ?? "", /refused part of it/);
  // The replay's own messages never reach the learner's lines.
  assert.deepEqual(toBody([ok, at(line, "lii-replay: the kernel refused this")], body), []);
  // Any other message on that line is Lean's about the proof, and stays.
  assert.equal(toBody([at(line, "unterminated comment")], body).length, 1);
});

test("the uses report: read on its own line only, and required when the proof is all the learner's", () => {
  const body = "exact hP";
  const source = assemble("(P : Prop) (hP : P) : P", body).split("\n");
  const line = source.indexOf("#lii_uses lii_exercise");
  assert.equal(source[line - 1], "#lii_replay");
  const report = at(line, "lii-uses: Set.ext, superset_antisymm", "info");
  assert.deepEqual(usesOf([report], body), ["Set.ext", "superset_antisymm"]);
  assert.deepEqual(usesOf([at(line, "lii-uses: none", "info")], body), []);
  assert.equal(usesOf([], body), null, "no report");
  assert.equal(usesOf([{ ...report, start: { line: 4, character: 4 }, end: { line: 4, character: 9 } }], body), null, "a report from the body's lines does not count");
  assert.deepEqual(toBody([report], body), [], "the report never reaches the learner's lines");
  const missing = judgeWith([], body, [], [], "ok", body, null);
  assert.equal(missing.solved, false);
  assert.match(missing.refusal ?? "", /which theorems/);
  // Where the app wrote part of the proof, the report is not the learner's to answer for.
  assert.equal(judgeWith([], "exact hP", [], [], "ok", "hP", null).solved, true);
});

test("theorems a proof really uses are judged: by the forbid list, and against an exercise's theorems", () => {
  // The forbid list catches a lemma reached without its name in the text.
  assert.deepEqual(refusedUses(["Set.inter_comm", "Set.ext"], ["inter_comm"]), ["Set.inter_comm"]);
  assert.deepEqual(refusedUses(["Set.inter_left_comm", "Set.inter_comm'"], ["inter_comm"]), [], "by the name itself, not its family");
  assert.deepEqual(refusedUses(["OrderIso.surjective", "StrictMono.injective", "Int.sub_eq_zero_of_eq"], ["*jective*"]), ["OrderIso.surjective", "StrictMono.injective"], "a pattern refuses every used theorem whose full name it matches");
  assert.deepEqual(refusedUses(["Lean.Omega.injective_x", "Eq.trans"], ["*jective*", "*trans*"]), [], "but never a tactic's workings nor the logic the moves produce");
  assert.deepEqual(refusedUses(["Nat.succ.injEq"], ["*jective"]), [], "the pattern is the whole name: no * at the end, nothing may follow");
  assert.deepEqual(forbiddenIn("exact (OrderIso.addRight 1).surjective", ["*jective*"]), [], "a pattern is not held to the text");
  assert.deepEqual(forbiddenIn("try?", ["*jective*"]), ["try?"], "a list of patterns alone still forbids try?");
  assert.deepEqual(
    refusedUses(["Nat.lt_irrefl", "Lean.Omega.tidy_sat", "le_of_le_of_eq", "Function.Embedding.inj'", "Set.injOn_univ", "Equiv.right_inv"], [], ["Nat.*", "Lean.Omega.*", "le_of_le_of_eq"]),
    ["Function.Embedding.inj'", "Set.injOn_univ", "Equiv.right_inv"],
    "a theorems pattern allows a namespace: the arithmetic of ℕ and omega's workings, and nothing that carries injectivity in a structure",
  );
  assert.deepEqual(refusedUses(["Function.Injective.eq_1", "Function.Surjective.eq_def"], ["*jective*"], ["Nat.*"]), [], "a definition's own equation, as unfold and rw use, is never refused");
  assert.deepEqual(refusedUses(["decide_eq_true"], ["decide"]), [], "a forbidden tactic does not refuse a theorem named after it");
  // A tactic's own workings and the names Lean makes up are not the learner's choice.
  assert.deepEqual(refusedUses(["Mathlib.Tactic.Ring.Common.mul_add", "Std.le_refl._simp_1"], ["mul_add", "le_refl"]), []);
  // The logic notation turns into is not refused by name: forbidding `And.right` means writing it.
  assert.deepEqual(refusedUses(["And.right"], ["And.right"]), []);
  assert.deepEqual(judgeWith([], "exact h.2", ["And.right"], [], "ok", undefined, ["And.right"]).forbidden, []);
  assert.deepEqual(judgeWith([], "exact And.right h", ["And.right"], [], "ok", undefined, ["And.right"]).forbidden, ["And.right"]);
  // With theorems listed, anything outside them and the logic every proof uses is refused.
  const allowed = ["Set.ext"];
  assert.deepEqual(refusedUses(["Set.ext", "And.left", "Iff.rfl", "superset_antisymm", "Mathlib.Tactic.Ring.of_eq"], [], allowed), ["superset_antisymm", "Mathlib.Tactic.Ring.of_eq"]);
  assert.ok(ALWAYS_ALLOWED.includes("Iff.mp"));
  const v = judgeWith([], "ext x\nrw [superset_antisymm hBA hAB]", [], [], "ok", undefined, ["Set.ext", "superset_antisymm", "congrArg", "Iff.rfl"], allowed);
  assert.equal(v.solved, false);
  assert.deepEqual(v.forbidden, ["superset_antisymm"]);
  assert.equal(judgeWith([], "ext x\nexact Iff.rfl", [], [], "ok", undefined, ["Set.ext", "Iff.rfl"], allowed).solved, true);
  // A name the text already shows is reported once, as written.
  assert.deepEqual(judgeWith([], "exact Set.inter_comm A B", ["inter_comm"], [], "ok", undefined, ["Set.inter_comm"]).forbidden, ["inter_comm"]);
  // In a fill or a counterexample the app wrote part of the proof: its theorems are not judged.
  assert.deepEqual(judgeWith([], "rw [abs_lt] at h\nlinarith", ["abs_lt"], [], "ok", "linarith", ["abs_lt"]).forbidden, []);
});

test("Lean's reading of a file is made at the theorem's own line, after the given, and must start at a command we wrote", () => {
  // A line of the given that looks like the theorem's does not move it (the third review of lii-ayu).
  const given = "set_option pp.beta true in def two : Nat := 2\n\nnotation \"⟪\" x \"⟫\" => x + two";
  const source = assemble("(n : ℕ) : n = n", "rfl", given);
  const asked = commandsSource(source).split("\n");
  const at = asked.findIndex((l) => l.startsWith("#lii_commands "));
  assert.equal(at, source.split("\n").findIndex((l) => l.startsWith(`${DISPLAY}theorem ${THEOREM} `)));
  assert.deepEqual(asked.slice(0, at), source.split("\n").slice(0, at));
  const info = (message: string) => [{ severity: "info" as const, message, start: { line: at, character: 0 }, end: { line: at, character: 1 } }];
  // A report whose first command is not at the start of the text read is no reading of it.
  assert.equal(commandsOf(info("lii-commands:\n2:4:Lean.Parser.Command.elab:ok"), source), null);
  assert.deepEqual(commandsOf(info("lii-commands:\n1:0:Lean.Parser.Command.in:ok\n3:4:Lean.Parser.Command.elab:ok"), source)?.map((c) => [c.line, c.kind]), [
    [at, "Lean.Parser.Command.in"],
    [at + 2, "Lean.Parser.Command.elab"],
  ]);
  // A stepper's Lean (no theorem of ours) is read from its program, which may open with a comment.
  const stepper = `${HEADER}-- the length of a list\ndef len : List ℕ → ℕ\n  | [] => 0\n`;
  const after = HEADER.split("\n").length - 1;
  const stepperInfo = [{ severity: "info" as const, message: "lii-commands:\n2:0:Lean.Parser.Command.declaration:ok", start: { line: after, character: 0 }, end: { line: after, character: 1 } }];
  assert.deepEqual(commandsOf(stepperInfo, stepper)?.map((c) => c.line), [after + 1]);
  // An error on the line of the reading is no reading.
  assert.equal(commandsOf([{ ...info("lii-commands:\n1:0:x:ok")[0]!, severity: "error" as const }], source), null);
});

test("a proof body hides nothing in a comment: the whole body is searched for what is refused", () => {
  // The review of lii-0lv.3.14: a `"` or `'` this reading placed differently from Lean turned live code into a comment; Lean ran each.
  for (const body of [
    'exact (do let x <-- (by run_tac (pure ()); exact 0); pure x : Id ℕ)',
    'have : Nat := 1 <<<-- "\n  2\nhave : String := "/-"\nrun_tac (IO.println "B3b" : IO Unit)\n-- -/\ntrivial',
    'have : {x : Int //-1 = x} := ⟨-1, rfl⟩\nrun_tac (IO.println "B2" : IO Unit)\n-- -/\ntrivial',
    "have : Char × String := ⟨'\"', \"/-\"⟩\nrun_tac (IO.println \"B1\" : IO Unit)\n-- -/\ntrivial",
  ])
    assert.ok(escapesIn(body).some((e) => e.name === "run_tac"), body);
  assert.deepEqual(escapesIn("rw [<- h] -- c\nx <--- y").map((e) => e.name), []);
  // The cost: a comment that names a refused word is refused with it.
  assert.deepEqual(escapesIn("exact hP -- not #eval").map((e) => e.name), ["#eval"]);
});

test("a word glued to a number or a quote is still a word, and a hidden bracket still counts", () => {
  // Review of lii-0lv.3.14: Lean reads `1run_tac` as `1` then `run_tac`; it wrote a file from a body (verified).
  assert.deepEqual(escapesIn("iterate 1run_tac (pure ())\nrfl").map((e) => e.name), ["run_tac"]);
  assert.deepEqual(escapesIn("exact h.run_tac").map((e) => e.name), ["run_tac"]);
  // Third review: a hex number ends in a letter, and `0xarun_tac` is `0xa` then `run_tac` (Lean wrote a file).
  assert.deepEqual(escapesIn("iterate 0xarun_tac (pure ())\ntrivial").map((e) => e.name), ["run_tac"]);
  assert.deepEqual(escapesIn("iterate 0xaset_option maxRecDepth 100 in skip").map((e) => e.name), ["set_option"]);
  // A `(` in a character literal does not pay for a `)` hidden after `<--` (Lean closed the body's bracket).
  assert.deepEqual(escapesIn("have : '(' = '(' := rfl\nfirst | rw [<--this] | skip) <;> (trivial").map((e) => e.name), ["'('"]);
  // `<--` is `<-` then `-` to Lean: a `)` after it is live, though this reading takes it for a comment.
  assert.deepEqual(escapesIn("exact hP <-- )").map((e) => e.name), [")"]);
  assert.deepEqual(escapesIn("simp [h₁, Nat.add_comm]\nexact (2 : ℕ) -- (a note)").map((e) => e.name), []);
  assert.deepEqual(escapesIn("obtain ⟨N, hN⟩ := -- 1) choose N\n  exists_nat_gt (2 / ε)").map((e) => e.name), []);
  assert.deepEqual(escapesIn('exact f " -- " )').map((e) => e.name), ['"']);
});

test("a refused word counts at the end of any name, and a ( in any literal pays for nothing", () => {
  // Fourth review of lii-0lv.3.14: each ran IO from a body these checks passed (verified in Lean).
  for (const body of [
    'iterate 0x0_arun_tac (IO.FS.writeFile "f" "ran")\nexact hP',
    'iterate 0x_arun_tac (pure ())\nexact hP',
    'have _t := Nat →oby_elab do\n  pure (.const ``Nat [])\nexact hP',
    "have _t := ⊤_by_elab pure x\nexact hP",
  ])
    assert.ok(escapesIn(body).some((e) => e.name === "run_tac" || e.name === "by_elab"), body);
  // `⟨'('` is a character literal to Lean: its `(` does not pay for the `)` that closes the proof's bracket.
  assert.deepEqual(escapesIn("have _c : Char × Nat := ⟨'(', 0⟩\nexact hP) <;> (skip").map((e) => e.name), ["'('"]);
  assert.deepEqual(escapesIn('have := 0r#"a" ( "b"#\nexact hP) <;> (skip').map((e) => e.name), ['"']);
  // What still passes.
  assert.deepEqual(escapesIn("have _c : Char × ℕ := ⟨'a', (0)⟩\nexact hP").map((e) => e.name), []);
});

test("a ( counts only where every reading has it as code: after `]'` or `⁻¹'` a `\"` opens a string", () => {
  // Fifth review of lii-0lv.3.14: Lean closed the body's bracket and ran an elab (the command reading still refused it).
  assert.deepEqual(escapesIn('exact hP\nhave := #[1][0]\'"\' ( " )\nexample : True := by (').map((e) => e.name), ['"']);
  assert.deepEqual(escapesIn('exact hP\nhave := id ⁻¹\'"\' ( " )\nexample : True := by (').map((e) => e.name), ['"']);
  assert.deepEqual(escapesIn('rw [<-- "\n( " ) ]').map((e) => e.name), ['"']);
  // A string ending in r is not a raw string's start; ordinary literals and brackets still pass.
  assert.deepEqual(escapesIn('have : "bar".length = 3 := rfl\nexact (hP)').map((e) => e.name), ['"'], "a string is refused in a proof since lii-0lv.3.14");
  assert.deepEqual(escapesIn("have : xs[0]'h = (1 : ℕ) := (rfl)\nexact (f 'a' (g x)) -- a (note)").map((e) => e.name), []);
});

test("a block comment is read from the character after `/-`'s next, as Lean reads it: `/--/` stays open, `/-/-` nests once", () => {
  // Sixth review of lii-0lv.3.14: each closed the body's bracket; the `where` one was solved past #lii_commands too.
  for (const body of [
    "have h : True := let rec /--/ ( -/ f : Nat := 0; trivial\n)\nskip",
    'have s : String := "" /-/- -/ ++ "x -/ " ++ "( " -- "\n)\nskip',
    "exact let rec /--/ ( -/ f : Nat := 0; trivial\n)\nwhere g : Unit := (",
    // Seventh review: after `//` or `\/` Lean's comment opens at the next `/-`, which a scan from i+3 skips.
    "exact ({x : ℤ //-/-/ ( -/ -x = 1} : Type))",
    "exact (absurd (True \\/-/-/ ( -/ True) id))",
    "exact ({x : ℤ //-/-/ ( -/ x = 1} : Type) |> fun _ => trivial)\nwhere g : Unit := (",
  ])
    assert.ok(escapesIn(body).length > 0, body);
  assert.equal(lex("/--/ x -/ y").code, "         y".padStart(11));
  assert.equal(lex("/-/- a -/ b").openComment, null);
  assert.deepEqual(escapesIn("/-- doc -/\n/-! mod -/\n/- a -/ exact (hP)").map((e) => e.name), ["/-"]);
  // Recorded cost: a `)` in a block comment is counted (only a `-- ` note's are dropped).
  assert.deepEqual(escapesIn("/- (a) -/ exact (hP)").map((e) => e.name), ["/-"]);
});

test("what could make a ( dead to Lean is refused in a proof: a string, a block comment, '(' (notes after -- are fine)", () => {
  // Eighth review of lii-0lv.3.14: each closed the proof's bracket and Lean accepted the file.
  for (const body of [
    "have h : Char × String := ⟨'\"', \" ( \"⟩\ntrivial\n) <;> (skip",
    "have h : True \\/---/ (\n  True := Or.inl trivial\ntrivial\n) <;> (skip",
    'have h : False \\/-Int.ofNat 0 = 0 ∧ "-/ (" = "-/ (" := Or.inr ⟨by simp, rfl⟩\ntrivial\n) <;> (skip',
    'have h : ("\\"(".toList ~r"\\"(".toList) := List.IsRotated.refl _\ntrivial\n) <;> (skip',
  ])
    assert.ok(escapesIn(body).length > 0, body);
  // A note may hold anything: quotes, brackets, `/-`.
  assert.deepEqual(escapesIn('exact hP -- the "a)" case, /- not a comment -/\n-- 1) choose N').map((e) => e.name), []);
  assert.deepEqual(escapesIn("exact (f 'a' (g x)) -- (a note)").map((e) => e.name), []);
  // A `(` after a glued `--` is not counted (it may be in a comment), so a `)` after it must be paid for before.
  assert.deepEqual(escapesIn("exact x--(\n)").map((e) => e.name), [")"]);
});

test("parsers that read raw text are refused: in html%{…} and JSX a ( or -- is a character, not a token", () => {
  // Ninth review of lii-0lv.3.14: each closed the proof's bracket and Lean accepted the file.
  for (const body of [
    "have _ := html%{(}\nexact hP\n) <;> (skip",
    "have _ := jsx%{<b>(</b>}\nexact hP\n) <;> (skip",
    "have _ := jsx%{<b> -- </b>}; exact hP) <;> (skip",
    "open ProofWidgets.Jsx in have _ := <b>(</b>\nexact hP\n) <;> (skip",
  ])
    assert.ok(escapesIn(body).some((e) => e.name === "html% / jsx%" || e.name === "ProofWidgets"), body);
  // Only a space or the line's start makes a note: after a no-break space the `"` is still read.
  assert.deepEqual(escapesIn('exact hP\u00a0-- "x').map((e) => e.name), ['"']);
});

test("the forbid list skips only notes: after `<--` a forbidden tactic is live to Lean", () => {
  // Tenth review of lii-0lv.3.14: Lean accepted this with omega forbidden.
  assert.deepEqual(forbiddenIn("first | rw [<--a] | omega", ["omega"]), ["omega"]);
  assert.deepEqual(forbiddenIn("exact hP -- not omega\n-- omega", ["omega"]), []);
  assert.deepEqual(forbiddenIn("omega--x", ["omega"]), ["omega"]);
});

test("the bracket Lean reports: closed at the server's `)` with nothing after it, or left open by an error inside", () => {
  const source = assemble("(P : Prop) (hP : P) : P", "exact hP");
  const from = source.split("\n").findIndex((l) => l.includes("theorem lii_exercise"));
  const report = (bracket: string) => [{ severity: "info" as const, start: { line: from, character: 0 }, end: { line: from, character: 1 }, message: `lii-commands:\n1:0:Lean.Parser.Command.in:ok\n${bracket}` }];
  const read = (bracket: string) => bracketOf(report(bracket), source)!;
  // The body is one line: the server's `)` is the reading's line 4, column 2.
  assert.equal(leftBrackets(read("bracket 4:2 4:3 4:3"), true, "exact hP"), false);
  assert.equal(leftBrackets(read("bracket 3:12 4:3 3:13"), true, "exact hP"), true, "closed early");
  assert.equal(leftBrackets(read("bracket 4:2 5:9 4:3"), true, "exact hP"), true, "something after it");
  assert.equal(leftBrackets(read("bracket none 3:10 none"), false, "exact hP"), false, "an error inside");
  assert.equal(leftBrackets(read("bracket none 3:10 none"), true, "exact hP"), true, "no bracket, yet no error");
  assert.equal(leftBrackets(read("bracket none 4:3 none"), false, "exact (hP"), false, "the body's own bracket took the server's `)`");
  assert.equal(bracketOf([], source), null);
  // The bracket line is not a command.
  assert.equal(commandsOf(report("bracket 4:2 4:3 4:3"), source)?.length, 1);
});

test("what evaluates code the proof writes is refused, though it names no program (lii-nc7's survey)", () => {
  // by_elabq and eval% wrote a file from a proof body that passed every check, and the theorem was accepted.
  for (const [body, name] of [
    ["open Qq in exact by_elabq (pure q(trivial))", "by_elab"],
    ["open Qq in run_tacq pure ()", "run_tac"],
    ["exact (eval% 2 + 2 : ℕ) ▸ trivial", "eval%"],
    ["decide (config := ⟨false, true, true, false⟩)", "config"],
    ["decide (config := .mk false true true false)", "config"],
    ["exact include_str x", "include_str"],
    ["trace (toString 1)", "trace"],
    ["pi_lower_bound [1]", "pi_lower_bound"],
    ["linarith (oracle := o)", "oracle"],
    ["aesop (simp_config := c)", "simp_config"],
    ["plausible", "plausible"],
    ["exact from_lrat a b", "from_lrat"],
    ["bv_decide", "bv_"],
    ["success_if_fail_with_msg m skip", "success_if_fail_with_msg"],
  ] as const)
    assert.ok(escapesIn(body).some((e) => e.name === name), `${body}: ${JSON.stringify(escapesIn(body))}`);
  // Names that end in the same words stay names after a dot; everyday tactics pass.
  // A `.` alone is the focusing dot: `.trace x` and `.inclusion` ran (PR #106's review); so did `<;>.trace`.
  for (const [body, name] of [[".trace (toString 1)", "trace"], ["trivial <;>.trace x", "trace"], [".inclusion [core]", "inclusion"], ["exact idbg (1 + 1); trivial", "idbg"], ["iterate 0x2.trace s", "trace"], ["iterate 0b1.inclusion [core]", "inclusion"], ["iterate 0o7.trace s", "trace"]] as const)
    assert.ok(escapesIn(body).some((e) => e.name === name), body);
  for (const body of ["simp [Matrix.trace]", "exact Set.inclusion h", "rw [Matrix.trace_mul_comm]", "simp [Nat.Matrix.trace]", "exact h'.trace", "exact h_1.trace", "linarith", "nlinarith [sq_nonneg x]", "decide", "aesop", "trace_state"])
    assert.deepEqual(escapesIn(body), [], body);
});
