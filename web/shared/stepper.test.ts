import assert from "node:assert/strict";
import { test } from "node:test";
import { WIDGETS } from "./registry.ts";
import { AXIOM_CHECK, becomes, callText, frameAt, holdsAt, invariantAt, parseExpr, parseProgram, proofCaseAt, readInduction, readStepper, showExpr, showValue, stateAt, stepperLean, trace as traceAny, type CallNode, type Stepper, type Trace } from "./stepper.ts";

// The program stepper's evaluator. That what it shows is what Lean computes
// is checked against the real Lean in web/server/contentcheck.test.ts; here,
// the trees, the stepping, and what it refuses.

const [lenEx, appEx, revEx, accEx, treeEx, searchEx] = WIDGETS["program-stepper"].examples;

/** A trace of calls only (no loop in it): what every test here but the loop's reads. */
type CallTrace = Omit<Trace, "nodes"> & { nodes: CallNode[] };
const read = (params: Record<string, unknown>): Omit<Stepper, "trace"> & { trace: CallTrace } => {
  const s = readStepper(params);
  if (typeof s === "string") throw new Error(s);
  return s as Omit<Stepper, "trace"> & { trace: CallTrace };
};
const trace = (...args: Parameters<typeof traceAny>): CallTrace => traceAny(...args) as CallTrace;
/** Each call, indented under the call it is in, with its result. */
const tree = (t: CallTrace): string[] => {
  const depth = (id: number): number => (t.nodes[id]!.parent === null ? 0 : 1 + depth(t.nodes[id]!.parent!));
  return t.nodes.map((n) => `${"  ".repeat(depth(n.id))}${callText(n)} = ${showValue(n.result!)}`);
};

test("length, append and reverse on a short list: the call tree and every value", () => {
  assert.deepEqual(tree(read(lenEx!).trace), ["len [5, 7, 9] = 3", "  len [7, 9] = 2", "    len [9] = 1", "      len [] = 0"]);
  assert.deepEqual(tree(read(appEx!).trace), ["app [1, 2] [3] = [1, 2, 3]", "  app [2] [3] = [2, 3]", "    app [] [3] = [3]"]);
  // Following rev and app: app's calls sit under the rev call whose body made them, after the rev call below it.
  assert.deepEqual(tree(read(revEx!).trace), [
    "rev [1, 2, 3] = [3, 2, 1]",
    "  rev [2, 3] = [3, 2]",
    "    rev [3] = [3]",
    "      rev [] = []",
    "      app [] [3] = [3]",
    "    app [3] [2] = [3, 2]",
    "      app [] [2] = [2]",
    "  app [3, 2] [1] = [3, 2, 1]",
    "    app [2] [1] = [2, 1]",
    "      app [] [1] = [1]",
  ]);
  // Following only rev, app runs unseen.
  assert.deepEqual(tree(read({ ...revEx!, follow: undefined }).trace), ["rev [1, 2, 3] = [3, 2, 1]", "  rev [2, 3] = [3, 2]", "    rev [3] = [3]", "      rev [] = []"]);
});

test("stepping forward and back: each call is entered, then returns, and a step back undoes exactly one of those", () => {
  const t = read(appEx!).trace;
  assert.deepEqual(
    t.steps.map((s) => `${s.at} ${callText(t.nodes[s.node]!)}`),
    ["enter app [1, 2] [3]", "enter app [2] [3]", "enter app [] [3]", "exit app [] [3]", "exit app [2] [3]", "exit app [1, 2] [3]"],
  );
  const seen = (i: number) => {
    const f = frameAt(t, i);
    return { current: callText(t.nodes[f.current]!), shown: [...f.shown], done: [...f.done], now: becomes(t, t.nodes[f.current]!, f.done) };
  };
  assert.deepEqual(seen(0), { current: "app [1, 2] [3]", shown: [0], done: [], now: "1 :: app [2] [3]" });
  assert.deepEqual(seen(2), { current: "app [] [3]", shown: [0, 1, 2], done: [], now: "[3]" });
  assert.deepEqual(seen(4), { current: "app [2] [3]", shown: [0, 1, 2], done: [2, 1], now: "2 :: [3]" });
  assert.deepEqual(seen(5).now, "1 :: [2, 3]");
  // Back from 4 to 3: app [2] [3] has not returned yet.
  assert.deepEqual(seen(3), { current: "app [] [3]", shown: [0, 1, 2], done: [2], now: "[3]" });
  // Out of range is held to the ends.
  assert.deepEqual([seen(-1).current, seen(99).current], ["app [1, 2] [3]", "app [1, 2] [3]"]);
  // What a call becomes fills in the calls below it as they return.
  const r = read(revEx!).trace;
  const top = r.nodes[0]!;
  assert.equal(becomes(r, top, new Set()), "app (rev [2, 3]) [1]");
  assert.equal(becomes(r, top, new Set([1])), "app [3, 2] [1]");
});

test("the property at every call, with both sides' values, true or false", () => {
  const s = read(appEx!);
  assert.deepEqual(
    s.trace.nodes.map((n) => holdsAt(s.trace.program, s.property!, n.args)),
    [
      { holds: true, sides: "3 = 2 + 1" },
      { holds: true, sides: "2 = 1 + 1" },
      { holds: true, sides: "1 = 0 + 1" },
    ],
  );
  // The plain statement about an accumulator holds only where it is 0.
  const acc = read(accEx!);
  assert.deepEqual(
    acc.trace.nodes.map((n) => `${callText(n)}: ${holdsAt(acc.trace.program, acc.property!, n.args).sides} ${holdsAt(acc.trace.program, acc.property!, n.args).holds}`),
    ["sumAcc [1, 2, 3] 0: 6 = 6 true", "sumAcc [2, 3] 1: 6 = 5 false", "sumAcc [3] 3: 6 = 3 false", "sumAcc [] 6: 6 = 0 false"],
  );
  // A side's arithmetic is shown in Lean's own brackets, not joined blind:
  // `2 * sum n = n * (n + 1)` must not read `2 * 6 = 3 * 3 + 1` (false as
  // written; 3 * 3 + 1 is 10, not 12).
  const p = parseProgram("def sum : ℕ → ℕ\n  | 0 => 0\n  | n + 1 => sum n + (n + 1)");
  const prop = { names: ["n"], types: ["ℕ"], binders: "(n : ℕ)", body: parseExpr("2 * sum n = n * (n + 1)"), bodyText: "2 * sum n = n * (n + 1)" };
  assert.deepEqual(holdsAt(p, prop, [3]), { holds: true, sides: "2 * 6 = 3 * (3 + 1)" });
});

