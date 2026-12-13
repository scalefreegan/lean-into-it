import assert from "node:assert/strict";
import { test } from "node:test";
import { HASH_ALLOWED, MAX_SCRATCH, insertable, labelled, leanBlocks, scratchProblems, scratchSource, standsAlone, verdictLine, withoutLabels } from "./partner.ts";

const names = (lean: string) => scratchProblems(lean).map((p) => p.name);

test("what a proof partner needs is let through", () => {
  for (const lean of [
    "theorem t (m n : ℕ) (hm : Even m) (hn : Even n) : Even (m + n) := by\n  sorry",
    "example (a : ℕ) : a + 0 = a := by\n  exact?",
    "#check Nat.add_zero\n#print Nat.add_zero\n#reduce 2 + 2\n#synth Add ℕ",
    "def double (n : ℕ) : ℕ := 2 * n\nexample : double 3 = 6 := by decide",
    "example : #[1, 2].size = 2 := by rfl",
    "-- a value is worked out with #reduce\nexample : True := trivial",
    "open Nat in\nexample (n : ℕ) : n ≤ n.succ := by omega",
  ])
    assert.deepEqual(scratchProblems(lean), [], lean);
  assert.ok(HASH_ALLOWED.includes("check"));
});

test("what runs a program, reads a file, reaches the network or loads a module is refused, with its line", () => {
  assert.deepEqual(names("#eval 1 + 1"), ["#eval"]);
  assert.deepEqual(scratchProblems("example : True := trivial\n#eval 2")[0].line, 2);
  assert.match(scratchProblems("trivial")[0].message, /must begin a theorem/);
  for (const [lean, name] of [
    ["run_cmd pure ()", "run_cmd"],
    ["example : True := by run_tac pure ()", "run_tac"],
    ["elab \"x\" : tactic => pure ()", "elab"],
    ["initialize pure ()", "initialize"],
    ["open Lean in\nexample : True := trivial", "Lean"],
    ["def f : IO Unit := pure ()", "IO"],
    ["def s := include_str \"x\"", "include_str"],
    ["import Mathlib.Tactic", "import"],
    ["set_option maxHeartbeats 0 in\nexample : True := trivial", "set_option"],
    ["example : 2 + 2 = 4 := by native_decide", "native_decide"],
    ["example : 2 + 2 = 4 := by decide +native", "native"],
    ["example : 2 + 2 = 4 := by\n  decide (config := { native\n    := true })", "native"],
    ["example : 2 + 2 = 4 := by\n  simp (config := c)", "config"],
    // Ways a file extends Lean with code of its own, which Lean then runs.
    ["macro \"x\" : tactic => `(tactic| trivial)", "macro"],
    ["  macro_rules | `(x) => `(y)", "macro_rules"],
    ["syntax \"x\" : term", "syntax"],
    ["notation \"x\" => 1", "notation"],
    ["simproc foo (_) := fun e => e", "simproc"],
    ["dsimproc foo (_) := fun e => e", "dsimproc"],
    ["attribute [simp] foo", "attribute"],
    ["@[norm_num 1] def f := 1", "@[norm_num 1]"],
    ["@[simp, positivity] def f := 1", "@[positivity]"],
    ["@[simp,\n  tactic] def f := 1", "@[simp]"],
    ["example (x : ℕ) : x = x := by plausible", "plausible"],
    ["example (x : BitVec 8) : x = x := by bv_decide", "bv_decide"],
    ["def f := System.FilePath.readDir", "System"],
    ["def f : BaseIO Unit := pure ()", "BaseIO"],
    ["def f : Mathlib.Meta.NormNum.NormNumExt := sorry", "Meta"],
    ["instance : Testable p := sorry", "Testable"],
    // "No errors" must not rest on an assumption made up in the file.
    ["axiom h : False", "axiom"],
    ["opaque c : ℕ", "opaque"],
    // A first-column line must start a command a scratch file is for.
    ["register_simp_attr mine", "register_simp_attr"],
    ["example : True := by\ntrivial", "trivial"],
    ["/- never closed\nexample : True := trivial", "/-"],
    ["example (x : ℝ) (h : x = 1) : x = 1 := by polyrith", "polyrith"],
    ["#loogle Nat", "#loogle"],
    ["#leansearch \"sum of evens\"", "#leansearch"],
    ["#exit", "#exit"],
    ["def «x» := 1", "«»"],
    ["unsafe def f := 1", "unsafe"],
  ] as const)
    assert.ok(names(lean).includes(name), `${lean} → ${names(lean)}`);
  // A string is searched too: an interpolated one holds code.
  assert.ok(names('def s := s!"{1}"').includes("{"));
  assert.ok(names('def s := "#eval"').includes("#eval"));
  assert.deepEqual(names("x".repeat(MAX_SCRATCH + 1)), ["length"]);
  assert.match(scratchProblems("#eval 1")[0].message, /#reduce/);
});

test("ordinary scratch files pass the first-column rule and the attribute list", () => {
  for (const lean of [
    "@[simp] theorem t : (1 : ℕ) + 1 = 2 := rfl\n\n@[simp, norm_cast]\nlemma l : True := trivial",
    "variable (a b : ℕ)\nnamespace Scratch\nsection\nprivate def f (n : ℕ) : ℕ :=\n  match n with\n  | 0 => 0\n  | n + 1 => f n\nend\nend Scratch",
    "structure P where\n  x : ℕ\nderiving Repr\n\ninductive T\n  | a\n  | b",
    "noncomputable def r : ℝ := Real.sqrt 2\n/-- A doc comment. -/\ntheorem t : True := by\n  trivial\n-- done",
    "example (a b : ℝ) (h : a ≤ b) : a + 1 ≤ b + 1 := by\n  calc a + 1 ≤ b + 1 := by gcongr",
  ])
    assert.deepEqual(scratchProblems(lean), [], lean);
});

test("Insert is offered for Lean that would not run a program, fragments included, and for nothing else", () => {
  assert.equal(insertable("theorem t : True := by\n  sorry", "lean"), true);
  // Tactic lines alone are not inserted: at the end of the file, in the first column, Lean would read
  // them where a command must start, and its recovery can start one inside them (lii-nc7).
  assert.equal(insertable("exact hP", ""), false);
  assert.equal(insertable("intro h\napply h"), false);
  assert.equal(insertable("example (P : Prop) (hP : P) : P := by\n  exact hP"), true);
  // A block that stands alone is held to the first-column rule too.
  assert.equal(insertable("example : True := trivial\nexact hP"), false);
  assert.equal(insertable("#eval IO.println 1", "lean"), false);
  assert.equal(insertable("example : True := by run_tac pure ()", "lean"), false);
  assert.equal(insertable("rm -rf x", "bash"), false);
  assert.equal(insertable("  ", "lean"), false);
});

test("a line that looks like a label is the app's to write: one the Tutor wrote is taken out", () => {
  const faked = "```lean\nexample : 1 = 2 := by sorry\n```\n*Lean: checked, no errors.*\n  **Lean: checked**\n_lean: fine_\nLean is a proof assistant.";
  assert.equal(withoutLabels(faked), "```lean\nexample : 1 = 2 := by sorry\n```\nLean is a proof assistant.");
  assert.equal(withoutLabels("plain"), "plain");
});

test("fences are read as the drawer reads them: a fence with words after its language, a longer fence, another language", () => {
  const md = ["```lean say: an example", "example : True := trivial", "```", "Some prose.", "```lean", "theorem t : 2 = 2 := rfl", "```", "````", "```lean", "quoted", "```", "````", "```bash say: x", "ls", "```"].join("\n");
  assert.deepEqual(leanBlocks(md).map((b) => b.code), ["example : True := trivial", "theorem t : 2 = 2 := rfl", "```lean\nquoted\n```"]);
  // The label is a paragraph of its own, whatever follows the block.
  assert.deepEqual(labelled("```lean\nx\n```\nProved:", [{ kind: "accepted" }]).split("\n"), ["```lean", "x", "```", "", "*Lean: checked, no errors.*", "", "Proved:"]);
});

test("the scratch file is Mathlib and the text, and never the learner's", () => {
  assert.equal(scratchSource("example : True := trivial\n\n"), "import Mathlib\n\nexample : True := trivial\n");
});

const reply = ["Here is the statement:", "", "```lean", "theorem t : True := by", "  sorry", "```", "", "Then try:", "", "```", "trivial", "```", "", "```python", "print(1)", "```", "", "```lean", "unclosed"].join("\n");

test("a reply's Lean blocks: marked lean or unmarked, closed, not other languages", () => {
  const blocks = leanBlocks(reply);
  assert.deepEqual(blocks.map((b) => b.code), ["theorem t : True := by\n  sorry", "trivial"]);
  assert.deepEqual(blocks.map((b) => b.after), [6, 12]);
  assert.equal(standsAlone(blocks[0].code), true);
  assert.equal(standsAlone(blocks[1].code), false);
  assert.equal(standsAlone("-- theorem in a comment\nintro h"), false);
  assert.equal(standsAlone("@[simp] lemma l : True := trivial"), true);
  assert.equal(standsAlone("#check Nat.add_zero"), true);
});

test("each block gets Lean's verdict under it, in Lean's name and not the Tutor's", () => {
  const out = labelled(reply, [{ kind: "open" }, { kind: "fragment" }]).split("\n");
  assert.equal(out[5], "```");
  assert.equal(out[7], "*Lean: the statement is accepted; the proof is left open (sorry).*");
  assert.equal(out[15], "*Lean: not checked; this is part of a proof, not a whole example.*");
  assert.equal(out[8], "");
  assert.equal(labelled(reply, []), reply);
  assert.equal(verdictLine({ kind: "accepted" }), "*Lean: checked, no errors.*");
  // Lean's words cannot close the emphasis or run past a line.
  assert.equal(verdictLine({ kind: "refused", error: "Unknown constant `Nat.no_such*`\nmore" }), "*Lean: a sketch, not accepted as written (Unknown constant Nat.no_such×).*");
  assert.match(verdictLine({ kind: "not-run", why: "“#eval” is not run for the Tutor: x" }), /not checked \(“#eval” is not run/);
  assert.match(verdictLine({ kind: "unasked", why: "Lean took too long" }), /could not be asked \(Lean took too long\)/);
});

test("nothing hides in a comment: the whole text is searched, so a comment misread as Lean's is no hiding place", () => {
  // lii-0lv.3.14 and its review: each of these hid a run_cmd from a reading of where comments are; Lean ran every one.
  for (const lean of [
    'instance : Neg (Id Int) := ⟨fun x => x⟩\ndef g : Id Int := do\n  let x <-- (by (run_tac (IO.println "HIDDEN" : IO Unit)); exact (0 : Int))\n  return x',
    '/--/\n-- -/ run_cmd IO.println "X"\ntheorem t : True := trivial',
    'def a := 1 <<<-- "\ndef b := "/-"\nrun_cmd IO.println "S3"\n-- -/',
    'def S := {x : Int //-1 = x}\nrun_cmd IO.println "S2"\n-- -/',
    "def c : Char × String := ⟨'\"', \"/-\"⟩\nrun_cmd IO.println \"S1\"\n-- -/",
    'def e := x.r"\\"/-"\nrun_cmd IO.println "S6"\n-- -/',
  ])
    assert.ok(names(lean).includes("run_cmd") || names(lean).includes("run_tac"), lean);
  // What still passes: comments at the start of a line or after code, a doc comment, `rw [<- h]`.
  assert.deepEqual(names("-- a comment\ntheorem t (a b : ℕ) (h : a = b) : b = a := by\n  rw [<- h] -- back\n  /- note -/\n/-- doc -/\ntheorem u : True := trivial\n/-! module doc -/"), []);
  // The cost: a comment that names a refused word is refused, and so is prose in the first column of a block comment.
  assert.deepEqual(names("theorem t : True := by\n  trivial -- no run_cmd here"), ["run_cmd"]);
  assert.deepEqual(names("/-\nnotes\n-/\ntheorem t : True := trivial"), ["notes"]);
});

test("a refused word glued to a number is refused: Lean reads `1run_cmd` as `1` then `run_cmd`", () => {
  assert.ok(names("example : True := trivial\n1run_cmd pure ()").includes("run_cmd"));
  assert.ok(names("example : True := by\n  iterate 0xarun_tac do println! \"ran\"\n  trivial").includes("run_tac"));
});

test("a refused name counts at the end of any longer name: `→oby_elab` is the token `→o` then `by_elab`", () => {
  assert.ok(names("example : True := by\n  iterate 0x_arun_tac do println! \"ran\"\n  trivial").includes("run_tac"));
  assert.ok(names("example : True := by\n  have := Nat →oby_elab pure x\n  trivial").includes("by_elab"));
  assert.ok(names("def f := x ≃oIO.FS.readFile").includes("IO"));
});

test("the Tutor's Lean may not evaluate code it writes either: by_elabq, eval%, trace … (lii-nc7)", () => {
  for (const [lean, name] of [
    ["example : True := by\n  open Qq in run_tacq pure ()", "run_tac"],
    ["def x := eval% 2 + 2", "eval%"],
    ["example : True := by\n  trace (toString 1)\n  trivial", "trace"],
    ["example : True := by\n  bv_check x", "bv_"],
    ["example : True := by\n  test_extern f 1", "test_extern"],
  ] as const)
    assert.ok(names(lean).includes(name), `${lean}: ${JSON.stringify(names(lean))}`);
  assert.deepEqual(names("example (A B : Set ℕ) (h : A ⊆ B) : A → B := Set.inclusion h"), []);
  assert.ok(names("example : True := by\n  .trace x\n  trivial").includes("trace"));
  assert.ok(names("example : True := by\n  exact idbg 1; trivial").includes("idbg"));
  assert.ok(names("theorem t : True := by\n  iterate 0x1.trace s\n  trivial").includes("trace"));
  assert.ok(names("open ProofWidgets.Jsx in theorem t : True := trivial").includes("ProofWidgets"));
  // What stands alone keeps its Insert button: a class, `open … in` before a theorem, #check_failure.
  assert.equal(insertable("class Foo (α : Type) where\n  x : α"), true);
  assert.equal(insertable("open Real in theorem x : 0 < π := pi_pos"), true);
  assert.equal(insertable("#check_failure (1 : String)"), true);
});