test("the proof's cases beside the tree: [] is nil and a leaf, x :: xs is cons and its ih the call below; a tree's node has one per subtree", () => {
  const s = read(appEx!);
  const at = (st: ReturnType<typeof read>, id: number) => {
    const c = proofCaseAt(st.trace, st.induction!, st.trace.nodes[id]!)!;
    return `${c.case.name}@${c.case.line} ${c.hypotheses.map((h) => `${h.name}→${h.node === null ? "none" : callText(st.trace.nodes[h.node]!)}`).join(" ")}`.trim();
  };
  assert.deepEqual([0, 1, 2].map((i) => at(s, i)), ["cons@2 ih→app [2] [3]", "cons@2 ih→app [] [3]", "nil@1"]);
  // A base case has no children: the tree's leaves are the proof's base cases.
  assert.ok(s.trace.nodes.every((n) => (n.children.length === 0) === (proofCaseAt(s.trace, s.induction!, n)!.hypotheses.length === 0)));
  const t = read(treeEx!);
  assert.deepEqual(tree(t.trace), ["mirror (.node (.node .leaf 1 .leaf) 2 .leaf) = .node .leaf 2 (.node .leaf 1 .leaf)", "  mirror .leaf = .leaf", "  mirror (.node .leaf 1 .leaf) = .node .leaf 1 .leaf", "    mirror .leaf = .leaf", "    mirror .leaf = .leaf"]);
  // mirror calls the right subtree first; ihl is still the left one's.
  assert.equal(at(t, 0), "node@2 ihl→mirror (.node .leaf 1 .leaf) ihr→mirror .leaf");
  assert.equal(at(t, 1), "leaf@1");
});

test("Lean's ℕ and its matching: subtraction stops at 0, division by 0 is 0, the first case that fits wins, n + 1 patterns, and only the branch taken runs", () => {
  const p = parseProgram(`def pred : ℕ → ℕ
  | 0 => 0
  | n + 1 => n

def f : ℕ → ℕ
  | 0 => 100
  | 0 => 200
  | n => 3 - n + 7 / 0 + 7 % 0

def safe (n : ℕ) : ℕ := if n = 0 then 0 else 10 / n + pred n

def g : ℕ → ℕ
  | 0 => 1
  | 1 => g 0
  | n + 2 => g n + g (n + 1)`);
  const v = (call: string) => showValue(trace(p, call).value);
  assert.deepEqual([v("pred 5"), v("pred 0"), v("f 0"), v("f 5"), v("safe 0"), v("safe 5"), v("g 5")], ["4", "0", "100", "7", "0", "6", "8"]);
  // Lean's precedence: x :: xs ++ ys is (x :: xs) ++ ys; a + b * c; application first.
  assert.equal(showExpr(parseExpr("x :: xs ++ ys")), "x :: xs ++ ys");
  assert.equal(showExpr(parseExpr("(x :: xs) ++ ys")), "x :: xs ++ ys");
  assert.equal(showExpr(parseExpr("x :: (xs ++ ys)")), "x :: (xs ++ ys)");
  assert.equal(showExpr(parseExpr("a - (b - c)")), "a - (b - c)");
  assert.equal(showExpr(parseExpr("(a - b) - c")), "a - b - c");
  assert.equal(showExpr(parseExpr("f (g x) y + 1")), "f (g x) y + 1");
});

test("what the stepper refuses, and why", () => {
  const refused = (params: Record<string, unknown>) => readStepper(params) as string;
  const lists = String(appEx!.program);
  const cases: [Record<string, unknown>, RegExp][] = [
    [{ program: "#eval 1", call: "f 1" }, /`def` and `inductive` only, not `#eval`/],
    [{ program: lists, call: "len [1, 2" }, /expected `\]`/],
    [{ program: lists, call: "[1, 2]" }, /`call` must be a function of the program/],
    [{ program: lists, call: "nope [1]" }, /`call` must be a function of the program/],
    [{ program: lists, call: "len [1]", follow: ["rev"] }, /`follow`: `rev` is not a function/],
    [{ program: "def f : ℕ → ℕ\n  | 0 => 1", call: "f 3" }, /no case of `f` matches `f 3`/],
    [{ program: "def f : ℤ → ℤ\n  | n => n", call: "f 3" }, /not `ℤ`|`ℤ` is one of Lean's keywords/],
    [{ program: "def f : ℕ → Bool\n  | n => n + n", call: "f 3" }, /`f` is declared to give a `Bool`, and gives `6`/],
    [{ program: "def f : ℕ → ℕ\n  | n => f (n + 1)\ntermination_by n => 0", call: "f 0" }, /without `x =>`/],
    [{ program: "def f : ℕ → ℕ\n  | 0 => 0\n  | n + 1 => f n\ntermination_by n", call: "f 2" }, /on a definition by `:=`/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ndecreasing_by omega", call: "f 2" }, /needs a `termination_by` before it/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by", call: "f 2" }, /needs what shrinks/],
    // decreasing_by's tactics reach Lean outside any brackets, where an
    // indented command is a command: only a few known lines are taken.
    ...[
      "decreasing_by native_decide",
      "decreasing_by\n  omega\n  #eval 1",
      'decreasing_by all_goals first | fail "--" | omega #eval IO.println "ran"',
      'decreasing_by all_goals omega\n  elab "boom" : command => IO.println "ran"\n  boom',
      "decreasing_by all_goals omega\n  axiom cheat : ∀ {p : Prop}, p\n  macro_rules | `(tactic| decide +kernel) => `(tactic| exact cheat)",
      'decreasing_by omega "x"',
      "decreasing_by",
    ].map((d): [Record<string, unknown>, RegExp] => [{ program: `def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by n\n${d}`, call: "f 2" }, /`decreasing_by`|one of Lean's keywords/]),
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by n ++", call: "f 2" }, /ends too early/],
    [{ program: "def f (n : ℕ) : ℕ :=\n  let := 1\n  n", call: "f 2" }, /`let` needs a name/],
    [{ program: "def f : ℕ → ℕ\n  | n => f (n + 1)", call: "f 0" }, /more than 40 calls to draw/],
    [{ program: lists, call: "len [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]" }, /more than 40 calls/],
    [{ program: lists, call: "app [1] [2]", property: "(xs : List ℕ) : len xs = 0" }, /names 1 variable, and `app` takes 2/],
    [{ program: lists, call: "app [1] [2]", property: "len xs = 0" }, /starts with its variables/],
    [{ program: lists, call: "app [1] [2]", proof: "rfl" }, /needs one/],
    [{ ...appEx!, proof: "simp" }, /must start `induction x with`/],
    [{ ...appEx!, proof: "induction zs with\n| nil => rfl\n| cons x xs ih => rfl" }, /`zs` is not one of the property's variables/],
    [{ ...appEx!, proof: "induction xs with\n| nil => rfl" }, /has no case `cons`/],
    [{ ...appEx!, proof: "induction xs with\n| nil => rfl\n| cons x xs ih => rfl\n| zero => rfl" }, /a `List ℕ` has no case `zero`/],
    // A `theorem` or `lemma` in `program` would reach Lean exactly as
    // written, unread by this parser: refused outright, whatever it hides.
    [{ program: "theorem t : True := trivial\n  axiom evil : False", call: "f 1" }, /does not run a `theorem` written in `program`|`axiom` is one of Lean's keywords/],
    [{ program: "lemma t : True := trivial", call: "f 1" }, /does not run a `lemma` written in `program`/],
    // A number too big to read reliably is refused, not silently rounded.
    [{ program: lists, call: "len [99999999999999999999999999999999]" }, /is too large a number/],
    // A proof may not step outside itself any more than an exercise's body may.
    [{ ...appEx!, proof: "induction xs with\n| nil => rfl\n| cons x xs ih => rfl\n#eval 1" }, /“#eval” is a way to step outside a proof/],
    [{ ...appEx!, proof: "induction xs with\n| nil => rfl\n| cons x xs ih => native_decide" }, /“native_decide” is a way to step outside a proof/],
    // Every name is resolved when the program is read: a branch no call
    // takes, a case no call matches, or a measure cannot carry a command
    // (the program reaches Lean as written).
    [{ program: "def f : ℕ → ℕ\n  | 0 => 0\n  | n + 1 => f n\n  run_cmd IO.println 4444", call: "f 0" }, /`run_cmd` is not defined|`run_cmd` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\n  run_cmd IO.println 4242", call: "f 0" }, /`run_cmd` is not defined|`run_cmd` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by if n = 0 then n else n\n  run_cmd IO.println 4343", call: "f 0" }, /`run_cmd` is not defined|`run_cmd` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else g n", call: "f 0" }, /`g` is not defined/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f n n", call: "f 0" }, /`f` takes 1 argument, and is given 2/],
    [{ program: lists, call: "len [1]", property: "(xs : List ℕ) : if len xs = 9 then run_cmd IO.println 1 else True" }, /is not defined|one of Lean's keywords/],
    // deriving and attributes are not lexed, so they are held to fixed forms.
    [{ program: 'inductive T where\n  | a\n  | b\n  deriving DecidableEq #eval IO.println "pwn"\n\ndef f (t : T) : ℕ := 0', call: "f .a" }, /cannot read `deriving/],
    [{ program: '@[deprecated "]\ndef f (n : ℕ) : ℕ := n -- " ] def f (n : Nat) : Nat := n #eval IO.println "pwn"', call: "f 2" }, /attributes `@\[simp\]` and `@\[reducible\]` only/],
    [{ program: "inductive T where\n  | a : Foo → T\n\ndef f (n : ℕ) : ℕ := n", call: "f 2" }, /`T.a`: .*not `Foo`/],
    // The text goes to Lean as written, so it must tokenise there as the stepper reads it (the third review's reproducers).
    [{ program: '/--/\n-- -/ run_cmd IO.println "DOC"\ndef f (n : ℕ) : ℕ := n', call: "f 1" }, /comments with `--`/],
    [{ program: "def f (n : ℕ) : ℕ := n", call: "f 1", property: "(n : ℕ run_cmd IO.println (Nat.repr 4242)) : f n = n" }, /`run_cmd` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := n", call: "f 1", property: "(n : Fin 3) : f n = n" }, /`property`: .*not `Fin 3`/],
    [{ program: "def f (n run_cmd IO.println Nat.zero : ℕ) : ℕ := n", call: "f 1 2 3 4" }, /`run_cmd` is one of Lean's keywords/],
    [{ program: "def f (n IO.x : ℕ) : ℕ := n", call: "f 1 2" }, /`IO.x` cannot name a variable/],
    [{ program: "inductive open where\n  | a\n\ndef f (n : ℕ) : ℕ := n", call: "f 1" }, /`open` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := n -- a line comment is fine\n  set_option x 1", call: "f 1" }, /`set_option` is one of Lean's keywords/],
    // Lean reads the longer of a name and a token (the fourth review's reproducers): a word run on into a symbol.
    [{ program: "inductive T where\n  | a (n : ℕ)\n  | b\n\ndef g (x : ℕ) : ℕ := x\n\ndef f (gen_injective_theorems T : ℕ) : ℕ := g gen_injective_theorems%T", call: "f 1 2" }, /`gen_injective_theorems%` is one of Lean's keywords/],
    [{ program: "def eval : ℕ := 0\ndef f (n : ℕ) : ℕ := if n = 0 then 0 else n + eval%5", call: "f 0" }, /`eval%` is one of Lean's keywords/],
    [{ program: "def ofNat (n : ℕ) : ℕ := n + 1\ndef f (n : ℕ) : ℕ := ofNat(n) - ofNat(n) + n", call: "f 2", follow: ["f", "ofNat"] }, /`ofNat\(` is one of Lean's keywords/],
    [{ program: "def ofNat (n : ℕ) : ℕ := n + 1\ndef f (n : ℕ) : ℕ := n", call: "f 2", property: "(n : ℕ) : f n = ofNat(n)" }, /`ofNat\(` is one of Lean's keywords/],
    // A number run on into a name: `0x1` is one number to Lean.
    [{ program: "def f (a : ℕ) (b : Bool) : Bool := a = 0 && b\ndef g (x1 : Bool) : Bool := f 0x1 = f 0x1", call: "g true", follow: ["g", "f"] }, /write a space after the number `0`/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by structural n", call: "f 1" }, /`termination_by structural`/],
    // The fifth review: the same rule at a symbol, `≤i` is one token to Lean.
    [{ program: "def i (x : ℕ) : ℕ := x\ndef f (a : ℕ) : Bool := a ≤i a", call: "f 3", follow: ["f", "i"] }, /`≤i` is one token in Lean/],
    [{ program: "def f (n : ℕ) : ℕ := n", call: "f 1", property: "(n : ℕ) : f n = n →* True" }, /`→\*` is one token in Lean/],
    // The sixth review: tokens that begin with an ASCII symbol (`![1]` is a vector to Lean), and Lean's own name characters.
    [{ program: "def g (b : Bool) : Bool := if b then true else ![1] = 0", call: "g true" }, /`!\[` is one token in Lean/],
    [{ program: "def g (b : Bool) : Bool := if b then true else !![1] = 0", call: "g true" }, /`!!\[` is one token in Lean/],
    [{ program: "def O (l : List ℕ) (b : ℕ) : ℕ := b\ndef f (a l b : ℕ) : Bool := a =O[l] b", call: "f 1 2 3" }, /`=O\[` is one token in Lean/],
    [{ program: "def i (x : ℕ) : ℕ := x\ndef f (a b : ℕ) : Bool := a <i b", call: "f 1 2" }, /`<i` is one token in Lean/],
    [{ program: "def f (xᶜ : ℕ) : ℕ := xᶜ", call: "f 1" }, /cannot read `ᶜ`/],
    [{ program: "def fλ (x : ℕ) : ℕ := x", call: "fλ 1" }, /cannot read|λ/],
    // The seventh review: `<--` is `<-` to Lean and the rest of the line is live; Lean's argument spacing; Lean's whitespace.
    [{ program: 'def f (a : ℕ) : Bool := a <-- #eval IO.println "HIDDEN"\n  0', call: "f 1" }, /`<-` runs into `--`/],
    [{ program: "def g (n : ℕ) : ℕ := n\ndef f (n : ℕ) : ℕ := g(n)", call: "f 1", follow: ["f", "g"] }, /write a space before `\(` after `g`/],
    [{ program: "def g (xs : List ℕ) (n : ℕ) : ℕ := n\ndef f (xs : List ℕ) : ℕ := g xs[0]", call: "f [1]" }, /write a space before `\[` after `xs`/],
    [{ program: "inductive C where\n  | a\n  | b\n\ndef g (c d : C) : ℕ := 0\ndef f (x : C) : ℕ := g (x).a", call: "f .b" }, /write a space before `\.` after `\)`/],
    [{ program: "def f (n : ℕ) : ℕ :=\tn", call: "f 1" }, /write a plain space/],
    [{ program: "def f (n : ℕ) : ℕ :=\u00a0n", call: "f 1" }, /write a plain space/],
    // The eighth review: the first word whole, Lean's keywords as names, whitespace the lexer does not read.
    [{ program: "def' g (n : ℕ) : ℕ := n + 1", call: "g 1" }, /runs `def` and `inductive` only, not `def'`/],
    [{ program: "defA g (n : ℕ) : ℕ := n + 1", call: "g 1" }, /runs `def` and `inductive` only/],
    [{ program: "inductive T where\n  | a\n  deriving Repr, theorem\ndef g (n : ℕ) : ℕ := n + 1", call: "g 1" }, /`theorem` is one of Lean's keywords and cannot be a name/],
    [{ program: "inductive theorem where\n  | a\ndef g (n : ℕ) : ℕ := n", call: "g 1" }, /`theorem` is one of Lean's keywords/],
    [{ program: "inductive T where\n  | def\ndef g (n : ℕ) : ℕ := n", call: "g 1" }, /`def` is one of Lean's keywords/],
    [{ program: "def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n / 2)\ntermination_by n\ndecreasing_by all_goals\tomega", call: "f 1" }, /write a plain space/],
    [{ program: "inductive\tT where\n  | a\ndef g (n : ℕ) : ℕ := n", call: "g 1" }, /write a plain space/],
    [{ program: "def f (n : ℕ) : ℕ :=\r  n + 1", call: "f 1" }, /write a plain space/],
    // The ninth review: Lean's keywords as variable names, an attribute on an inductive.
    [{ program: "def f (termination_by : ℕ) : ℕ := termination_by", call: "f 1" }, /`termination_by` cannot name a variable/],
    [{ program: "def f (Type : ℕ) : ℕ := Type", call: "f 1" }, /`Type` cannot name a variable/],
    [{ program: "def f (n : ℕ) : ℕ :=\n  let termination_by := n ;\n  0", call: "f 1" }, /`let` needs a name/],
    [{ program: "def f : ℕ → ℕ\n  | 0 => 0\n  | termination_by + 1 => termination_by", call: "f 1" }, /`termination_by` is one of Lean's keywords/],
    [{ program: "inductive T where\n  | a (termination_by : ℕ)\ndef g (n : ℕ) : ℕ := n", call: "g 1" }, /`termination_by` cannot name a variable/],
    [{ program: "@[simp] inductive T where\n  | a\ndef g (n : ℕ) : ℕ := n", call: "g 1" }, /belongs to a `def`/],
  ];
  for (const [params, why] of cases) assert.match(refused(params), why, JSON.stringify(params));
  // With a space, the same words are names.
  assert.equal(typeof readStepper({ program: "def ofNat (n : ℕ) : ℕ := n + 1\ndef f (n : ℕ) : ℕ := ofNat (n) - 1", call: "f 2" }), "object");
  assert.equal(typeof readStepper({ program: "def i (x : ℕ) : ℕ := x\ndef f (a : ℕ) : Bool := a ≤ i a", call: "f 3" }), "object");
  assert.equal(typeof readStepper({ program: "def g (b : Bool) : Bool := if b then true else ! (1 = 0)", call: "g false" }), "object");
  assert.equal(typeof readStepper({ program: "def f (α₁ é : ℕ) : ℕ := α₁ + é", call: "f 1 2" }), "object");
  assert.equal(typeof readStepper({ program: "def f (n : ℕ) : ℕ :=\r\n  n + 1\r\n", call: "f 1" }), "object");
  assert.equal(typeof readStepper({ program: "def f : ℕ → ℕ\r\n  | 0 => 0\r\n  | n + 1 => f n\r\n\r\ndef g (n : ℕ) : ℕ :=\r\n  let m := n\r\n  m\r\n\r\ndef h (n : ℕ) : ℕ := if n = 0 then 0 else h (n / 2)\r\ntermination_by n\r\ndecreasing_by all_goals omega\r\n", call: "f 2" }), "object");
  assert.equal(typeof readStepper({ program: "@[simp]\ndef f (n : ℕ) : ℕ := n", call: "f 1" }), "object");
  assert.equal(typeof readStepper({ program: "def f (a : ℕ) : Bool := a < 0 -- a comment after a space\ndef g : List ℕ → ℕ\n  | [] => 0\n  | x::xs => 1 + g xs", call: "g [1, 2]" }), "object");
  // The fixed forms that are taken.
  assert.equal(typeof readStepper({ program: "inductive T where\n  | a\n  | b\n  deriving DecidableEq, Repr\n\n@[simp]\ndef f (t : T) : ℕ := 0", call: "f .a" }), "object");
  // A call that is fine where the function it follows is the one inside.
  assert.equal(typeof readStepper({ program: lists, call: "len (app [1] [2])", follow: ["app"] }), "object");
});

test("a trace can be a forest: `follow` can leave the top call's own function undrawn, and still draw every one of its calls", () => {
  const p = parseProgram("def f : ℕ → ℕ\n  | n => n + 1\n\ndef g : ℕ → ℕ\n  | n => f n + f (n + 1)");
  const t = trace(p, "g 1", ["f"]);
  assert.equal(t.call, "g 1");
  assert.equal(showValue(t.value), "5");
  // Two separate calls to f, each its own root: not one call wrongly taken for the whole run.
  assert.deepEqual(t.roots, [0, 1]);
  assert.deepEqual(tree(t), ["f 1 = 2", "f 2 = 3"]);
  // The second root is not yet called while the first runs: the widget draws only the roots a frame shows.
  const rootsShown = (i: number) => t.roots.filter((r) => frameAt(t, i).shown.has(r));
  assert.deepEqual([0, 1, 2, 3].map(rootsShown), [[0], [0], [0, 1], [0, 1]]);
});

test("an induction hypothesis, without `generalizing`, links only to a call where every other argument stayed the same", () => {
  const s = read(accEx!);
  const ind = readInduction(s.trace.program, s.property!, String(accEx!.property), "induction xs with\n| nil => rfl\n| cons x xs ih => rfl");
  // sumAcc [1, 2, 3] 0's only child is sumAcc [2, 3] 1: the accumulator moved,
  // so without generalizing the hypothesis is not about that call.
  const top = s.trace.nodes[0]!;
  assert.equal(proofCaseAt(s.trace, ind, top)!.hypotheses[0]!.node, null);
});

test("a case pattern that shadows a parameter's name is shown once, as the value now in scope", () => {
  const p = parseProgram("def f (k : ℕ) : ℕ → ℕ\n  | k => k");
  const t = trace(p, "f 9 1");
  assert.deepEqual(t.nodes[0]!.bindings, [["k", 1]]);
});

test("the Lean that backs a stepper: every value drawn, the property (or its negation) at every call, and the proof", () => {
  const src = stepperLean(accEx!) as string;
  assert.match(src, /^def total : List ℕ → ℕ\n/);
  for (const line of [
    "example : sumAcc [1, 2, 3] 0 = 6 := rfl",
    "example : sumAcc [] 6 = 6 := rfl",
    "abbrev lii_property (xs : List ℕ) (acc : ℕ) : Prop := sumAcc xs acc = total xs",
    "example : lii_property [1, 2, 3] 0 := by decide",
    "example : ¬ lii_property [2, 3] 1 := by decide",
  ])
    assert.ok(src.split("\n").includes(line), line);
  const tree = stepperLean(treeEx!) as string;
  assert.ok(tree.includes("example : mirror (BTree.node BTree.leaf 1 BTree.leaf) = BTree.node BTree.leaf 1 BTree.leaf := rfl"));
  assert.ok(tree.includes("theorem lii_stepper_proof (t : BTree) : size (mirror t) = size t := by\n  (\n    induction t with\n    | leaf => rfl"));
  // A call drawn twice is checked once.
  assert.equal(tree.split("\n").filter((l) => l === "example : mirror BTree.leaf = BTree.leaf := rfl").length, 1);
  // The proof's axiom report, so a wrong-but-accepted proof resting on
  // something made up (a bogus axiom, native_decide) is still refused.
  assert.ok(tree.split("\n").includes(AXIOM_CHECK));
  assert.ok(!(stepperLean(lenEx!) as string).includes("#print axioms"), "no proof, no axiom report to ask for");
  assert.deepEqual(stepperLean({ program: "#eval 1", call: "f" }), { error: "the stepper runs `def` and `inductive` only, not `#eval`" });
  // A `theorem` written in `program` would reach Lean exactly as written,
  // unread by this parser: refused before any of it does.
  assert.deepEqual(stepperLean({ program: "theorem t : True := trivial", call: "f" }), { error: "the stepper does not run a `theorem` written in `program`: write the proof with `proof` instead" });
});

test("recursion on something that shrinks: halving, and a binary search, with the measure at every call", () => {
  const halve = "def halve (n : ℕ) : ℕ :=\n  if h : n ≤ 1 then 0 else 1 + halve (n / 2)\ntermination_by n\ndecreasing_by omega";
  const h = read({ program: halve, call: "halve 20" }).trace;
  assert.deepEqual(tree(h), ["halve 20 = 4", "  halve 10 = 3", "    halve 5 = 2", "      halve 2 = 1", "        halve 1 = 0"]);
  assert.deepEqual(h.nodes.map((n) => n.measure), [20, 10, 5, 2, 1]);
  assert.equal(h.program.defs.get("halve")!.measureText, "n");
  // The search: get is not followed, so only search's calls are drawn; hi − lo goes down at each.
  const s = read(searchEx!).trace;
  assert.deepEqual(tree(s), [
    "search [1, 3, 5, 7, 9, 11, 13, 15] 11 0 8 = 5",
    "  search [1, 3, 5, 7, 9, 11, 13, 15] 11 5 8 = 5",
    "    search [1, 3, 5, 7, 9, 11, 13, 15] 11 5 6 = 5",
    "      search [1, 3, 5, 7, 9, 11, 13, 15] 11 5 5 = 5",
  ]);
  assert.deepEqual(s.nodes.map((n) => n.measure), [8, 3, 1, 0]);
  assert.equal(s.program.defs.get("search")!.measureText, "hi - lo");
  // `let` and the named condition read back as written, the let's value shown where it is known.
  const xs = "[1, 3, 5, 7, 9, 11, 13, 15]";
  assert.equal(becomes(s, s.nodes[0]!, new Set([1, 2, 3])), `if h : 0 < 8 then let mid := (0 + 8) / 2; if get ${xs} mid < 11 then 5 else search ${xs} 11 0 mid else 0`);
  assert.match(showExpr(s.program.defs.get("search")!.body!), /^if h : lo < hi then let mid := \(lo \+ hi\) \/ 2; if get xs mid < t then search xs t \(mid \+ 1\) hi else search xs t lo mid else lo$/);
  // The few decreasing_by lines it takes, a comment beside them included.
  for (const d of ["omega", "all_goals omega -- the gap shrinks", "\n  simp_wf\n  omega", "simp_wf; omega", "decreasing_tactic"])
    assert.equal(typeof readStepper({ program: `def f (n : ℕ) : ℕ := if n = 0 then 0 else f (n - 1)\ntermination_by n\ndecreasing_by ${d}`, call: "f 2" }), "object", d);
  // A function with no termination_by shows no measure.
  assert.equal(read(lenEx!).trace.nodes[0]!.measure, undefined);
});

test("the Lean behind a termination_by program: values by rfl or else decide +kernel (rfl does not unfold it), and the measure at every call", () => {
  const lean = stepperLean(searchEx!) as string;
  assert.ok(lean.includes("example : search [1, 3, 5, 7, 9, 11, 13, 15] 11 0 8 = 5 := by first | rfl | decide +kernel"), lean);
  assert.ok(lean.includes("example : (fun (_ : List ℕ) (_ : ℕ) (lo : ℕ) (hi : ℕ) => hi - lo) [1, 3, 5, 7, 9, 11, 13, 15] 11 5 6 = 1 := by first | rfl | decide +kernel"), lean);
  assert.ok(!/:= rfl/.test(lean), lean);
  assert.ok(!/native_decide/.test(lean), lean);
  // A structural program keeps rfl.
  assert.match(stepperLean(lenEx!) as string, /len \[5, 7, 9\] = 3 := rfl/);
});

// ---------------------------------------------------------------- loops (lii-0lv.3.3)

const loopEx = WIDGETS["program-stepper"].examples.at(-1)!;
const runMax = "def runMax (xs : List ℕ) : ℕ := Id.run do\n  let mut m := 0\n  for x in xs do\n    if x > m then m := x\n  return m";
const fib = "def fib (n : ℕ) : ℕ := Id.run do\n  let mut a := 0\n  let mut b := 1\n  for _i in List.range n do\n    b := a + b\n    a := b - a\n  return a";

test("a loop, one pass at a time: the sum loop's passes, its state after each, and the invariant at every state", () => {
  const s = readStepper(loopEx);
  if (typeof s === "string") throw new Error(s);
  const t = s.trace;
  assert.equal(t.value, 10);
  assert.ok(s.loop && s.invariant);
  // A step before the loop, one per pass, one for the return.
  assert.deepEqual(
    t.steps.map((st) => {
      const n = t.nodes[st.node]!;
      return n.kind === "pass" ? `pass ${n.k}: i = ${showValue(n.x)}, s ${showValue(n.before[0]!)} → ${showValue(n.after[0]!)}` : `${st.at} ${callText(n)}`;
    }),
    ["enter sumTo 5", "pass 1: i = 0, s 0 → 0", "pass 2: i = 1, s 0 → 1", "pass 3: i = 2, s 1 → 3", "pass 4: i = 3, s 3 → 6", "pass 5: i = 4, s 6 → 10", "exit sumTo 5"],
  );
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((k) => showValue(stateAt(t, s.loop!, k)[0]!)), ["0", "0", "1", "3", "6", "10"]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((k) => invariantAt(t, s.invariant!, s.loop!, k)), [0, 0, 1, 3, 6, 10].map((v, k) => ({ holds: true, sides: `2 * ${v} = ${k} * (${k} - 1)` })));
  // Stepping back and forth is walking the same steps: the frame at each is the node of that step.
  assert.equal(frameAt(t, 3).current, t.nodes.findIndex((n) => n.kind === "pass" && n.k === 3));
  assert.equal(frameAt(t, 6).at, "exit");
  // An invariant that fails is marked where it fails, and written to Lean negated there.
  const wrong = readStepper({ ...loopEx, invariant: "(n k s : ℕ) : 2 * s = k * k" });
  if (typeof wrong === "string") throw new Error(wrong);
  assert.deepEqual([0, 1, 2].map((k) => invariantAt(wrong.trace, wrong.invariant!, wrong.loop!, k).holds), [true, false, false]);
  assert.match(stepperLean({ ...loopEx, invariant: "(n k s : ℕ) : 2 * s = k * k" }) as string, /^example : ¬ lii_invariant 5 1 0 := by decide$/m);
});

test("the Lean behind a loop: the program, its value, the same loop over the first k elements at every state, the fold, and the invariant", () => {
  const lean = stepperLean(loopEx) as string;
  assert.match(lean, /^example : sumTo 5 = 10 := rfl$/m);
  assert.match(lean, /^def lii_loop_sumTo \(n : ℕ\) \(lii_k : ℕ\) := Id\.run do\n  let mut s := 0\n  for i in List\.take lii_k \(List\.range n\) do\n    s := s \+ i\n  let _lii_r : ℕ := s\n  return s$/m);
  assert.ok(lean.includes("example : lii_seen_sumTo 5 5 = ([0, 1, 2, 3, 4] : List ℕ) := rfl"));
  assert.ok(lean.includes("example : lii_seen_sumTo 5 6 = ([0, 1, 2, 3, 4] : List ℕ) := rfl"), "no element past the drawn ones");
  assert.ok(lean.includes("example : (fun (_ : (ℕ) → ℕ → (ℕ)) => True) lii_loop_sumTo := trivial"));
  assert.ok(lean.includes("example : (fun (_ : (ℕ) → ℕ → (List ℕ)) => True) lii_seen_sumTo := trivial"));
  for (const [k, v] of [0, 0, 1, 3, 6, 10].entries()) {
    assert.ok(lean.includes(`example : lii_loop_sumTo 5 ${k} = (${v} : ℕ) := rfl`), `state ${k}`);
    assert.ok(lean.includes(`example : (fun (n : ℕ) => List.foldl (fun s i => s + i) 0 (List.take ${k} (List.range n))) 5 = (${v} : ℕ) := rfl`), `fold ${k}`);
    assert.ok(lean.includes(`example : lii_invariant 5 ${k} ${v} := by decide`), `invariant ${k}`);
  }
  // Two variables: the state is a pair; an if-then in the body, and its fold.
  const two = stepperLean({ program: fib, call: "fib 4" }) as string;
  assert.match(two, /^example : lii_loop_fib 4 4 = \(\(3 : ℕ\), \(5 : ℕ\)\) := rfl$/m);
  assert.match(two, /^  return \(a, b\)$/m);
  assert.doesNotMatch(two, /List\.foldl/);
  // Lists of lists are written as Lean writes the type, in brackets.
  const nested = stepperLean({ program: "def f (n : ℕ) : List (List ℕ) := Id.run do\n  let mut acc := [[0]]\n  for xs in [[1], [2, 3]] do\n    acc := xs :: acc\n  return acc", call: "f 0" }) as string;
  assert.ok(nested.includes("example : (fun (_ : (ℕ) → ℕ → (List (List ℕ))) => True) lii_loop_f := trivial"));
  assert.ok(nested.includes("example : lii_seen_f 0 2 = ([[1], [2, 3]] : List (List ℕ)) := rfl"));
  // A variable that stays [] takes its type from the invariant, so the invariant is about the variable Lean has.
  const empty = stepperLean({ program: "def f (n : ℕ) : ℕ := Id.run do\n  let mut acc := []\n  let mut s := 0\n  for i in List.range n do\n    s := s + i\n    if i = 100 then acc := [i]\n  return s", call: "f 3", invariant: "(n k : ℕ) (acc : List ℕ) (s : ℕ) : acc = [] ∧ s ≤ 3" }) as string;
  assert.ok(empty.includes("example : (fun (_ : (ℕ) → ℕ → (List ℕ) × (ℕ)) => True) lii_loop_f := trivial"));
  assert.ok(empty.includes("example : lii_loop_f 3 2 = (([] : List ℕ), (1 : ℕ)) := rfl"));
  const max = stepperLean({ program: runMax, call: "runMax [3, 1, 4]" }) as string;
  assert.match(max, /^    if x > m then m := x$/m);
  assert.match(max, /List\.foldl \(fun m x => if x > m then x else m\) 0 \(List\.take 3 xs\)\) \[3, 1, 4\] = \(4 : ℕ\) := rfl$/m);
});

test("what a loop may not be: the stepper refuses, with a reason, every loop form outside its small subset", () => {
  const def = "def f (n : ℕ) : ℕ := Id.run do\n";
  const refused: [string, RegExp][] = [
    [`${def}  let mut s := 0\n  while s < n do\n    s := s + 1\n  return s`, /`while` is one of Lean's keywords, which the stepper does not run/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    if i = 3 then break\n  return s`, /`break` is one of Lean's keywords/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    return s\n  return s`, /cannot read `return s` in the loop: .*no `while`, `break`, `return` or nested loop/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    for j in List.range i do\n      s := s + j\n  return s`, /cannot read `for j in List.range i do` in the loop/],
    [`${def}  for i in List.range n do\n    s := i\n  return 0`, /starts with its state/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    n := s\n  return s`, /`n` is not one of the loop's `let mut` variables/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  for i in List.range n do\n    s := s + i\n  return s`, /cannot read `for i in List.range n do`: after its loop/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  return s\n  s := 1`, /nothing comes after `return`, and `s := 1` does/],
    [`${def}  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  return s\ntermination_by n`, /does not take `termination_by`/],
    [`${def}  let mut s := 0\n  for i in n do\n    s := s + i\n  return s`, /`for` runs over a list/],
    [`${def}  let mut n := 0\n  for i in List.range n do\n    n := n + i\n  return n`, /already an argument's name/],
    [`${def}  let mut s := 0\n  for s in List.range n do\n    s := s\n  return s`, /already the name of a variable of the loop/],
    // Lean would read `0` as a Bool here (Mathlib's), and the stepper would draw a number.
    [`${def}  let mut s := 0\n  for i in List.range n do\n    s := true\n  return 0`, /`s` holds a `ℕ` and is given `true`: a loop's variable keeps one type/],
    [`${def}  let mut s := [0]\n  for i in List.range n do\n    s := [true]\n  return 0`, /`s` holds a `List ℕ` and is given `\[true\]`/],
  ];
  for (const [program, why] of refused) {
    const r = readStepper({ program, call: "f 3" });
    assert.equal(typeof r, "string", program);
    assert.match(r as string, why, `${program}\n→ ${r}`);
  }
  // PR #108's review: a dotted name (Lean reads the body in its namespace), text after `:=` on the def line,
  // a comparison that makes a number a Bool to Lean, names the stepper's own Lean uses.
  for (const [program, why] of [
    ["def c : ℕ := 2\ndef Foo.c : ℕ := 1\ndef Foo.f (n : ℕ) : ℕ := Id.run do\n  let mut s := 0\n  for i in List.range n do\n    s := s + c\n  return s", /a loop's name has no dot/],
    ["def f (n : ℕ) : ℕ := n * 0 + 0 * let r := Id.run do\n  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  return s", /ends its first line with `:= Id.run do` and nothing else/],
    [`${def}  let mut s := 0\n  let mut t := 0\n  for i in List.range n do\n    if s = true then t := t + 1 else t := t + 2\n  return t`, /`=` compares `0` with `true`, values of two types/],
    ["def f (lii_k : ℕ) : ℕ := Id.run do\n  let mut s := 0\n  for i in List.range lii_k do\n    s := s + i\n  return s", /kept for the Lean the stepper writes/],
    [`${def}  let mut lii_k := 0\n  for i in List.range n do\n    lii_k := i\n  return lii_k`, /kept for the Lean the stepper writes/],
    [`${def}  let mut _lii_r := 0\n  for i in List.range n do\n    _lii_r := i\n  return _lii_r`, /kept for the Lean the stepper writes/],
  ] as const) {
    const r = readStepper({ program, call: String(program).includes("Foo.f") ? "Foo.f 3" : "f 3" });
    assert.match(String(r), why, program);
  }
  // A dotted name whose first part is a local: field notation to Lean, not the program's `xs.tail`.
  assert.match(readStepper({ program: "def xs.tail : List ℕ := [7]\ndef f (xs : List ℕ) : ℕ := Id.run do\n  let mut s := 0\n  for x in xs.tail do\n    s := s + 0\n  return s", call: "f [1, 2, 3]" }) as string, /Lean reads it as `tail` applied to the local `xs`/);
  // A loop run twice in one call (its own argument): one run is stepped through.
  assert.match(readStepper({ ...loopEx, call: "sumTo (sumTo 4)" }) as string, /runs the loop more than once/);
  // `for _ in`, Lean's usual form, is read; `_` names nothing in the body.
  assert.equal((read({ program: `${def}  let mut s := 0\n  for _ in List.range n do\n    s := s + 2\n  return s`, call: "f 3" }).trace.value), 6);
  // The invariant's types are the state's.
  assert.match(readStepper({ ...loopEx, invariant: "(n k : ℕ) (s : Bool) : s = s" }) as string, /`s` is a `Bool`, and holds `0`/);
  // Too many passes to draw.
  assert.match(readStepper({ ...loopEx, call: "sumTo 41" }) as string, /more than the 40/);
  // The invariant: a loop's only, its variables the arguments, k and the state.
  assert.match(readStepper({ ...loopEx, invariant: "(n s : ℕ) : s ≥ 0" }) as string, /needs 3: `sumTo`'s arguments, the passes done, then the loop's variables \(as `n k s`\)/);
  assert.match(readStepper({ program: "def g : ℕ → ℕ\n  | n => n", call: "g 1", invariant: "(n k : ℕ) : k ≥ 0" }) as string, /not a loop/);
  // No induction proof beside a loop, and a loop is stepped through on its own.
  assert.match(readStepper({ ...loopEx, property: "(n : ℕ) : sumTo n ≥ 0", proof: "induction n with\n| zero => simp\n| succ n ih => simp" }) as string, /not a loop's passes/);
  assert.match(readStepper({ program: `${String(loopEx.program)}\n\ndef twice (n : ℕ) : ℕ := sumTo n + sumTo n`, call: "twice 3", follow: ["twice", "sumTo"] }) as string, /stepped through on its own/);
  // A loop not followed runs unseen inside a call that is.
  const inside = readStepper({ program: `${String(loopEx.program)}\n\ndef twice (n : ℕ) : ℕ := sumTo n + sumTo n`, call: "twice 4" });
  assert.equal(typeof inside === "string" ? inside : inside.trace.value, 12);
});
