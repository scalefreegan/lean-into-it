import assert from "node:assert/strict";
import fs from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { after, before, test } from "node:test";
import { attemptCount, attemptsFor, ensureLearner, recordHint, solvedFor } from "../../scripts/db/progress.ts";
import { freshDb } from "../../scripts/tests/testdb.mjs";
import { authorRepo, LESSON_FILE, withExercise } from "../../scripts/tests/authorrepo.mjs";
import type { CheckReply, CheckRequest, PlaygroundReply, LeanStatus } from "../shared/wire.ts";
import type { Exercise } from "../shared/content.ts";
import { UNCHANGED, around, explain, placeOf, searchFound, whatIsLeft } from "../shared/explain.ts";
import { goalsText, sameGoals, unsolvedGoals, type Goal } from "../shared/goals.ts";
import { LAB_FIRST_LINE, labSource, TACTIC_EXAMPLES } from "../shared/lab.ts";
import { EXERCISES } from "../shared/registry.ts";
import { obtainLine } from "../shared/moves.ts";
import { assemble, axiomsOf, bracketOf, commandInBody, commandsOf, commandsSource, judge, leftBrackets, ranUnnamed, replayOf, standInsFor, toBody, usesOf } from "../shared/proof.ts";
import { buildMap, type ProofMap } from "../shared/proofmap.ts";
import { replay } from "./boardreplay.ts";
import { checkExercise, gapPlaces, handleCheck, handleGallery, handleLean, handlePlayground, leanError } from "./check.ts";
import { checkSolution, checkWithLean } from "./contentcheck.ts";
import { setDb, type Db } from "./db.ts";
import { LeanTimeout, LeanUnavailable, leanProblem, leanServer, tutorLean, type LeanServer } from "./lean/lsp.ts";
import { loadContent, trueFalseOf } from "./loader.ts";
import { documentedLesson } from "./doclesson.ts";
import type { HttpError } from "./sse.ts";
import { acceptedPart, handleTutor, lineProblem, setAgent } from "./tutor.ts";
import type { TutorReply } from "../shared/wire.ts";

// The tests that need a real Lean: they start `lake serve` in lean/ and
// check real proofs, so the first one waits for Mathlib to load (tens of
// seconds). Skipped, loudly, where Lean is not installed
// (`npm run lean:setup`). The database is an in-process PGlite.

const problem = leanProblem();
const skip = problem ? `Lean is not installed: ${problem}` : false;
if (skip) console.warn(`[lean.test] SKIPPED, nothing here was checked. ${skip}`);

const content = loadContent(path.resolve(import.meta.dirname, "../../content"));
const lesson = content.lessons.find((l) => l.id === "logic-1-if-then")!;
const exercise = (id: string) => lesson.exercises.find((e) => e.id === id)!;

let db: Db;
let closeDb: () => Promise<void>;
let query: (text: string, params?: unknown[]) => Promise<unknown[]>;

before(async () => {
  const fresh = await freshDb();
  db = fresh.db;
  query = fresh.query;
  closeDb = fresh.close;
  setDb(db);
});

after(async () => {
  leanServer().stop();
  tutorLean().close();
  setDb(null);
  await closeDb();
});

/** Call a handler as the dev server would, minus HTTP. */
async function call<T>(handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>, body: unknown): Promise<{ status: number; reply: T }> {
  const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: "POST", headers: {}, url: "/" }) as unknown as IncomingMessage;
  let status = 0;
  let text = "";
  const res = {
    writeHead(code: number) {
      status = code;
      return this;
    },
    end(chunk?: string) {
      text = chunk ?? "";
    },
    // A reply the browser waits for to the end: it never closes early.
    on() {
      return this;
    },
  } as unknown as ServerResponse;
  await handler(req, res);
  return { status, reply: JSON.parse(text) as T };
}

const post = (body: Partial<CheckRequest>) => call<CheckReply>(handleCheck, body);

test("every Famous Proofs entry is a proof Lean accepts, its map draws every line and ends done, and /api/gallery records nothing", { skip }, async () => {
  const gallery = content.gallery ?? [];
  assert.ok(gallery.length >= 5, `${gallery.length} entries`);
  const attempts = async () => Number(((await query("select count(*) as n from attempts")) as { n: number | string }[])[0].n);
  const before = await attempts();
  for (const entry of gallery) {
    const { status, reply } = await call<CheckReply>(handleGallery, { id: entry.id });
    assert.equal(status, 200, entry.id);
    assert.equal(reply.solved, true, `${entry.id}: ${JSON.stringify(reply.diagnostics)}`);
    assert.deepEqual(reply.diagnostics.filter((d) => /deprecated/.test(d.message)), [], `${entry.id}: no deprecated name`);
    assert.ok(reply.map, entry.id);
    const map = buildMap(reply.map.start, reply.map.steps);
    // Each line of Lean is a move on the map, or the head of a block whose goals it made.
    const lines = entry.solution.split("\n").length;
    const drawn = new Set(map.nodes.flatMap((n) => (n.kind === "move" ? [n.line] : [])));
    assert.ok(drawn.has(lines - 1), `${entry.id}: the last line is on the map`);
    assert.deepEqual(map.nodes.filter((n) => n.kind === "goal" && n.state !== "done").map((n) => n.label), [], `${entry.id}: every goal done`);
  }
  // The goals after a line, for the sentence beside it.
  const odd = await call<CheckReply>(handleGallery, { id: "sum-of-odd-numbers", cursor: { line: 3, character: 32 } });
  assert.equal(odd.reply.cursorGoals?.[0].target, "k ^ 2 + (2 * k + 1) = (k + 1) ^ 2");
  assert.equal(await attempts(), before, "nothing recorded");
  await assert.rejects(call(handleGallery, { id: "no-such-proof" }), /no such proof/);
  await assert.rejects(call(handleGallery, {}), /required/);
});

test("obtain's patterns for exactly one, ∩, ∪ and False are ones Lean accepts, with the parts named as the board names them", { skip }, async () => {
  const cases: [string, string, string][] = [
    ["(P : ℕ → Prop) (h : ∃! n, P n) : ∃ n, P n", "obtain ⟨n, hn, huniq⟩ := h", "exact ⟨n, hn⟩"],
    ["(A B : Set ℕ) (x : ℕ) (h : x ∈ A ∩ B) : x ∈ B", "obtain ⟨hA, hB⟩ := h", "exact hB"],
    ["(A B : Set ℕ) (x : ℕ) (h : x ∈ A ∪ B) : x ∈ B ∪ A", "obtain hA | hB := h", "· exact Or.inr hA\n· exact Or.inl hB"],
    ["(A B C : Set ℕ) (x : ℕ) (h : x ∈ A ∩ B ∪ C) : x ∈ A ∪ C", "obtain h1 | hC := h", "· exact Or.inl h1.1\n· exact Or.inr hC"],
    ["(P : Prop) (h : False) : P", "obtain ⟨⟩ := h", ""],
  ];
  for (const [statement, want, rest] of cases) {
    const e = { ...exercise("use-it"), statement, forbid: [] };
    const start = await checkExercise(leanServer(), e, "");
    const line = obtainLine(start.goals[0], "h");
    assert.equal(line, want, statement);
    // What the cards show after it: no function applied to an argument (DISPLAY in proof.ts).
    const after = await checkExercise(leanServer(), e, line);
    for (const g of after.goals) {
      for (const h of g.hypotheses) assert.doesNotMatch(h.type, /\(fun /, `${statement}: ${h.names.join(" ")} : ${h.type}`);
      assert.doesNotMatch(g.target, /\(fun /, `${statement}: ⊢ ${g.target}`);
    }
    const done = await checkExercise(leanServer(), e, rest ? `${line}\n${rest}` : line);
    assert.ok(done.solved, `${statement}: ${done.error?.message ?? JSON.stringify(done.goals.map((g) => g.target))}`);
  }
});

test("a switched-off tactic that runs out Lean's time is still named as switched off", async () => {
  const slow = { check: () => Promise.reject(new LeanTimeout("Lean took longer than 20 seconds on this and gave up.")) } as unknown as LeanServer;
  const guarded = { ...exercise("use-it"), forbid: ["tauto"] };
  const reply = await checkExercise(slow, guarded, "try?");
  assert.deepEqual([reply.solved, reply.forbidden, reply.error, reply.goals], [false, ["try?"], null, []]);
  // Anything else that runs out of time is reported as that,
  await assert.rejects(checkExercise(slow, guarded, "exact hPQ hP"), LeanTimeout);
  // and so is every other failure of Lean, switched-off tactic or not.
  const down = { check: () => Promise.reject(new LeanUnavailable("Lean is stopped.")) } as unknown as LeanServer;
  await assert.rejects(checkExercise(down, guarded, "try?"), /Lean is stopped/);
});

test("refusals a learner can reach on the board get a plain sentence, from Lean's real message", { skip }, async () => {
  const find = (lessonId: string, id: string) => content.lessons.find((l) => l.id === lessonId)!.exercises.find((e) => e.id === id)!;
  const cases: [string, string, string, RegExp][] = [
    ["logic-1-there-exists", "pass-it-on", "obtain ⟨h1, h2⟩ := hPQ", /^hPQ says “∀ \(n : ℕ\), P n → Q n”, which has no parts/],
    ["logic-1-there-exists", "a-square", "use -7", /no negative numbers/],
    ["logic-1-there-exists", "a-square", "use 2.5", /decimal point/],
    ["logic-1-there-exists", "from-a-fact", "use h4", /^h4 is a fact/],
    ["logic-1-iff", "forwards", "apply h", /Take it apart with obtain first/],
    ["logic-1-not", "anything", "apply hnP", /hnP ends in “False”, but the goal is “Q”/],
    ["logic-1-or", "go-left", "exact hP", /hP says “P”, but the goal is “P ∨ Q”/],
    ["logic-1-and", "prove-both", "left", /^left chooses a side/],
    ["logic-1-and", "take-apart", "obtain ⟨h1, h2⟩ := h\nobtain ⟨h3, h4⟩ := h1", /^h1 says “P”, which has no parts/],
    ["logic-1-not", "at-once", "exfalso\ncontradiction\ncontradiction", /already finished/],
  ];
  for (const [lessonId, id, body, plain] of cases) {
    const reply = await checkExercise(leanServer(), find(lessonId, id), body);
    assert.ok(reply.error, `${id}: "${body}" should be refused`);
    assert.match(explain(reply.error.message) ?? "(no plain sentence)", plain, `${id}: ${reply.error.message}`);
  }
});

test("Level 3's refusals get a true sentence, from Lean's real message", { skip }, async () => {
  const find = (lessonId: string, id: string) => content.lessons.find((l) => l.id === lessonId)!.exercises.find((e) => e.id === id)!;
  const cases: [string, string, string, RegExp][] = [
    ["math-3-real-numbers", "halves", "rfl", /^Lean cannot work/],
    ["math-3-real-numbers", "halves", "decide", /a real number cannot be computed with/],
    ["math-3-identities", "with-a-fact", "ring", /^ring could not prove this.*does not read/],
    ["math-3-equations", "solve", "ring", /^ring could not prove this/],
    ["math-3-inequalities", "times-nonneg", "linarith", /a product of two letters/],
    ["math-3-inequalities", "between", "linarith", /^linarith found no comparison to prove/],
    ["math-3-inequalities", "a-square", "linarith", /a product of two letters/],
    ["math-3-inequalities", "from-the-square", "positivity", /^positivity proves goals of the form/],
    ["math-3-absolute-value", "never-negative", "linarith", /so are \|x\| and f\(x\)/],
    ["math-3-calc", "side-by-side", "linarith", /a product of two letters/],
    ["math-3-calc", "two-links", "calc a ≤ b := h1\n  _ ≥ a := h1", /a “≤” link and then a “≥” link/],
    ["math-3-functions", "increasing", "rw [hf]", /^rw found no “f \?x” it can replace.*intro/],
    ["math-3-functions", "increasing", "linarith", /^linarith found no comparison to prove/],
    ["math-3-functions", "increasing-twice", "intro x\nintro y\nintro h\ngcongr", /a function that is not known to be increasing/],
  ];
  for (const [lessonId, id, body, plain] of cases) {
    const reply = await checkExercise(leanServer(), find(lessonId, id), body);
    assert.ok(reply.error, `${id}: "${body}" should be refused`);
    assert.match(explain(reply.error.message) ?? "(no plain sentence)", plain, `${id}: ${reply.error.message}`);
  }
});

test("Level 4's refusals of show, change and omega get a true sentence, from Lean's real message", { skip }, async () => {
  const find = (lessonId: string, id: string) => content.lessons.find((l) => l.id === lessonId)!.exercises.find((e) => e.id === id)!;
  const cases: [string, string, string, RegExp][] = [
    ["lean-4-sets-are-predicates", "five-is-in", "show 5 > 3", /^show restates the goal .* “5 > 3” is not “5 ∈ \{n \| n > 2\}” by definition/],
    ["lean-4-sets-are-predicates", "one-more", "change a > 3 at ha", /^change restates the goal, or the fact after at, .* “a > 3” is not “a ∈ \{n \| n > 2\}” by definition/],
    ["lean-4-sets-are-predicates", "five-is-in", "omega", /set membership has to be written as its property first/],
    ["lean-4-sets-are-predicates", "one-more", "omega", /set membership has to be written as its property first/],
    ["lean-4-sets-are-predicates", "one-more", "change a > 2 at ha\nomega", /set membership has to be written as its property first/],
    ["math-4-injective-surjective", "succ-injective", "intro a b h\nomega", /does not look inside a function/],
  ];
  // Where there is no set, the membership advice is not given (Level 2's Even, Level 4's functions).
  const noSet: [string, string, string][] = [
    ["math-2-divisibility", "next-even", "omega"],
    ["math-4-injective-surjective", "succ-injective", "intro a b h\nomega"],
  ];
  for (const [lessonId, id, body, plain] of cases) {
    const reply = await checkExercise(leanServer(), find(lessonId, id), body);
    assert.ok(reply.error, `${id}: "${body}" should be refused`);
    assert.match(explain(reply.error.message, around(find(lessonId, id).statement, reply.goals)) ?? "(no plain sentence)", plain, `${id}: ${reply.error.message}`);
  }
  // A typed proof passes the goals at the caret (TypedProof.tsx); after an
  // omega refused on the last line Lean has none there, and the statement,
  // a ⊆ between two sets given by their property, has no ∈ in it.
  {
    const ex = find("lean-4-sets-are-predicates", "sixes-in-threes");
    const reply = await checkExercise(leanServer(), ex, "intro n hn\nomega", { line: 1, character: 5 });
    assert.ok(reply.error, "sixes-in-threes: omega should be refused");
    const said = explain(reply.error.message, around(ex.statement, reply.cursorGoals ?? reply.goals)) ?? "(no plain sentence)";
    assert.match(said, /set membership has to be written as its property first/, said);
  }
  for (const [lessonId, id, body] of noSet) {
    const reply = await checkExercise(leanServer(), find(lessonId, id), body);
    assert.ok(reply.error, `${id}: "${body}" should be refused`);
    const said = explain(reply.error.message, around(find(lessonId, id).statement, reply.goals)) ?? "(no plain sentence)";
    assert.match(said, /^omega /, `${id}: ${reply.error.message}`);
    assert.doesNotMatch(said, /set membership/, `${id}: ${said}`);
  }
});

test("the script aesop? proposes is accepted in its place, and one it could not finish is told apart (lii-0lr)", { skip }, async () => {
  const exercise = { ...content.lessons.flatMap((l) => l.exercises).find((e) => e.id === "next-even")!, forbid: [] };
  const check = (statement: string, body: string) => checkExercise(leanServer(), { ...exercise, statement }, body);
  const either = "(p q r : Prop) (h : p ∧ q ∨ r) : (p ∨ r) ∧ (q ∨ r)";
  const subset = "(X : Type) (A B C : Set X) (h : A ⊆ B) : A ∩ C ⊆ B ∩ C";
  // A script of cases, one of several steps, and each where the search shares its line.
  for (const [statement, body] of [
    [either, "aesop?"],
    [subset, "intro x hx\naesop?"],
    [subset, "intro x hx; aesop?"],
    ["(p : ℕ → Prop) (h : ∃ x, p x ∧ x > 3) : (∃ y, p y) ∧ (∃ z, p z)", "constructor <;> -- both\n  aesop?"],
  ]) {
    const found = searchFound(body, (await check(statement, body)).diagnostics);
    assert.ok(found && found.script.includes("\n") && !found.short && !found.differs, `${body}: ${JSON.stringify(found)}`);
    const margin = " ".repeat(body.length - (body.lastIndexOf("\n") + 1) - "aesop?".length);
    const back = body.replace("aesop?", () => found.script.replaceAll("\n", `\n${margin}`));
    const reply = await check(statement, back);
    assert.ok(reply.solved, `${back}\n${reply.error?.message}`);
  }
  const found = async (statement: string, body: string) => searchFound(body, (await check(statement, body)).diagnostics);
  assert.equal((await found("(p q : Prop) (h : p ∧ q) (n : ℕ) : q ∧ n * n = n ^ 2 + 1", "aesop?"))?.short, true);
  assert.equal((await found("(p q r : Prop) (h : p ∧ q ∨ r) : (r ∨ p) ∧ (q ∨ r)", "constructor <;> aesop?"))?.differs, true);
  assert.equal((await found("(a b c d : ℕ) (h : a ≤ b) (k : c ∣ d) (hd : 0 < d) : a < b + 1 ∧ c ≤ d", "constructor <;> apply?"))?.differs, true);
  assert.equal((await found("(a b : ℕ) (h : a ≤ b) : a < b + 1", "apply?"))?.differs, false);
});

test("a move that fails with another one's message gets its own plain words, from Lean's real message and place (lii-0lv.1.10)", { skip }, async () => {
  const eventually = "(p q : ℕ → Prop) (h1 : ∀ᶠ n in Filter.atTop, p n) (hp : ∀ n, p n) (hh : ∃ N, ∀ n ≥ N, p n) (hq : ∀ n, p n → q n) : ∀ᶠ n in Filter.atTop, q n";
  const choice = "(P : ℝ → ℝ → Prop) (h : ∀ x, ∃ y, P x y) : ∃ g : ℝ → ℝ, ∀ x, P x (g x)";
  const limit = "(a : ℕ → ℝ) (L : ℝ) (ha : ∀ ε > 0, ∃ N, ∀ n ≥ N, |a n - L| < ε) : ∀ᶠ n in Filter.atTop, |a n - L| < 1";
  const real = "(a b : ℝ) (h : a < b) : a < b";
  const cases: [string, string, RegExp[]][] = [
    [real, "rify at h", [/^rify .* nothing to restate in h\./]],
    [real, "simp at h", [/^simp found nothing .* makes h simpler/]],
    [choice, "choose g hg h", [/^To say which fact to use/]],
    [choice, "choose g using h", [/^choose needs at least two names/]],
    [choice, "intro x", [/^There is nothing to assume here/]],
    [choice, "choose g hg z using h", [/more names than it has parts/]],
    [eventually, "filter_upwards [hp] with n hn\nrw [hn]", [/hp says .* a “for all”/, /^This comes from the filter_upwards line/]],
    [eventually, "filter_upwards [hh] with n hn\nexact hq n hn", [/Put Filter\.eventually_atTop\.mpr hh there/]],
    [eventually, "filter_upwards [h1] with n hn\nhave := Set.mem_of_mem_inter_left hn\nexact hq n hn", [/^In Set\.mem_of_mem_inter_left hn, hn says “p n”/]],
    [limit, "filter_upwards [ha] with n hn\nexact hn", [/Filter\.eventually_atTop\.mpr \(ha 1 one_pos\) is/, /^This comes from the filter_upwards line/]],
    [eventually, "filter_upwards [h1] with n hn hm", [/^There is nothing left for this name/]],
    [real, "filter_upwards with n", [/This goal is not an “eventually”/]],
  ];
  const exercise = { ...content.lessons.flatMap((l) => l.exercises).find((e) => e.id === "next-even")!, forbid: [] };
  for (const [statement, body, plain] of cases) {
    const reply = await checkExercise(leanServer(), { ...exercise, statement }, body);
    const said = reply.diagnostics.filter((d) => d.severity === "error" && d.line !== null).map((d) => explain(d.message, around(statement, reply.goals), placeOf(body, d)) ?? d.message);
    assert.equal(said.length, plain.length, `${body}: ${said.join(" | ")}`);
    plain.forEach((p, i) => assert.match(said[i], p, body));
  }
  // What the sentences for "∃ N, ∀ n ≥ N" and "∀ ε > 0, ∃ N, …" say to write is accepted.
  for (const [statement, body] of [
    [eventually, "filter_upwards [Filter.eventually_atTop.mpr hh] with n hn\nexact hq n hn"],
    [limit, "filter_upwards [Filter.eventually_atTop.mpr (ha 1 one_pos)] with n hn\nexact hn"],
  ]) {
    const fixed = await checkExercise(leanServer(), { ...exercise, statement }, body);
    assert.ok(fixed.solved, fixed.error?.message);
  }
});

test("a calc chain that proves ≤ where < is wanted is told so, from Lean's real message", { skip }, async () => {
  const twoLinks = content.lessons.find((l) => l.id === "math-3-calc")!.exercises.find((e) => e.id === "two-links")!;
  const unsolved = async (body: string) => {
    const reply = await checkExercise(leanServer(), twoLinks, body);
    assert.equal(reply.solved, false, body);
    return reply.diagnostics.find((d) => d.severity === "error" && /^unsolved goals/.test(d.message))!.message;
  };
  // Both links ≤: Lean adds "c < c" and leaves it.
  assert.match(whatIsLeft(await unsolved("calc a ≤ b := h1\n  _ ≤ c := le_of_lt h2")) ?? "(nothing said)", /^This chain gets to c, but none of its links is strict, so it proves less than the goal’s “<”/);
  // A chain that stops at b leaves "b < c", a link still to write: nothing particular said.
  assert.equal(whatIsLeft(await unsolved("calc a ≤ b := h1")), null);
});

test("a ring that did not finish is refused; a ring that finished the long way is not", { skip }, async () => {
  const find = (lessonId: string, id: string) => content.lessons.find((l) => l.id === lessonId)!.exercises.find((e) => e.id === id)!;
  // Lean raises no error for a ring that leaves its goal open, only a note:
  // the board would have shown the rewritten goal as progress.
  const identity = find("math-3-identities", "square-of-a-sum");
  const stuck = await checkExercise(leanServer(), { ...identity, statement: "(a b : ℝ) : (a + b) ^ 2 = a ^ 2 + b ^ 2" }, "ring");
  assert.equal(stuck.solved, false);
  assert.equal(stuck.error?.line, 0);
  assert.equal(stuck.error?.message, "The `ring` tactic failed to close the goal.");

  // Inside |…| ring closes the goal by its second method and prints the
  // same note. That line is right, and is never called wrong.
  const triangle = find("math-3-absolute-value", "triangle");
  const link = "calc |a - c| = |(a - b) + (b - c)| := by ring";
  const first = await checkExercise(leanServer(), triangle, link);
  assert.equal(first.solved, false);
  assert.equal(first.error, null, "the first link alone is unfinished, not wrong");
  const whole = await checkExercise(leanServer(), triangle, `${link}\n  _ ≤ |a - b| + |b - c| := abs_add_le (a - b) (b - c)`);
  assert.equal(whole.solved, true);
  const second = await checkExercise(leanServer(), triangle, `${link}\n  _ ≤ |a - b| + |b - c| := by gcongr`);
  assert.equal(second.error?.line, 1, "the wrong line is the second, not the ring on the first");

  // Two goals, the first closed by ring's second method: one goal fewer is not a failure.
  const two = { ...identity, statement: "(a b : ℝ) : |a + b| = |b + a| ∧ a * b = b * a" };
  const half = await checkExercise(leanServer(), two, "constructor\nring");
  assert.equal(half.error, null);
  assert.deepEqual(half.goals.map((g) => g.target), ["a * b = b * a"]);
  assert.equal((await checkExercise(leanServer(), two, "constructor\nring\nring")).solved, true);
  // And a ring that fails in a nested `by` is blamed on its own line.
  const nested = await checkExercise(leanServer(), { ...identity, statement: "(x y : ℝ) (h : x = y) : x = y" }, "have h2 : x * 1 = y + 1 := by ring\nexact h");
  assert.equal(nested.error?.line, 0);
  assert.match(nested.error?.message ?? "", /ring. tactic failed/);
  // A bullet proof with its second case never started: no goal at the end of
  // the body, but Lean's "unsolved goals" error names the one still open.
  const bullets = await checkExercise(leanServer(), { ...identity, statement: "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q" }, "constructor\n· exact hP");
  assert.equal(bullets.solved, false);
  assert.deepEqual(bullets.goals, []);
  const open = unsolvedGoals(bullets.diagnostics);
  assert.deepEqual(open.map((g) => [g.caseName, g.target]), [["right", "Q"]]);
  assert.ok(open[0].hypotheses.some((h) => h.names.includes("hQ")));
});

test("try? and the other one-line ways round a by-hand exercise are switched off", { skip }, async () => {
  const find = (lessonId: string, id: string) => content.lessons.find((l) => l.id === lessonId)!.exercises.find((e) => e.id === id)!;
  const cases: [string, string, string[]][] = [
    ["math-3-real-numbers", "a-rule-by-name", ["try?", "ring1_nf", "field", "grobner", "algebra", "group"]],
    ["math-3-identities", "by-hand", ["try?", "ring1_nf", "field", "grobner", "algebra", "group"]],
    ["math-3-inequalities", "both-steps", ["try?"]],
    ["math-3-calc", "it-grows", ["try?", "field_simp\nexact h"]],
    ["math-3-absolute-value", "triangle", ["try?", "simpa [Real.norm_eq_abs] using norm_sub_le_norm_sub_add_norm_sub a b c"]],
  ];
  for (const [lessonId, id, bodies] of cases) {
    for (const body of bodies) {
      const reply = await checkExercise(leanServer(), find(lessonId, id), body);
      assert.equal(reply.solved, false, `${id}: ${body}`);
      assert.ok(reply.forbidden.length > 0, `${id}: "${body}" should be named as switched off`);
    }
  }
});

test("an empty proof is not solved, and Lean reports the opening goal", { skip }, async () => {
  const reply = await checkExercise(leanServer(), exercise("use-it"), "");
  assert.equal(reply.solved, false);
  assert.equal(reply.error, null);
  assert.equal(reply.goals.length, 1);
  assert.equal(reply.goals[0].target, "Q");
  assert.deepEqual(
    reply.goals[0].hypotheses.map((h) => `${h.names.join(" ")} : ${h.type}`),
    ["P Q : Prop", "hP : P", "hPQ : P → Q"],
  );
});

test("the goals come as Lean's data: each hypothesis one card with its names, and what the last step changed", { skip }, async () => {
  const at = (statement: string, body: string) => checkExercise(leanServer(), { ...exercise("use-it"), id: "structured", statement, solution: "", forbid: [] }, body);
  const cards = (g: Goal) => g.hypotheses.map((h) => `${h.names.join(" ")} : ${h.type}${h.value ? ` := ${h.value}` : ""}${h.inserted ? " (new)" : ""}`);

  // An implication: intro adds the assumption, marked new.
  const intro = await at("(P Q : Prop) (hPQ : P → Q) : P → Q", "intro hP");
  assert.deepEqual(cards(intro.goals[0]), ["P Q : Prop", "hPQ : P → Q", "hP : P (new)"]);
  assert.equal(intro.goals[0].target, "Q");
  assert.ok(intro.goals[0].targetTagged, "the target as tagged text");
  // The same state reached by other steps carries other marks, and is still the same state (the board's "no further").
  const round = await at("(P Q : Prop) (hPQ : P → Q) : P → Q", "intro hP\nhave h2 := hP\nclear h2");
  assert.notDeepEqual(round.goals, intro.goals, "other marks");
  assert.ok(sameGoals(round.goals, intro.goals));
  assert.ok(!sameGoals((await at("(P Q : Prop) (hPQ : P → Q) : P → Q", "intro hP\nclear hPQ")).goals, intro.goals));

  // A conjunction split into two named goals, each target marked as changed.
  const split = await at("(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q", "constructor");
  assert.deepEqual(split.goals.map((g) => [g.caseName, g.target]), [["left", "P"], ["right", "Q"]]);
  assert.match(JSON.stringify(split.goals[0].targetTagged), /"diff":"wasChanged"/);

  // An induction: its named cases, and the names Lean made up, which no line can write.
  const ind = await at("(n : ℕ) : 0 + n = n", "induction n");
  assert.deepEqual(ind.goals.map((g) => g.caseName), ["zero", "succ"]);
  const made = ind.goals[1].hypotheses.filter((h) => h.inaccessible);
  assert.equal(made.length, 2, JSON.stringify(ind.goals[1].hypotheses.map((h) => h.names)));
  assert.ok(made.every((h) => h.inserted));

  // Grouped binders, a type Lean prints over several lines, and a let-value: one card each.
  const long = Array(28).fill("a").join(" + ");
  const lets = await at(`(a b : ℕ) (h : a = b ∧ b = a ∧ ${long} = ${Array(24).fill("b").join(" + ")}) : True`, "let x : ℕ := 5");
  assert.deepEqual(lets.goals[0].hypotheses.map((h) => h.names), [["a", "b"], ["h"], ["x"]]);
  assert.match(lets.goals[0].hypotheses[1].type, /\n/, "printed over several lines");
  assert.equal(lets.goals[0].hypotheses[2].value, "5");

  // What the last step took away is listed apart, not as a fact.
  const got = await at("(P Q : Prop) (h : P ∧ Q) : Q", "obtain ⟨hp, hq⟩ := h");
  assert.deepEqual(cards(got.goals[0]), ["P Q : Prop", "hp : P (new)", "hq : Q (new)"]);
  assert.deepEqual(got.goals[0].gone?.map((h) => h.names), [["h"]]);
});

test("the proof map from Lean's goals around each line: apply then exact, and a split with one branch closed", { skip }, async () => {
  const mapOf = async (statement: string, body: string) => {
    const r = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement, solution: "", forbid: [] }, body, undefined, true);
    assert.ok(r.map, "a map was asked for");
    return buildMap(r.map.start, r.map.steps, r.map.accepted);
  };
  const arrowsOf = (m: ProofMap) => m.edges.map((e) => `${m.nodes.find((n) => n.id === e.from)?.label} -${e.kind}-> ${m.nodes.find((n) => n.id === e.to)?.label}`);
  const shown = (m: ProofMap) => m.nodes.map((n) => `${n.kind} ${n.label}${n.state ? ` (${n.state})` : ""}${n.line !== null ? ` @${n.line}` : ""}`);

  const one = await mapOf("(P Q : Prop) (hP : P) (hPQ : P → Q) : Q", "apply hPQ\nexact hP");
  assert.deepEqual(shown(one), ["fact hP : P", "fact hPQ : P → Q", "goal ⊢ Q (done)", "move apply hPQ @0", "goal ⊢ P (done) @0", "move exact hP (closes) @1"]);
  assert.equal(one.edges.length, 5);

  // Half done: the other branch is still open, and the map says so.
  const split = await mapOf("(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q", "constructor\n· exact hP");
  assert.deepEqual(
    split.nodes.filter((n) => n.kind === "goal").map((n) => `${n.label} (${n.state}) col ${n.col}`),
    ["⊢ P ∧ Q (worked) col 0", "left: ⊢ P (done) col 0", "right: ⊢ Q (open) col 1"],
  );

  // A line Lean refuses ends the map before it; editing it away brings the rest back.
  const wrong = await mapOf("(P Q : Prop) (hP : P) (hPQ : P → Q) : Q", "apply hPQ\nexact hPQ");
  assert.deepEqual(wrong.nodes.filter((n) => n.kind === "move").map((n) => n.label), ["apply hPQ"]);
  assert.equal(wrong.nodes.find((n) => n.label === "⊢ P")?.state, "open");

  // A step over several lines: the cases inside the block, made by the line that opened it.
  const ind = await mapOf("(n : ℕ) : 0 + n = n", "induction n with\n| zero => rfl\n| succ k ih => omega");
  assert.deepEqual(
    ind.nodes.filter((n) => n.kind === "goal").map((n) => `${n.label} (${n.state}) col ${n.col}`),
    ["⊢ 0 + n = n (done) col 0", "⊢ 0 + 0 = 0 (done) col 0", "⊢ 0 + (k + 1) = k + 1 (done) col 1"],
  );
  // With a case missing, Lean refuses the head; the case written is drawn, and the whole is not done.
  const half = await mapOf("(n : ℕ) : 0 + n = n", "induction n with\n| zero => rfl");
  assert.deepEqual(half.nodes.filter((n) => n.kind === "goal").map((n) => n.state), ["worked", "done"]);
  // have … := by: its own goal, and the rest of the proof with the new fact, both made by the have.
  const have = await mapOf("(P Q : Prop) (hP : P) (hPQ : P → Q) : Q", "have hQ : Q := by\n  apply hPQ\n  exact hP\nexact hQ");
  assert.ok(arrowsOf(have).includes("have hQ : Q := by -makes-> hQ : Q"), arrowsOf(have).join("; "));
  assert.ok(have.nodes.filter((n) => n.kind === "goal").every((n) => n.state === "done"));

  // Lean leaves no goal after a search that found no finished line, nor after a
  // `sorry`: neither is done, and the branch that was proved still is.
  const states = (m: ProofMap) => m.nodes.filter((n) => n.kind !== "fact").map((n) => `${n.label} ${n.state ?? "-"}`);
  const idea = "(f : ℕ → ℕ) (h : ∀ n, f n < f (n + 1)) (n : ℕ) (P : Prop) (hP : P) : n ≤ f n ∧ P";
  assert.deepEqual(states(await mapOf(idea, "constructor\n· apply?\n· exact hP")), ["⊢ n ≤ f n ∧ P worked", "constructor -", "left: ⊢ n ≤ f n worked", "right: ⊢ P done", "apply? -", "exact hP closes"]);
  const pq = "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q";
  assert.deepEqual(states(await mapOf(pq, "constructor\n· sorry\n· exact hQ")), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "sorry -", "exact hQ closes"]);
  assert.deepEqual(states(await mapOf(pq, "exact ⟨hP,\n  sorry⟩")), ["⊢ P ∧ Q worked", "exact ⟨hP, -"]);
  assert.deepEqual(states(await mapOf(pq, "constructor\n· exact id (\n    by sorry)\n· exact hQ")), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "exact id ( -", "exact hQ closes"]);
  assert.deepEqual(states(await mapOf(pq, "constructor\n· exact hP\n· have k : Q :=\n    sorry\n  exact k")), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q worked", "exact hP closes", "have k : Q := -", "⊢ Q done", "exact k closes"]);
  // Written no further in than its step; and in a case after one that was proved.
  assert.deepEqual(states(await mapOf(pq, "constructor\n· exact hP\n· exact id <|\n  sorry")), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q worked", "exact hP closes", "exact id <| -"]);
  const all = "(P : ℕ → Prop) (h0 : P 0) (hs : ∀ n, P n → P (n + 1)) (n : ℕ) : P n";
  assert.deepEqual(states(await mapOf(all, "induction n with\n| zero => exact h0\n| succ k ih =>\n  sorry")).filter((s) => /P 0|zero|P \(k|sorry/.test(s)), ["⊢ P 0 done", "| zero => exact h0 closes", "⊢ P (k + 1) worked", "sorry -"]);
  const chain = "(P : Prop) (hP : P) (a b c : ℕ) (h1 : a = b) (h2 : b = c) : P ∧ a = c";
  const calc = states(await mapOf(chain, "constructor\n· exact hP\n· calc\n    a = b := h1\n    _ = c := by sorry"));
  assert.ok(calc.includes("left: ⊢ P done") && calc.includes("exact hP closes"), calc.join("; "));
  assert.ok(!calc.includes("right: ⊢ a = c done") && calc.includes("⊢ P ∧ a = c worked"), calc.join("; "));
  assert.deepEqual(states(await mapOf(pq, "constructor\n· exact sorryAx _ false\n· exact hQ")), ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "exact sorryAx _ false -", "exact hQ closes"]);
  // A search that did finish the goal, and the word in a comment, are done as before.
  assert.deepEqual(states(await mapOf("(a b : ℕ) : a + b = b + a", "apply?")), ["⊢ a + b = b + a done", "apply? closes"]);
  assert.deepEqual(states(await mapOf(pq, "exact ⟨hP, hQ⟩ -- sorry")), ["⊢ P ∧ Q done", "exact ⟨hP, hQ⟩ -- sorry closes"]);
});

test("the proof map: an accepted proof has no goal open, and a line that turns to another goal ticks that one (lii-jw1, lii-acs)", { skip }, async () => {
  const goals = async (statement: string, body: string) => {
    const r = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement, solution: "", forbid: [] }, body, undefined, true);
    const m = buildMap(r.map!.start, r.map!.steps, r.map!.accepted);
    return { solved: r.solved, accepted: !!r.map!.accepted, goals: m.nodes.filter((n) => n.kind === "goal").map((n) => `${n.label} ${n.state}`), moves: m.nodes.filter((n) => n.kind === "move").map((n) => n.label) };
  };
  const steps = "\n  a = b := h1\n  _ = c := h2";
  const abc = "(a b c : ℕ) (h1 : a = b) (h2 : b = c)";
  const accepted: [string, string][] = [
    ["(A P : Prop) (h : A ∨ A) (hp : A → P) : P", "cases h\ncase inl a | inr a =>\n  exact hp a"],
    ["(A P : Prop) (h : A ∨ A) (hp : A → P) : P", "cases h with\n| inl a | inr a =>\n  exact hp a"],
    ["(A P : Prop) (h : A ∨ A) (hp : A → P) : P", "cases h\ncase' inl a =>\n  apply hp\nexact a\ncase inr b => exact hp b"],
    [`(A : Prop) (hh : A ∨ A) ${abc} : a = c`, `cases hh <;> calc${steps}`],
    [`(f : ℕ → ℕ) ${abc} : f a = f c`, `rw [calc${steps}]`],
    [`${abc} : a = c`, `have k : a = c := by calc${steps}\nexact k`],
    [`(P : Prop) ${abc} (f : a = c → P) : P`, "try\n  apply f\n  calc a = b := h1\n    _ = c := h1\nexact f (h1.trans h2)"],
  ];
  for (const [statement, body] of accepted) {
    const m = await goals(statement, body);
    assert.ok(m.solved && m.accepted, body);
    assert.deepEqual(m.goals.filter((g) => !g.endsWith(" done")), [], body);
    // What the failed attempt drew was taken back.
    if (/^try/.test(body)) assert.deepEqual(m.moves, ["exact f (h1.trans h2)"]);
  }
  // One branch proved, and Lean says the other is left.
  const both = `${abc} : a = c ∧ a = c`;
  for (const line of ["on_goal 2 => exact h1.trans h2", "rotate_right; next => exact h1.trans h2", "swap; exact h1.trans h2", "pick_goal 2; exact h1.trans h2", `try calc\n  a = b := h1\n  _ = c := h1\non_goal 2 => exact h1.trans h2`]) {
    const m = await goals(both, `constructor\n${line}`);
    assert.equal(m.accepted, false);
    assert.deepEqual(m.goals, ["⊢ a = c ∧ a = c worked", "left: ⊢ a = c open", "right: ⊢ a = c done"], line);
  }
  // Two goals that read the same, and Lean does not say which is left: neither is ticked.
  const alike = `(P : Prop) ${abc} (g : a = c → a = c → P) : P`;
  assert.deepEqual((await goals(alike, "apply g\non_goal 2 => exact h1.trans h2")).goals, ["⊢ P worked", "⊢ a = c open", "⊢ a = c open"]);
  // A proved calc is drawn, though a goal left over reads as the one it came from.
  assert.deepEqual((await goals(`(P : Prop) ${abc} (g : a = c → P → P) : P`, "apply g\ncalc a = b := h1\n  _ = c := h2")).goals, ["⊢ P worked", "⊢ a = c done", "⊢ P open"]);
  // A bullet's line cannot touch the goals beside it, though Lean lists them before it.
  const nested = "(P Q R : Prop) (hP : P) (hQ : Q) (hR : R) : (P ∧ Q) ∧ R";
  assert.deepEqual((await goals(nested, "constructor\n· constructor; swap; exact hQ\n  exact hP")).goals, ["⊢ (P ∧ Q) ∧ R worked", "left: ⊢ P ∧ Q done", "right: ⊢ R open", "⊢ P done"]);
  for (const line of ["constructor <;> assumption", "constructor <;> try assumption\n· skip"]) {
    assert.deepEqual((await goals(nested, `constructor\n· ${line}`)).goals, ["⊢ (P ∧ Q) ∧ R worked", "left: ⊢ P ∧ Q done", "right: ⊢ R open"], line);
  }
  // Nor can one inside a `by`, a `{` or a `focus`: Lean lists those goals again later, or as left over.
  const half = "(P Q R : Prop) (hP : P) (hQ : Q) (f : P ∧ Q → P) : P ∧ R";
  const have = "have k : P ∧ Q := by constructor; swap; exact hQ\n                     exact hP\nexact f k";
  for (const [statement, body] of [[half, have], [nested, "{ constructor; swap; exact hQ\n  exact hP }"], [nested, "focus constructor; swap; exact hQ; exact hP"], [nested, "focus constructor <;> assumption"]]) {
    assert.deepEqual((await goals(statement, `constructor\n${body}`)).goals.slice(1, 3).map((g) => g.replace(/⊢.* /, "")), ["left: done", "right: open"], body);
  }
  // In a block Lean runs for several goals, one a line left alone is not credited with what it made of another.
  assert.deepEqual((await goals("(P Q : Prop) (hP : P) : P ∧ (Q → Q)", "constructor\nall_goals\n  intros\nswap; assumption")).goals, ["⊢ P ∧ (Q → Q) worked", "left: ⊢ P open", "right: ⊢ Q → Q done", "⊢ Q done"]);
  // A case an attempt took up in vain is there for the next line, and is not proved by the attempt.
  const cases = "(P Q R : Prop) (h : P ∨ P) (g : P → R) : R";
  assert.deepEqual((await goals(cases, "cases h\ntry\n  case inl a => exact a\ncase inl b => exact g b")).goals, ["⊢ R worked", "inl: ⊢ R done", "inr: ⊢ R open"]);
  assert.deepEqual((await goals(cases, "cases h\ntry\n  case inl a =>\n    exact g a\n    fail")).goals, ["⊢ R worked", "inl: ⊢ R open", "inr: ⊢ R open"]);
  // A goal the map could not place is not hung under another, which would then look done.
  assert.deepEqual((await goals(alike, "apply g\non_goal 2 => apply Eq.trans h1\nall_goals\n  skip\nswap; exact h2")).goals, ["⊢ P worked", "⊢ a = c open", "⊢ a = c open"]);
  // An attempt that fails at the end of the proof proved nothing, whatever the word for it.
  for (const line of ["try\n  exact h1.trans h2\n  exact h1", "fail_if_success\n  calc a = b := h1\n    _ = c := h1"]) {
    assert.deepEqual((await goals(both, `constructor\n${line}`)).goals, ["⊢ a = c ∧ a = c worked", "left: ⊢ a = c open", "right: ⊢ a = c open"], line);
  }
  // A `have … := by …` proves its own part: the goal goes on, though Lean lists nothing at the end of the line.
  const pq = "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q";
  const leftOf = async (statement: string, body: string) => (await goals(statement, `constructor\n${body}`)).goals.filter((g) => /^(left|right)/.test(g)).map((g) => g.replace(/⊢.* /, ""));
  for (const [body, state] of [
    ["have k : P := by exact hP", "worked"],
    ["have k : P := by\n  exact hP", "worked"],
    ["have k : P := by exact hP\nexact k", "done"],
    ["suffices h : P by exact h", "worked"],
    ["suffices h : P by exact h\nexact hP", "done"],
  ]) assert.deepEqual(await leftOf(pq, body), [`left: ${state}`, "right: open"], body);
  // The new `k` takes the name of the old one, and the goal is still the same goal.
  assert.deepEqual(await leftOf(pq, "have k : P := hP\nhave k : Q := by exact hQ\nswap\nexact hQ"), ["left: worked", "right: done"]);
  for (const body of ["all_goals\n  have k : a = b := by\n    exact h1\nskip", "all_goals\n  have k : a = b := by exact h1"]) assert.deepEqual(await leftOf(both, body), ["left: worked", "right: worked"], body);
  // It may go on as several goals, and in a bullet or a case, further in than its line starts.
  const two = "(P Q R : Prop) (h : P ∨ P) (g : P → Q) (hP : P) : Q ∧ R";
  const split = "obtain a | a : P ∨ P := by exact h";
  assert.deepEqual(await leftOf(two, `${split}\nexact g a`), ["left: worked", "right: open", "left.inl: done", "left.inr: open"]);
  assert.deepEqual(await leftOf(two, `· ${split}\n  · exact g a\n  · exact g a`), ["left: done", "right: open", "left.inl: done", "left.inr: done"]);
  for (const body of ["have k : Q := by exact g hP\n· exact k", "case left => have k : Q := by exact g hP\n             exact k"]) assert.deepEqual(await leftOf(two, body), ["left: done", "right: open"], body);
  // What a repeat leaves is still to prove.
  assert.deepEqual((await goals(both, "constructor\nrepeat\n  apply Eq.trans h1")).goals, ["⊢ a = c ∧ a = c worked", "left: ⊢ a = c worked", "right: ⊢ a = c open", "⊢ b = c open"]);
});

test("the proof map: each goal goes on under its own line, and a case left unfinished is counted once (lii-hr3)", { skip }, async () => {
  /** The goals drawn, each with the line that made it. */
  const drawn = async (statement: string, body: string) => {
    const r = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement, solution: "", forbid: [] }, body, undefined, true);
    const m = buildMap(r.map!.start, r.map!.steps, r.map!.accepted);
    const maker = (id: string) => m.nodes.find((n) => n.id === m.edges.find((e) => e.to === id && e.kind === "makes")?.from)?.label.split(" ")[0];
    return m.nodes.filter((n) => n.kind === "goal").slice(1).map((n) => `${n.label} ${n.state} (${maker(n.id)})`);
  };
  const two = "(P Q R : Prop) (h : P ∨ P) (g : P → Q) (r : P → R) (hP : P) : Q ∧ R";
  const sides = (left: string, right: string) => [`left: ⊢ Q ${left} (constructor)`, `right: ⊢ R ${right} (constructor)`];
  // The `by` is in a bracket that closes on a later line, where Lean shows the goal again.
  const bracket = "have k : Q := g (by\n    exact hP)";
  const inline = "have k : Q := by exact g hP";
  const cases: [string, string[]][] = [
    [bracket, [...sides("worked", "open"), "⊢ P done (have)", "⊢ Q open (have)"]],
    [`${bracket}\nexact k`, [...sides("done", "open"), "⊢ P done (have)", "⊢ Q done (have)"]],
    ["have k : Q ∧ Q := ⟨by\n    exact g hP, by\n    exact g hP⟩\nexact k.1", [...sides("done", "open"), "⊢ Q done (have)", "⊢ Q done (exact)", "⊢ Q done (have)"]],
    ["have k : Q := g (by\n    exact hP\n    )\nexact k", [...sides("done", "open"), "⊢ P done (have)", "⊢ Q done (have)"]],
    ["have k : Q ∧ Q := ⟨by exact g hP,\n  by exact g hP⟩\nexact k.1", [...sides("done", "open"), "⊢ Q done (have)", "⊢ Q done (have)"]],
    ["obtain a | a : P ∨ P := id (by\n    exact h)\n· exact g a", [...sides("worked", "open"), "⊢ P ∨ P done (obtain)", "left.inl: ⊢ Q done (obtain)", "left.inr: ⊢ Q open (obtain)"]],
    ["have k : Q := g (by\n    exact foo)\nexact k", [...sides("worked", "open"), "⊢ P open (have)", "⊢ Q done (have)"]],
    // Two goals wait to go on, each made by its own line.
    [`${inline}\ncase' right => obtain a | a : P ∨ P := by exact h\nskip`, [...sides("worked", "worked"), "right.inl: ⊢ R open (case')", "right.inr: ⊢ R open (case')", "⊢ Q open (have)"]],
    [`${inline}\ncase' right => have m : P := by exact hP\nswap\nexact g hP`, [...sides("done", "worked"), "⊢ R open (case')", "⊢ Q done (have)"]],
    [`${inline}\ncase' right => have m : R := r (by\n    exact hP)\nexact m`, [...sides("worked", "done"), "⊢ P done (case')", "⊢ R done (case')", "⊢ Q open (have)"]],
    ["suffices j : P by exact g j\ncase' right => have m : R := by exact r hP\nexact m", [...sides("worked", "done"), "⊢ R done (case')", "⊢ P open (suffices)"]],
  ];
  for (const [body, want] of cases) assert.deepEqual(await drawn(two, `constructor\n${body}`), want, body);
  // Goals that read alike: a case with its goal left over is no second goal, so the one proved keeps its tick.
  const alike = "(P Q R : Prop) (h : P ∨ P) (g : P → Q) (hP : P) (f : Q → Q → R) : R";
  const split = (inl: string, inr: string) => `apply f\n· exact g hP\n· match h with\n  | .inl a => ${inl}\n  | .inr b => ${inr}`;
  for (const [inl, inr, made] of [
    ["exact g a", "skip", ["⊢ Q done (match)"]],
    ["skip", "exact g b", ["⊢ Q done (match)"]],
    ["skip", "skip", []],
    ["exact g a", "exact foo", ["⊢ Q done (match)"]],
  ] as [string, string, string[]][]) {
    const got = await drawn(alike, split(inl, inr));
    assert.deepEqual([got[0], ...got.slice(2)], ["⊢ Q done (apply)", ...made], `${inl}, ${inr}`);
    assert.doesNotMatch(got[1], / done /, `${inl}, ${inr}`);
  }
  // The goals a tactic after `by` makes on the line may read as the goal the `have` works on: that is not it, gone on.
  for (const second of ["sorry", "exact foo", "match h with\n  | _ => have z : R := by skip\n         exact g hP"]) {
    const got = await drawn(alike, `apply f\nswap\n· ${second}\nhave k : R := by apply f\n                 exact g hP\n                 exact g hP`);
    assert.doesNotMatch(got[0], / done /, second);
  }
  // Nor where the line ends at a comma, inside that `by` or not.
  for (const have of ["have k : R := by apply f; exact g (And.left ⟨hP,\n  hP⟩)", "have k : R := by apply f; exact g (And.left ⟨by exact hP,\n  hP⟩)", "have k : R := by apply f; exact g (by\n  exact hP)", "have k : R := by apply f; exact g (id hP\n  )", "have k : R ∧ P := ⟨by apply f; exact g (id (And.left ⟨hP,\n  hP⟩)),\n  hP⟩"]) {
    const got = await drawn(alike, `apply f\nswap\n· sorry\n${have}\n                 exact g hP`);
    assert.doesNotMatch(got[0], / done /, have);
  }
  // Nor where the rest of the `by` is further left than its first tactic.
  const align = "\n                 exact g hP";
  for (const have of [
    `have k : R := by apply f; exact g <|\n  hP${align}`,
    `have k : R := by apply f; exact\n  g hP${align}`,
    `have k : R := by apply f; exact g <| by\n  exact hP${align}`,
    `have k : R := by apply f; exact g <|\nhP${align}`,
    "have k : R := by apply f\n  <;> exact g hP",
    "have k : R := by\napply f\nexact g hP\nexact g hP",
    "have k : Q := by cases h with\n  | inl x => exact g x\n  | inr x => exact g x",
    "have k : Q := by match h with\n  | .inl x => exact g x\n  | .inr x => exact g x",
  ]) assert.doesNotMatch((await drawn(alike, `apply f\nswap\n· sorry\n${have}`))[0], / done /, have);
  // Nor where the last `by` on the line is closed, and the one it is in is not.
  assert.doesNotMatch((await drawn(alike, "apply f\nswap\n· sorry\nhave k : R := by apply f; exact g hP; exact (by exact g hP)"))[0], / done /);
  // Nor where the tactic after `by` is in a bracket of its own, or the step goes on into another `by` after its bracket.
  for (const have of [
    ...["(apply f)", "(refine f ?_ ?_)", "try (apply f)", "skip; (apply f)"].map((t) => `have k : R := by ${t}${align}${align}`),
    "have k : R := f (by\n    exact g hP) <| by\n    exact g hP",
    "have k : R := f (by\n    exact g hP) <| by\n  skip\n  exact g hP",
    "case' _ => have k : R := by apply f; focus\n    exact g hP",
  ]) assert.doesNotMatch((await drawn(alike, `apply f\nswap\n· sorry\n${have}`))[0], / done /, have);
  // Nor where the rest of a term or a tactic is as far left as the `have`, whatever it starts with.
  for (const rest of ["exact id\n∘ g <| hP", "exact g\n∘ id <| hP", "simp only [g hP]\nat *", "convert g hP\nusing 1", "cases h\nwith | inl x => exact g x | inr x => exact g x", "exact let q := g hP\nq", "exact have q := g hP\nq"]) {
    assert.doesNotMatch((await drawn(alike, `apply f\nswap\n· sorry\nhave k : R := by apply f; ${rest}${align}`))[0], / done /, rest);
  }
  // Nor where the step brings in nothing with a name, or a fact in its `by` has the same name.
  for (const have of [
    "have _ : R := by apply f; exact let q := g hP\nq\n                 exact g hP",
    "have _ : R := by apply f; classical\nexact g hP\n                 exact g hP",
    "obtain _ : R := by apply f; exact let q := g hP\nq\n                   exact g hP",
    "have k : P → R := by intro k; apply f; exact let q := g k\nq\n                     exact g k",
    "have k : R := by have k := g hP; apply f; exact let q := k\nq\n                 exact k",
    "suffices j : P ∨ P by cases j; exact let q := g hP\nq\n                      exact g hP",
    "refine (fun _ : R => ?_) <| by apply f; exact let q := g hP\nq\n                               exact g hP",
  ]) assert.doesNotMatch((await drawn(alike, `apply f\nswap\n· sorry\n${have}`))[0], / done /, have);
  // Nor where the `by` starts on the next line, with a tactic whose own block may be further left.
  for (const block of ["open Nat in", "classical"]) {
    assert.doesNotMatch((await drawn(alike, `apply f\nswap\n· sorry\nhave _ : R := by\n    ${block}\nexact f (g hP) (g hP)`))[0], / done /, block);
    assert.deepEqual(await drawn("(P Q : Prop) (g : P → Q) (hP : P) : Q ∧ P", `constructor\nswap\n· exact hP\nsuffices P by\n    ${block}\nexact g this`), ["left: ⊢ Q worked (constructor)", "right: ⊢ P done (constructor)", "⊢ Q done (suffices)"], block);
  }
  // But what each step brings in does show that its goal has gone on.
  for (const step of [
    "have k : Q := by exact g hP\nexact k",
    "have : Q := by exact g hP\nexact this",
    "have k (x : P) : Q := by exact g x\nexact k hP",
    "have n : ℕ := by exact 3\nexact g hP",
    "obtain ⟨a, _⟩ : P ∧ P := by exact ⟨hP, hP⟩\nexact g a",
    "obtain ⟨n, hn⟩ : ∃ n : ℕ, n = 3 := by exact ⟨3, rfl⟩\nexact g hP",
    "replace hP : Q := by\n  exact g hP\nexact hP",
    "suffices j : P by exact g j\nexact hP",
  ]) assert.match((await drawn(alike, `apply f\nswap\n· sorry\n${step}`))[0], / done /, step);
  // A bracket on the first line, closed by a step inside it that has a `by` too.
  const first = await drawn("(P Q : Prop) (g : P → Q) (hP : P) : Q", "have k : Q := g (by\n    have z : P := by\n      exact hP)\nexact k");
  assert.ok(first.some((g) => g.startsWith("⊢ P ") && !g.includes(" done ")), first.join("; "));
  // A goal the case leaves besides its own may be either of them: then neither is ticked.
  assert.doesNotMatch((await drawn(alike, split("have z : Q := by skip", "exact g b")))[0], / done /);
});
test("the proof map of a refused proof: the statement is never done, the step the error is inside of is not, and what was proved still is (lii-2zt)", { skip }, async () => {
  const pq = "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q";
  const all = "(P : ℕ → Prop) (h0 : P 0) (hs : ∀ n, P n → P (n + 1)) (n : ℕ) : P n";
  const either = "(A B P Q : Prop) (h : A ∨ B) (hp : A → P) (hQ : Q) : P ∧ Q";
  const cases: [string, string, string[]][] = [
    // On a later line of a step.
    [pq, "constructor\n· exact id\n    foo\n· exact hQ", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "exact id -", "exact hQ closes"]],
    [pq, "exact ⟨hP,\nfoo⟩", ["⊢ P ∧ Q worked", "exact ⟨hP, -"]],
    [pq, "constructor\n· exact hP\n· have k : Q :=\n    foo\n  exact k", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q worked", "exact hP closes", "have k : Q := -", "⊢ Q done", "exact k closes"]],
    // A tactic of its own under a bullet: the one before it did its work, and keeps it.
    ["(P Q : Prop) (hP : P) : P ∧ (Q → Q)", "constructor\n· exact hP\n· intro hQ\n  exact foo", ["⊢ P ∧ (Q → Q) worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q → Q worked", "exact hP closes", "intro hQ -", "⊢ Q open"]],
    [pq, "constructor\n· exact hP\n  exact hP\n· exact hQ", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q done", "exact hP closes", "exact hQ closes"]],
    // On a case's own line: the split it belongs to is not done.
    [all, "induction n with\n| zero => exact h0\n| succ k ih => exact foo", ["⊢ P n worked", "induction n with -", "⊢ P 0 done", "| zero => exact h0 closes"]],
    [either, "constructor\n· cases h with\n  | inl a => exact hp a\n  | inr b => exact foo\n· exact hQ", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "cases h with -", "⊢ P done", "| inl a => exact hp a closes", "exact hQ closes"]],
  ];
  // Level with its step: a `calc` line, the body of a `fun`, an open bracket.
  const chain = "(P : Prop) (hP : P) (a b c : ℕ) (h1 : a = b) (h2 : b = c) : P ∧ a = c";
  for (const last of ["foo", "by\n    exact foo"]) {
    cases.push([chain, `constructor\n· exact hP\n· calc a = b := h1\n  _ = c := ${last}`, ["⊢ P ∧ a = c worked", "constructor -", "left: ⊢ P done", "right: ⊢ a = c worked", "exact hP closes", "calc a = b := h1 -", ...(last === "foo" ? [] : ["⊢ b = c open"])]]);
  }
  cases.push(["(P Q : Prop) (hP : P) : P ∧ (Q → Q)", "constructor\n· exact hP\n· exact fun h =>\n  foo", ["⊢ P ∧ (Q → Q) worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q → Q worked", "exact hP closes", "exact fun h => -"]]);
  cases.push([pq, "constructor\n· exact hP\n· exact (id\n  foo)", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q worked", "exact hP closes", "exact (id -"]]);
  // A case refused on its own line takes nothing from the case before it, nor from an earlier block.
  cases.push([all, "induction n with\n| zero =>\n  exact h0\n| succ k ih => exact foo", ["⊢ P n worked", "induction n with -", "⊢ P 0 done", "exact h0 closes"]]);
  cases.push([pq, "constructor\n· have k : P := by\n    exact hP\n  exact k\n· first\n  | exact foo\n  | exact hP", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q open", "have k : P := by -", "⊢ P done", "exact hP closes", "⊢ P done", "exact k closes"]]);
  // After a block, the goal the refused line was to prove is drawn, open.
  cases.push([pq, "constructor\n· have k : P := by\n    exact hP\n  exact foo\n· exact hQ", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "have k : P := by -", "⊢ P done", "exact hP closes", "⊢ P open", "exact hQ closes"]]);
  cases.push([pq, "constructor\n· have k : P := by exact hP\n  exact foo\n· exact hQ", ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P worked", "right: ⊢ Q done", "have k : P := by exact hP -", "⊢ P open", "exact hQ closes"]]);
  // But a goal inside a term belongs to no earlier block.
  for (const term of ["exact id (\n    by exact foo)", "exact id <|\n  by exact foo"]) {
    cases.push([pq, `constructor\n· have k : P := by\n    exact hP\n  exact k\n· ${term}`, ["⊢ P ∧ Q worked", "constructor -", "left: ⊢ P done", "right: ⊢ Q worked", "have k : P := by -", "⊢ P done", "exact hP closes", "⊢ P done", "exact k closes", `${term.split("\n")[0]} -`]]);
  }
  // Patterns of a `fun` are no cases of an earlier split.
  cases.push(["(A B P : Prop) (h : A ∨ B) (hp : A → P) (hq : B → P) : P ∧ (A ∨ B → P)", "constructor\n· cases h with\n  | inl a => exact hp a\n  | inr b => exact hq b\n· exact fun\n  | .inl a => hp a\n  | .inr b => foo", ["⊢ P ∧ (A ∨ B → P) worked", "constructor -", "left: ⊢ P done", "right: ⊢ A ∨ B → P worked", "cases h with -", "⊢ P done", "| inl a => exact hp a closes", "⊢ P done", "| inr b => exact hq b closes", "exact fun -"]]);
  for (const [statement, body, want] of cases) {
    const r = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement, solution: "", forbid: [] }, body, undefined, true);
    assert.equal(r.solved, false, body);
    assert.deepEqual(buildMap(r.map!.start, r.map!.steps).nodes.filter((n) => n.kind !== "fact").map((n) => `${n.label} ${n.state ?? "-"}`), want, body);
  }
  // Past the lines the map is drawn for.
  const long = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement: pq, solution: "", forbid: [] }, `${"have := hP\n".repeat(59)}exact ⟨hP,\n  foo⟩`, undefined, true);
  assert.equal(buildMap(long.map!.start, long.map!.steps).nodes.find((n) => n.kind === "goal")?.state, "worked");
});

test("the proof map of a bare `calc`, of `case … =>` blocks, and of cases over several lines (lii-3i3, lii-vfa, lii-ej3)", { skip }, async () => {
  const chain = "(a b c : ℕ) (h1 : a = b) (h2 : b = c) : a = c";
  const either = "(A B P : Prop) (h : A ∨ B) (hp : A → P) (hq : B → P) : P";
  const all = "(P : ℕ → Prop) (h0 : P 0) (hs : ∀ n, P n → P (n + 1)) (n : ℕ) : P n";
  const beside = "(P : Prop) (hP : P) (a b c : ℕ) (h1 : a = b) (h2 : b = c) : a = c ∧ P";
  const both = ["⊢ P done", "cases h -", "inl: ⊢ P done", "inr: ⊢ P done", "exact hp a closes", "exact hq b closes"];
  const cases: [string, string, boolean, string[]][] = [
    [chain, "calc\n  a = b := h1\n  _ = c := h2", true, ["⊢ a = c done", "calc closes"]],
    [chain, "calc\n  a = b := h1\n  _ = c := by\n    rw [h2]", true, ["⊢ a = c done", "calc -", "⊢ b = c done", "rw [h2] closes"]],
    // Not finished: refused, assumed, a step with a goal left, a chain that stops short.
    [chain, "calc\n  a = b := h1\n  _ = c := foo", false, ["⊢ a = c worked", "calc -"]],
    [chain, "calc\n  a = b := h1\n  _ = c := by sorry", false, ["⊢ a = c worked", "calc -"]],
    [chain, "calc\n  a = b := h1\n  _ = c := by\n    sorry", false, ["⊢ a = c worked", "calc -", "⊢ b = c worked", "sorry -"]],
    [chain, "calc\n  a = b := h1", false, ["⊢ a = c worked", "calc -", "⊢ b = c open"]],
    // `case` names what Lean had named itself, and with that gives the goal a new id.
    [either, "cases h\ncase inl a =>\n  exact hp a\ncase inr b =>\n  exact hq b", true, both],
    [either, "cases h\nnext a =>\n  exact hp a\nnext b =>\n  exact hq b", true, both],
    [either, "cases h\ncase inr b =>\n  exact hq b\ncase inl a =>\n  exact hp a", true, [...both.slice(0, 4), "exact hq b closes", "exact hp a closes"]],
    [either, "cases h\ncase inl a =>\n  exact hp a\ncase inr b =>\n  exact foo", false, ["⊢ P worked", "cases h -", "inl: ⊢ P done", "inr: ⊢ P open", "exact hp a closes"]],
    [either, "cases h\nnext a =>\n  exact foo\nnext b =>\n  exact hq b", false, ["⊢ P worked", "cases h -", "inl: ⊢ P open", "inr: ⊢ P done", "exact hq b closes"]],
    [all, "induction n\ncase zero =>\n  exact h0\ncase succ k ih =>\n  exact hs k ih", true, ["⊢ P n done", "induction n -", "zero: ⊢ P 0 done", "succ: ⊢ P (k + 1) done", "exact h0 closes", "exact hs k ih closes"]],
    // Lean's order, not the order drawn: `rotate_left` puts `inr` first.
    ["(A P : Prop) (h : A ∨ A) (hp : A → P) : P", "cases h\nrotate_left\nnext a =>\n  exact hp a", false, ["⊢ P worked", "cases h -", "inl: ⊢ P open", "inr: ⊢ P done", "exact hp a closes"]],
    // A `calc` that failed inside a `try` or a `first`, which Lean says on no line of it.
    [chain, "try calc\n  a = c := h2\n  _ = c := h2", false, ["⊢ a = c open"]],
    [chain, "try calc a = c := h2\n  _ = c := h2", false, ["⊢ a = c open"]],
    [chain, "try calc\n  a = b := h1\n  _ = c := by\n    exact h1\nexact h1.trans h2", true, ["⊢ a = c done", "exact h1.trans h2 closes"]],
    [chain, "first\n  | calc\n      a = c := h2\n      _ = c := h2\n  | exact h1.trans h2", true, ["⊢ a = c done", "| exact h1.trans h2 closes"]],
    // Another goal waits: Lean shows that one on the steps, and they do nothing to it.
    [beside, "constructor\ncalc\n  a = b := h1\n  _ = c := h2\nexact hP", true, ["⊢ a = c ∧ P done", "constructor -", "left: ⊢ a = c done", "right: ⊢ P done", "calc closes", "exact hP closes"]],
    [beside, "constructor\ncalc\n  a = b := h1\n  _ = c := by exact h2", false, ["⊢ a = c ∧ P worked", "constructor -", "left: ⊢ a = c done", "right: ⊢ P open", "calc closes"]],
    [beside, "constructor\ncalc\n  a = b := h1\n  _ = c := by\n    exact h2", false, ["⊢ a = c ∧ P worked", "constructor -", "left: ⊢ a = c done", "right: ⊢ P open", "calc -", "⊢ b = c done", "exact h2 closes"]],
    // A `calc` that is a term proves its own fact, not the goal.
    ["(P : Prop) (a b c : ℕ) (h1 : a = b) (h2 : b = c) (f : a = c → P) : P", "have k := calc\n  a = b := h1\n  _ = c := by\n    exact h2", false, ["⊢ P worked", "have k := calc -", "⊢ P open", "⊢ b = c done", "exact h2 closes"]],
    // Cases inside a step end that step's own lines, not the `calc`.
    ...(["foo", "l y"] as const).map((last): [string, string, boolean, string[]] => {
      const ok = last !== "foo";
      const inr = ok ? ["⊢ b = c done", "exact l y closes"] : ["⊢ b = c open"];
      const state = ok ? "done" : "worked";
      return [
        "(A B : Prop) (h : A ∨ B) (a b c d : ℕ) (h1 : a = b) (k : A → b = c) (l : B → b = c) (h3 : c = d) : a = d",
        `calc\n  a = b := h1\n  _ = c := by\n    cases h with\n    | inl x =>\n      exact k x\n    | inr y =>\n      exact ${last}\n  _ = d := by\n    exact h3`,
        ok, [`⊢ a = d ${state}`, "calc -", `⊢ b = c ${state}`, "cases h with -", "⊢ b = c done", "exact k x closes", ...inr, "⊢ c = d done", "exact h3 closes"],
      ];
    }),
    // The goal a short `calc` leaves has `calc` in its name.
    [chain, "calc a = b := h1\n  _ = b := rfl\ncase calc.step =>\n  exact h2", true, ["⊢ a = c done", "calc a = b := h1 -", "⊢ b = c done", "exact h2 closes"]],
    // The second case is the split's, not the first case's.
    [either, "cases h with\n| inl a =>\n  exact hp a\n| inr b =>\n  sorry", false, ["⊢ P worked", "cases h with -", "⊢ P done", "exact hp a closes", "⊢ P worked", "sorry -"]],
    [either, "cases h with\n| inl a =>\n  exact hp a\n| inr b =>\n  exact hq b", true, ["⊢ P done", "cases h with -", "⊢ P done", "exact hp a closes", "⊢ P done", "exact hq b closes"]],
  ];
  for (const [statement, body, solved, want] of cases) {
    const r = await checkExercise(leanServer(), { ...exercise("use-it"), id: "map", statement, solution: "", forbid: [] }, body, undefined, true);
    assert.equal(r.solved, solved, body);
    const m = buildMap(r.map!.start, r.map!.steps);
    assert.deepEqual(m.nodes.filter((n) => n.kind !== "fact").map((n) => `${n.label} ${n.state ?? "-"}`), want, body);
    // A fact a `case` line named is drawn once, under that name, and every arrow has both its ends.
    if (solved) assert.ok(!m.nodes.some((n) => n.label.includes("✝")), body);
    assert.ok(m.edges.every((e) => m.nodes.some((n) => n.id === e.from) && m.nodes.some((n) => n.id === e.to)), body);
  }
});

test("a right move changes the goal; a wrong move is an error on its line", { skip }, async () => {
  const right = await checkExercise(leanServer(), exercise("use-it"), "apply hPQ");
  assert.equal(right.solved, false);
  assert.equal(right.error, null);
  assert.equal(right.goals[0].target, "P");

  const wrong = await checkExercise(leanServer(), exercise("use-it"), "apply hPQ\nexact hPQ");
  assert.equal(wrong.solved, false);
  assert.equal(wrong.error?.line, 1);
  assert.match(wrong.error?.message ?? "", /mismatch/i);
});

test("sorry is refused, though Lean reports no error for it", { skip }, async () => {
  for (const body of ["sorry", "apply hPQ\nsorry", "exact sorry"]) {
    const reply = await checkExercise(leanServer(), exercise("use-it"), body);
    assert.equal(reply.solved, false, body);
    assert.equal(reply.error, null, body);
  }
});

test("a proof cannot hide its errors by naming something after a linter", { skip }, async () => {
  for (const body of ["exact linter.nope", "have linter.x : True := trivial", "exact linter.style.whitespace"]) {
    const reply = await checkExercise(leanServer(), exercise("use-it"), body);
    assert.equal(reply.solved, false, body);
    assert.ok(reply.diagnostics.some((d) => d.severity === "error"), `${body}: Lean's error is reported`);
  }
});

test("a linter's remark about an unused assumption does not fail a correct proof", { skip }, async () => {
  // "ignore" assumes Q and never uses it: Lean's unused-variable linter may remark on that.
  const e = exercise("ignore");
  const reply = await checkExercise(leanServer(), e, e.solution);
  assert.equal(reply.solved, true);
  assert.deepEqual(reply.diagnostics, []);
});

test("a forbidden tactic is refused even where Lean accepts the proof", { skip }, async () => {
  const typed = exercise("typed");
  assert.ok(typed.forbid.includes("tauto"));
  const banned = await checkExercise(leanServer(), typed, "tauto");
  assert.deepEqual(banned.forbidden, ["tauto"]);
  assert.equal(banned.solved, false);
  // The guard is what refused it: the same proof passes with the ban lifted.
  const lifted = await checkExercise(leanServer(), { ...typed, forbid: [] }, "tauto");
  assert.equal(lifted.solved, true);
});

test("a proof by terms may say h.right and And.intro where the tactics right and intro are off, and no bullet runs them", { skip }, async () => {
  const of = (id: string) => content.lessons.find((l) => l.id === "lean-1-goals-and-terms")!.exercises.find((e) => e.id === id)!;
  for (const [id, body] of [["second-part", "exact h.right"], ["second-part", "exact And.right h"], ["second-part", "exact h |>.right"], ["swap", "exact ⟨h.right, h.left⟩"], ["swap", "exact And.intro h.right h.left"], ["a-pair", "exact And.intro hP hQ"], ["a-pair", "exact .intro hP hQ"]]) {
    const reply = await checkExercise(leanServer(), of(id), body);
    assert.deepEqual([reply.solved, reply.forbidden], [true, []], `${id}: ${body}`);
  }
  // Lean takes the dot for a bullet in each of these, and runs intro.
  for (const bullet of ["skip;.intro h; exact h", "skip--exact\n.intro h; exact h", "iterate 0x1.intro h; exact h"]) {
    assert.equal((await checkExercise(leanServer(), { ...of("write-a-function"), forbid: [] }, bullet)).solved, true, bullet);
    const banned = await checkExercise(leanServer(), of("write-a-function"), bullet);
    assert.deepEqual([banned.solved, banned.forbidden], [false, ["intro"]], bullet);
  }
});

test("each stand-in for aesop, omega, grind, simp, ring and push really does its work, and is refused where that one is", { skip }, async () => {
  const base = { ...exercise("typed"), statement: "(a b : ℕ) (h : 2 * a + 1 = 2 * b) : False" };
  // These two prove less, or need a block: a goal each can do.
  const own: Record<string, { statement: string; body: string }> = {
    sym: { statement: "(a b : ℕ) (h : a ≤ b) : a < b + 1", body: "sym => finish" },
    grobner: { statement: "(a b : ℕ) : a + b = b + a", body: "grobner" },
  };
  // simp's and ring's: each on a goal the forbidden tactic closes.
  const simp = { statement: "(a : ℕ) : 0 + a = a ∧ True" };
  const sum = { statement: "(a b : ℕ) : a + b = b + a" };
  const swap = { statement: "(P Q : Prop) (h : P ∧ Q) : Q ∧ P" };
  // push's: each takes an argument, so each has a proof of its own.
  const pushes = {
    push: { statement: "(P Q : Prop) (h : ¬(P ∨ Q)) : ¬P ∧ ¬Q", body: "push Not at h\nexact h" },
    pull: { statement: "(P Q : Prop) (h : ¬(¬P → Q)) : ¬P ∧ ¬Q", body: "pull Not\nexact h" },
    "by_contra!": { statement: "(P : Prop) : P ∨ ¬P", body: "by_contra! h\nexact h.1 h.2" },
    "by_cases!": { statement: "(f : ℕ → ℕ) : (∀ n, 1 < f n) ∨ ∃ n, f n ≤ 1", body: "by_cases! h : ∀ n, 1 < f n\nexact Or.inl h\nexact Or.inr h" },
    "contrapose!": { statement: "(f : ℕ → ℕ) (P : Prop) (h : ¬P → ∃ n, f n ≤ 1) : (∀ n, 1 < f n) → P", body: "contrapose!\nexact h" },
    "wlog!": { statement: "(a b : ℕ) (h : a = b) : b = a", body: "wlog! k : a ≤ b\nhave : b < a := by assumption\nexact h.symm\nexact h.symm" },
  };
  const perWord: Record<string, Record<string, { statement: string; body?: string }>> = {
    aesop: {
      ...Object.fromEntries(standInsFor("aesop").map((t) => [t, swap])),
      finiteness: { statement: ": (3 : ENNReal) + 2 ≠ ⊤" },
      // fun_prop alone cannot prove f x ≠ 0 here: aesop has to.
      cfc_cont_tac: { statement: "(f : ℝ → ℝ) (hf : Continuous f) (h : ∀ x, True ∧ f x ≠ 0) : Continuous (fun x => (f x)⁻¹)" },
      restrict_tac: { statement: "(A B C : Set ℕ) (h : A ⊆ B) (k : B ⊆ C) : A ⊆ C" },
      // No tactics, but words for which Lean keeps no record of what it runs.
      says: { ...swap, body: "simpa? using ⟨h.2, h.1⟩ says" },
      disch: { ...swap, body: "simp (disch := assumption) [h]" },
      discharger: { ...swap, body: "simp (discharger := assumption) [h]" },
    },
    simp: { decreasing_with: { ...simp, body: "decreasing_with done" }, decreasing_tactic: simp, decreasing_trivial: simp, get_elem_tactic: simp },
    ring: { ...Object.fromEntries(standInsFor("ring").map((t) => [t, sum])), match_scalars: { ...sum, body: "match_scalars <;> rfl" }, noncomm_ring: { statement: "(a b : ℕ) : (a + b) * 2 = 2 * b + 2 * a" }, field: { statement: "(a b : ℝ) : a + b = b + a" } },
    push: pushes,
    push_neg: pushes,
  };
  for (const word of ["aesop", "omega", "grind", "simp", "ring", "push", "push_neg"]) {
    assert.ok(standInsFor(word).length > 0);
    for (const t of standInsFor(word)) {
      const { statement, body = t } = perWord[word]?.[t] ?? own[t] ?? base;
      const lifted = await checkExercise(leanServer(), { ...base, statement, forbid: [] }, body);
      assert.equal(lifted.solved, true, `${t}: ${lifted.error?.message}`);
      const banned = await checkExercise(leanServer(), { ...base, statement, forbid: [word] }, body);
      assert.deepEqual([banned.solved, banned.forbidden], [false, [t]]);
    }
  }
  // `hint` tries aesop and the rest, and is off wherever anything is.
  assert.equal((await checkExercise(leanServer(), { ...base, ...swap, forbid: [] }, "hint")).solved, true);
  assert.deepEqual((await checkExercise(leanServer(), { ...base, ...swap, forbid: ["aesop"] }, "hint")).forbidden, ["hint"]);
  // `∎` runs `try?`, so it is off wherever anything is.
  for (const body of ["∎", "exact by∎"]) {
    assert.equal((await checkExercise(leanServer(), { ...base, forbid: [] }, body)).solved, true, body);
    const banned = await checkExercise(leanServer(), { ...base, forbid: ["tauto"] }, body);
    assert.deepEqual([banned.solved, banned.forbidden], [false, ["∎"]]);
  }
});

test("omega run by Lean unasked is refused where it is forbidden, and lia is known by its marks; simp run so is accepted", { skip }, async () => {
  const base = { ...exercise("typed"), statement: "(a b : ℕ) (h : a ≤ b) : a < b + 1" };
  // xs[i] has Lean prove i is in bounds, and the proof is then taken out and used.
  const index = "have e : (Vector.replicate (b+1) 0)[a] = (Vector.replicate (b+1) 0)[a] := rfl\ngeneralize_proofs k at e\nexact k";
  assert.equal((await checkExercise(leanServer(), { ...base, forbid: ["grind"] }, index)).solved, true);
  const banned = await checkExercise(leanServer(), { ...base, forbid: ["omega", "grind"] }, index);
  assert.deepEqual([banned.solved, banned.forbidden], [false, ["omega (which Lean ran for you)"]]);
  // An argument a library function fills in by omega.
  const array = { ...base, statement: "(xs : Array ℕ) (i j : ℕ) (h : i ≤ j) (hj : j < xs.size) : i < xs.size" };
  const filled = await checkExercise(leanServer(), { ...array, forbid: ["omega"] }, "have e : xs.eraseIdx i = xs.eraseIdx i := rfl\ngeneralize_proofs k at e\nexact k");
  assert.deepEqual([filled.solved, filled.forbidden], [false, ["omega (which Lean ran for you)"]]);
  // A `let rec` that calls itself on m / 2: Lean proves m / 2 < m by omega, unless the proof has shown it.
  const half = { ...base, statement: "(P : ℕ → Prop) (h0 : P 0) (h : ∀ n, 0 < n → P (n / 2) → P n) (n : ℕ) : P n", forbid: ["omega", "grind"] };
  const rec = (shown: string) => `let rec go (m : ℕ) : P m := by\n  rcases Nat.eq_zero_or_pos m with hm | hm\n  · rw [hm]; exact h0\n  · ${shown}exact h m hm (go (m / 2))\nexact go n`;
  const unshown = await checkExercise(leanServer(), half, rec(""));
  assert.deepEqual([unshown.solved, unshown.forbidden], [false, ["omega (which Lean ran for you)"]]);
  assert.equal((await checkExercise(leanServer(), half, rec("have hlt : m / 2 < m := Nat.div_lt_self hm (by norm_num)\n    "))).solved, true);
  // An index in the statement leaves the mark in any proof, so the statement gives the bound itself.
  const indexed = (at: string) => ({ ...base, statement: `(xs : Array ℕ) (i : ℕ) (h : i + 1 < xs.size) (e : ${at} = 3) : ${at} = 3`, forbid: ["omega"] });
  const marked = await checkExercise(leanServer(), indexed("xs[i]"), "exact e");
  assert.deepEqual([marked.solved, marked.forbidden], [false, ["omega (which Lean ran for you)"]]);
  assert.equal((await checkExercise(leanServer(), indexed("xs[i]'(Nat.lt_of_succ_lt h)"), "exact e")).solved, true);
  // A proof by the library's own lemma leaves neither mark.
  assert.equal((await checkExercise(leanServer(), { ...base, forbid: ["omega", "grind"] }, "exact Nat.lt_succ_of_le h")).solved, true);
  // lia leaves its own marks, on ℕ and on ℤ (judged here by the report, since the text would name it).
  for (const type of ["ℕ", "ℤ"]) {
    const body = "lia";
    const lia = { ...base, forbid: [], statement: `(a b : ${type}) (h : a ≤ b) : a < b + 1` };
    const source = assemble(lia.statement, body);
    const uses = usesOf((await leanServer().check("exercise", source)).diagnostics, body);
    assert.deepEqual(ranUnnamed(uses!, ["omega", "grind"]), ["lia (which Lean ran for you)"], type);
  }
  // Accepted on purpose (lii-by2): simp, which xs[i] tries before omega.
  const own = { ...base, statement: "(a : ℕ) : 0 + a = a" };
  const viaSimp = "let i : GetElem Unit Unit Unit (fun _ _ => 0 + a = a) := ⟨fun _ _ _ => ()⟩\nhave e : ()[()] = ()[()] := rfl\ngeneralize_proofs k at e\nexact k";
  assert.equal((await checkExercise(leanServer(), { ...own, forbid: ["simp"] }, viaSimp)).solved, true);
});

test("aesop run by Lean unasked is refused where it is forbidden, and only there (lii-h63)", { skip }, async () => {
  const base = { ...exercise("typed"), statement: "(P Q : Prop) (h : P ∧ Q) : Q ∧ P", forbid: ["aesop"] };
  const graph = (fields: string) => `let G : SimpleGraph Bool := { Adj := fun a b => a ≠ b ∧ (a = true → Q ∧ P)${fields} }\nhave s : G.Adj true false := SimpleGraph.Adj.symm (show G.Adj false true from ⟨Bool.false_ne_true, fun e => nomatch e⟩)\nexact s.2 rfl`;
  const run = await checkExercise(leanServer(), base, graph(""));
  assert.deepEqual([run.solved, run.forbidden, run.error, run.diagnostics.filter((d) => d.message.includes("lii-"))], [false, ["aesop (which Lean ran for you)"], null, []]);
  assert.equal((await checkExercise(leanServer(), { ...base, forbid: ["omega"] }, graph(""))).solved, true, "allowed where aesop is");
  // The same definition with the parts given is the learner's own work.
  const own = ", symm := ⟨fun a b e => ⟨e.1.symm, fun _ => ⟨h.2, h.1⟩⟩⟩, loopless := ⟨fun a e => e.1 rfl⟩";
  assert.equal((await checkExercise(leanServer(), base, graph(own))).solved, true);
  // In the laws of a category, and in a definition above the proof, where it is the lesson's.
  const iso = { ...base, statement: "(C : Type) [CategoryTheory.Category.{0} C] (X : C) : Nonempty (CategoryTheory.Iso X X)" };
  assert.deepEqual((await checkExercise(leanServer(), iso, "exact ⟨{ hom := CategoryTheory.CategoryStruct.id X, inv := CategoryTheory.CategoryStruct.id X }⟩")).forbidden, ["aesop (which Lean ran for you)"]);
  assert.equal((await checkExercise(leanServer(), { ...base, given: "def lesson : SimpleGraph ℕ := { Adj := fun a b => a ≠ b }" }, "exact ⟨h.2, h.1⟩")).solved, true);
  // Not by a `by` Lean makes only: `infer_param` runs a default by itself, and a `simp` or `says` whatever it is given, unrecorded.
  const adj = "(fun a b => a ≠ b ∧ (a = true → Q ∧ P))";
  const inferred = `let G : SimpleGraph Bool := by\n  apply @SimpleGraph.mk Bool ${adj} <;> infer_param\nexact (SimpleGraph.Adj.symm (G := G) (show G.Adj false true from ⟨Bool.false_ne_true, fun e => nomatch e⟩)).2 rfl`;
  assert.deepEqual((await checkExercise(leanServer(), base, inferred)).forbidden, ["aesop (which Lean ran for you)"]);
  const graphOf = `({ Adj := ${adj} } : SimpleGraph Bool)`;
  const term = `((SimpleGraph.Adj.symm (G := ${graphOf}) (show ${graphOf}.Adj false true from ⟨Bool.false_ne_true, fun e => nomatch e⟩)).2 rfl)`;
  assert.deepEqual((await checkExercise(leanServer(), base, `exact ${term}`)).forbidden, ["aesop (which Lean ran for you)"]);
  assert.deepEqual((await checkExercise(leanServer(), base, `simpa? using ${term} says`)).forbidden, ["says"]);
  const side = `classical\nhave c : (if Q ∧ P then 0 else 1) = 0 := by\n  simp (disch := exact ${term}) only [if_pos]\nby_contra n\nrw [if_neg n] at c\nexact absurd c Nat.one_ne_zero`;
  assert.deepEqual((await checkExercise(leanServer(), base, side)).forbidden, ["disch"]);
  // A list that lets the word through still refuses the aesop Lean has a record of, a fun_prop's side condition included (lii-czz); a simp's it has not.
  const letThrough = { ...base, forbid: ["aesop", "+disch"] };
  assert.deepEqual((await checkExercise(leanServer(), letThrough, graph(""))).forbidden, ["aesop (which Lean ran for you)"]);
  const smooth = { ...letThrough, statement: "(P Q : Prop) (h : P ∧ Q) : Continuous (fun x : ℝ => 1 / (x ^ 2 + 1))" };
  const discharged = (first: string) => `fun_prop (disch := (${first}intro x; positivity))`;
  const plain = await checkExercise(leanServer(), smooth, discharged(""));
  assert.deepEqual([plain.solved, plain.forbidden], [true, []], JSON.stringify(plain.diagnostics));
  assert.deepEqual((await checkExercise(leanServer(), smooth, discharged(`have t := ${term}; `))).forbidden, ["aesop (which Lean ran for you)"]);
  assert.equal((await checkExercise(leanServer(), letThrough, side)).solved, true, "why the word is switched off with aesop");
  // One in the statement is the exercise's.
  assert.equal((await checkExercise(leanServer(), { ...base, statement: "(h : ({ Adj := fun a b => a ≠ b } : SimpleGraph ℕ).Adj 1 2) : 1 ≠ 2" }, "exact h")).solved, true);
  const written = "(by exact ({ Adj := fun a b => a ≠ b } : SimpleGraph Bool))";
  assert.equal((await checkExercise(leanServer(), { ...base, statement: `(P Q : Prop) (h : P ∧ Q) (e : ${written} = ${written}) : Q ∧ P` }, "exact ⟨h.2, h.1⟩")).solved, true);
  // Accepted on purpose: inside positivity, which the proof names or Lean runs; an aesop beside it counts.
  assert.equal((await checkExercise(leanServer(), { ...base, statement: "(s : Finset ℕ) (h : s.Nonempty) : Continuous (fun x : ℝ => ((s.card : ℕ) : ℝ) ^ x)" }, "exact Real.continuous_const_rpow")).solved, true);
  const given = await checkExercise(leanServer(), { ...base, statement: "(P Q : Prop) (h : P ∧ Q) : (0 : ℤ) < 1 ∧ Q ∧ P" }, `have t := ${term}\nexact ⟨by positivity, t⟩`);
  assert.deepEqual(given.forbidden, ["aesop (which Lean ran for you)"]);
  assert.equal((await checkExercise(leanServer(), { ...base, statement: "(s : Finset ℕ) (h : s.Nonempty) : 0 < s.card" }, "positivity")).solved, true);
});

test("a lemma is refused by what the proof really uses: through a rewrite, against theorems and a forbid list", { skip }, async () => {
  const base = { ...exercise("typed"), forbid: [], statement: "(A B : Set ℕ) (hAB : A ⊆ B) (hBA : B ⊆ A) : A = B" };
  const strict = { ...base, theorems: ["Set.ext"] };
  // ext first, then a rewrite with a lemma that proves the whole equation: the text names it, the report does too.
  const round = await checkExercise(leanServer(), strict, "ext x\nrw [superset_antisymm hBA hAB]");
  assert.equal(round.solved, false);
  assert.deepEqual(round.forbidden, ["superset_antisymm"]);
  // Chasing a member is within it.
  const chase = await checkExercise(leanServer(), strict, "ext x\nconstructor\n· intro hx\n  exact hAB hx\n· intro hx\n  exact hBA hx");
  assert.equal(chase.solved, true);
  // The same rewrite with no limit is solved: the limit is what refused it.
  assert.equal((await checkExercise(leanServer(), base, "ext x\nrw [superset_antisymm hBA hAB]")).solved, true);
  // A forbid list is held to the theorem reached, though the text never names it.
  // Taking the library's order on sets apart hands over its antisymmetry without naming a theorem: refused all the same.
  const split = await checkExercise(leanServer(), strict, "exact PartialOrder.casesOn (motive := fun i => @LE.le _ i.toLE A B → @LE.le _ i.toLE B A → A = B) (inferInstance : PartialOrder (Set ℕ)) (fun h => h A B) hAB hBA");
  assert.equal(split.solved, false);
  assert.deepEqual(split.forbidden, ["PartialOrder.casesOn"]);
  // by_contra on a membership is logic, not a library result.
  const contra = await checkExercise(leanServer(), strict, "ext x\nconstructor\n· intro hx\n  by_contra hn\n  exact hn (hAB hx)\n· intro hx\n  exact hBA hx");
  assert.equal(contra.solved, true, JSON.stringify(contra.forbidden));
  // `hAB.antisymm` is `LE.le.antisymm` to Lean: a name the text never shows.
  const hidden = await checkExercise(leanServer(), { ...base, forbid: ["LE.le.antisymm"] }, "exact hAB.antisymm hBA");
  assert.equal(hidden.solved, false);
  assert.deepEqual(hidden.forbidden, ["LE.le.antisymm"]);
});

const FALSE = { ...exercise("use-it"), id: "false", statement: "(P Q : Prop) : Q", solution: "" };

test("classical reasoning and Mathlib's automation are accepted; their axioms are the allowed ones", { skip }, async () => {
  const em = { ...exercise("use-it"), statement: "(P : Prop) : P ∨ ¬P" };
  for (const body of ["exact Classical.em P", "by_contra h\nexact h (Classical.em P)", "tauto"]) {
    const reply = await checkExercise(leanServer(), em, body);
    assert.equal(reply.solved, true, `${body}: ${JSON.stringify([reply.refusal, reply.diagnostics])}`);
  }
  const arithmetic = { ...exercise("use-it"), statement: "(n : ℕ) : n + 0 = n" };
  for (const body of ["simp", "omega", "rfl"]) assert.equal((await checkExercise(leanServer(), arithmetic, body)).solved, true, body);
});

test("a false statement cannot be graded solved by a proof that adds its own axiom or theorem", { skip }, async () => {
  const bodies = [
    // Add an axiom saying False, then use it.
    "run_tac Lean.addDecl (.axiomDecl { name := `cheatAx, levelParams := [], type := Lean.mkConst ``False, isUnsafe := false })\nexact (cheatAx).elim",
    // Add a theorem the kernel is told not to check.
    "set_option debug.skipKernelTC true in\nexact False.elim (by trivial)",
    "open Lean Elab Tactic in run_tac do\n  let g ← getMainGoal\n  g.admit",
    "exact by_elab return Lean.mkConst ``False",
    "native_decide",
  ];
  for (const body of bodies) {
    const reply = await checkExercise(leanServer(), FALSE, body);
    assert.equal(reply.solved, false, body);
    assert.ok(reply.refusal, `${body}: says why`);
  }
});

test("with the word list out of the way, the axiom report alone refuses an added axiom", { skip }, async () => {
  // What checkExercise does after its word check, done by hand: the layers are independent.
  // (Lean lets a theorem's proof add declarations only under the theorem's own name.)
  const body = "run_tac Lean.addDecl (.axiomDecl { name := `lii_exercise.cheat, levelParams := [], type := Lean.mkConst ``False, isUnsafe := false })\nexact (lii_exercise.cheat).elim";
  const result = await leanServer().check("exercise", assemble(FALSE.statement, body), []);
  assert.deepEqual(toBody(result.diagnostics, body).filter((d) => d.severity === "error"), [], "Lean itself raises no error for this");
  assert.deepEqual(axiomsOf(result.diagnostics, body), ["lii_exercise.cheat"]);
});

test("with the word list out of the way, the kernel replay alone refuses a theorem the kernel never checked", { skip }, async () => {
  // The exploit an independent review found (lii-1ou.4): a theorem of False added with the kernel's
  // check switched off. It rests on no axiom, so the axiom report passes it; the replay does not.
  const body =
    "run_tac do\n" +
    "  let d := Lean.Declaration.thmDecl { name := `lii_exercise.fakeThm, levelParams := [], type := Lean.mkConst ``False, value := Lean.mkConst ``True.intro }\n" +
    "  Lean.withOptions (fun o => Lean.debug.skipKernelTC.set o true) (Lean.addDecl d)\n" +
    "exact lii_exercise.fakeThm.elim";
  const result = await leanServer().check("exercise", assemble(FALSE.statement, body), []);
  const errors = toBody(result.diagnostics, body).filter((d) => d.severity === "error");
  assert.deepEqual(errors, [], "Lean itself raises no error in the proof");
  assert.deepEqual(axiomsOf(result.diagnostics, body), [], "and the axiom report sees nothing");
  const replay = replayOf(result.diagnostics, body);
  assert.match(replay ?? "", /^lii-replay: the kernel refused this: [\s\S]*fakeThm/);
  // Judged with the word check set aside (Lean's own diagnostics and the replay, under a body it has no word against):
  const verdict = judge(errors, "exact h", [], [], replay);
  assert.equal(verdict.solved, false);
  assert.match(verdict.refusal ?? "", /refused part of it/);
});

test("the kernel replay refuses a file with anything already where its copies go", { skip }, async () => {
  // Lean's replay skips a theorem it already holds by name and type, so a constant planted under the
  // copies' prefix could stand in for a copy unchecked (found in review of lii-1ou.4). Any such name is refused.
  const given = "theorem _lii_replay.planted : True := trivial";
  const body = "exact hP";
  const result = await leanServer().check("exercise", assemble("(P : Prop) (hP : P) : P", body, given), []);
  assert.match(replayOf(result.diagnostics, body, given) ?? "", /_lii_replay\.planted is in the way/);
});

test("the kernel replay passes an honest proof, with the given's definitions, recursion and an inductive type", { skip }, async () => {
  const given = "inductive MyTree where\n  | leaf : MyTree\n  | node : MyTree → ℕ → MyTree → MyTree\n\ndef MyTree.size : MyTree → ℕ\n  | .leaf => 0\n  | .node l _ r => l.size + 1 + r.size\n\n@[simp] def app : List ℕ → List ℕ → List ℕ\n  | [], ys => ys\n  | x :: xs, ys => x :: app xs ys";
  const statement = "(t : MyTree) (xs : List ℕ) : t.size + 0 = t.size ∧ app [] xs = xs";
  const body = "exact ⟨by simp, rfl⟩";
  const started = Date.now();
  const result = await leanServer().check("exercise", assemble(statement, body, given), []);
  assert.equal(replayOf(result.diagnostics, body, given), "ok", JSON.stringify(result.diagnostics));
  console.log(`# kernel replay with a given of an inductive type and two recursive definitions: whole check ${Date.now() - started} ms`);
});

test("a loop proved by its invariant, as Level 7 will teach it: the loop is a fold, the invariant an induction (lii-0lv.3.2)", { skip }, async () => {
  // The decision on lii-0lv.3.2: no verification-condition tool (mvcgen is deprecated in the pinned Lean;
  // vcgen works with the Std.WP bridge but shows the learner an "experimental" warning on every check).
  // The loop runs over a list, which simp turns into a fold; the invariant, for any starting value, is
  // proved by induction.
  const loop = {
    ...exercise("use-it"),
    id: "sum-loop",
    mode: "typed",
    moves: [],
    forbid: [],
    proof: "",
    options: [],
    given: "def sumTo (n : ℕ) : ℕ := Id.run do\n  let mut s := 0\n  for i in List.range n do\n    s := s + i\n  return s",
    statement: "(n : ℕ) : 2 * sumTo n = n * (n - 1)",
    solution: [
      "-- The loop is a fold over 0, 1, …, n - 1, starting from s = 0.",
      "have loop : sumTo n = (List.range n).foldl (fun s i => s + i) 0 := by",
      "  simp [sumTo]",
      "-- The invariant, for any starting value a: after k passes, 2 * s = 2 * a + k * (k - 1).",
      "have inv : ∀ k a : ℕ, 2 * (List.range k).foldl (fun s i => s + i) a = 2 * a + k * (k - 1) := by",
      "  intro k",
      "  induction k with",
      "  | zero => intro a; simp",
      "  | succ k ih =>",
      "    intro a",
      "    rw [List.range_succ, List.foldl_append, List.foldl_cons, List.foldl_nil, Nat.mul_add, ih]",
      "    cases k with",
      "    | zero => simp",
      "    | succ k => simp only [Nat.add_sub_cancel]; ring",
      "rw [loop, inv]",
      "simp",
    ].join("\n"),
  } as Exercise;
  const started = Date.now();
  const reply = await checkExercise(leanServer(), loop, loop.solution);
  assert.equal(reply.solved, true, JSON.stringify(reply.diagnostics));
  assert.ok(Date.now() - started < 20_000);
  // A wrong specification is refused, and for the right reason: the proof does not close it (unsolved
  // goals), not a parse or elaboration error.
  const wrong = await checkExercise(leanServer(), { ...loop, statement: "(n : ℕ) : 2 * sumTo n = n * n" } as Exercise, loop.solution);
  assert.equal(wrong.solved, false);
  const errors = wrong.diagnostics.filter((d) => d.severity === "error");
  assert.ok(errors.length > 0 && errors.every((d) => /unsolved goals/.test(d.message)), JSON.stringify(errors));
});

test("Lean says whether a body stayed inside the brackets it is written in (lii-2mh)", { skip }, async () => {
  // These bodies escaped the brackets past every check before lii-2mh (each found in a review of
  // lii-0lv.3.14); they are asked about here as they are, though escapesIn refuses them now.
  const statement = "(P : Prop) (hP : P) : P";
  for (const [body, left] of [
    ["exact hP", false],
    ["intro\n  exact hP", false],
    ["exact hP +", false],
    ["exact (hPQ hP", false],
    ["", false],
    ["exact let rec /--/ ( -/ f : Nat := 0; hP\n)\nwhere g : Unit := (", true],
    ["exact hP\n) <;> (skip", true],
    ["exact hP)\n(skip", true],
  ] as const) {
    const source = assemble(statement, body);
    const read = await leanServer().check("exercise", commandsSource(source));
    const commands = commandsOf(read.diagnostics, source);
    const bracket = bracketOf(read.diagnostics, source);
    assert.ok(commands?.length && bracket, body);
    assert.equal(leftBrackets(bracket, commands[0]!.ok, body), left, `${body}\n${JSON.stringify(bracket)}`);
  }
});

test("a body cannot end the theorem and write commands of its own, nor stop Lean before the axiom report", { skip }, async () => {
  const good = exercise("use-it");
  // Refused by the bracket rule and the command rule before Lean sees them...
  for (const body of ["exact hPQ hP\n)\nexample : True := (trivial", "exact hPQ hP\n#exit", "exact hPQ hP\n#eval 1"]) {
    const reply = await checkExercise(leanServer(), good, body);
    assert.equal(reply.solved, false, body);
    assert.ok(reply.refusal, body);
  }
  // ...and a command simply written inside the proof: inside the brackets it does not parse, but after that
  // error Lean starts the command there and runs it (lii-ayu), so it is refused before Lean too.
  // Lean reads the file as a string first (proof.ts commandsSource) and says where each command starts: one
  // in the body is refused, wherever it is glued (the review's `1elab`, `xelab`), with nothing run.
  for (const body of [
    "exact hPQ hP\nexample : True := trivial",
    // String-free, since a string is refused before Lean (lii-0lv.3.14): glued after a number and a name too.
    "exact hPQ hP\naxiom lii_bad : False",
    "exact hPQ 1example : True := trivial",
    "xexample : True := trivial",
  ]) {
    const inside = await checkExercise(leanServer(), good, body);
    assert.equal(inside.solved, false, body);
    assert.match(inside.refusal ?? "", /as the start of a command/, body);
    // A refusal is not remembered as a clean reading: asked again, it is refused again.
    assert.match((await checkExercise(leanServer(), good, body)).refusal ?? "", /as the start of a command/, body);
  }
  // With a string (an `elab` needs one) the body is refused before Lean is asked.
  for (const body of ['exact hPQ hP\nelab "lii_x" : command => do IO.println "RAN"\nlii_x', 'exact hPQ 1elab "lii_n" : command => do IO.println "RAN"\nlii_n']) {
    const refused = await checkExercise(leanServer(), good, body);
    assert.equal(refused.solved, false, body);
    assert.ok(refused.refusal, body);
  }
  // A refused word glued to a name is refused before Lean is asked at all (lii-0lv.3.14).
  const glued = await checkExercise(leanServer(), good, 'exact hPQ hP; xrun_cmd IO.println "RAN"');
  assert.equal(glued.solved, false);
  assert.match(glued.refusal ?? "", /“run_cmd” runs a program/);
  // The reading is made where the theorem is, after the exercise's own definitions: with `open Real` there,
  // `π` is a token to Lean, and the body below is an error that leads Lean into the quotation's command.
  const given = "open Real";
  const sneaky = 'rename_i π\nexact `(command| elab "lii_probe" : command => do IO.println "RAN")\nlii_probe';
  const sneakySource = assemble("(P : Prop) (hP : P) : P", sneaky, given);
  const read = commandsOf((await leanServer().check("exercise", commandsSource(sneakySource), [])).diagnostics, sneakySource);
  assert.ok(read && commandInBody(read, sneaky, given), JSON.stringify(read));
  assert.match((await checkExercise(leanServer(), { ...good, given }, sneaky)).refusal ?? "", /`\(/);
  // A body that only has a typo still reaches Lean: its error and the goals are shown, as before.
  const typo = await checkExercise(leanServer(), good, "exact hPQ hP +");
  assert.equal(typo.refusal, null);
  assert.ok(typo.diagnostics.some((d) => d.severity === "error"));
  // What the old word list refused, and Lean reads as proof steps.
  for (const body of ["refine hPQ ?a\ncase a => exact hP", "open Classical in exact hPQ hP"]) assert.equal((await checkExercise(leanServer(), good, body)).solved, true, body);
  // #exit handed straight to Lean (the word check bypassed): no axiom report arrives, and that alone refuses it.
  const body = "exact hPQ hP\n  )\n#exit\n  (";
  const result = await leanServer().check("exercise", assemble(good.statement, body), []);
  assert.equal(axiomsOf(result.diagnostics, body), null);
});

test("a string or a comment does not hide a forbidden tactic", { skip }, async () => {
  const typed = exercise("typed");
  // Since lii-0lv.3.14 a string is refused in a proof outright, before the forbid list is read.
  for (const body of ['have := "--"; tauto', 'have := "/-"\ntauto\n-- -/']) {
    const reply = await checkExercise(leanServer(), typed, body);
    assert.match(reply.refusal ?? "", /A string is not accepted/, body);
    assert.equal(reply.solved, false, body);
  }
});

test("the goals at the cursor are those before the line the caret starts", { skip }, async () => {
  const reply = await checkExercise(leanServer(), exercise("chain"), "intro hP\napply hQR\napply hPQ\nexact hP", { line: 1, character: 0 });
  assert.equal(reply.solved, true);
  assert.equal(reply.cursorGoals?.[0].target, "R");
  assert.ok(reply.cursorGoals?.[0].hypotheses.some((h) => h.names.includes("hP")));
});

test("/api/check records attempts, not the re-check of a stored solution, and a solve once a day", { skip }, async () => {
  const learner = await ensureLearner(db);
  const base = { lessonId: lesson.id, exerciseId: "prove-it" };
  const count = () => attemptCount(db, learner, lesson.id, "prove-it");

  // A valid step on the board: not finished, not a failure, not recorded.
  assert.equal((await post({ ...base, body: "intro hP", record: "rejected" })).reply.solved, false);
  assert.equal(await count(), 0);
  // A wrong move on the board is recorded.
  const wrong = await post({ ...base, body: "exact hP", record: "rejected" });
  assert.equal(wrong.status, 200);
  assert.ok(wrong.reply.error);
  assert.equal(await count(), 1);
  // A live check of an unfinished proof (no `record`) is not.
  await post({ ...base, body: "intro hP" });
  assert.equal(await count(), 1);
  // Pressing Check on an unfinished proof is.
  await post({ ...base, body: "intro hP", record: "submitted" });
  assert.equal(await count(), 2);
  // A solved proof re-checked with no `record` (a stored solution, as an
  // exercise opens) is not an attempt, so opening a lesson passes no review.
  assert.equal((await post({ ...base, body: "intro hP\nexact hP" })).reply.solved, true);
  assert.equal(await count(), 2);
  // The first live solve is recorded and marks the exercise solved...
  assert.equal((await post({ ...base, body: "intro hP\nexact hP", record: "live" })).reply.solved, true);
  assert.equal(await count(), 3);
  assert.deepEqual((await solvedFor(db, learner)).map((r) => [r.exerciseId, r.solution]), [["prove-it", "intro hP\nexact hP"]]);
  // ...a live or board solve later the same day adds nothing...
  await post({ ...base, body: "intro hP\nexact hP", record: "live" });
  await post({ ...base, body: "intro hP\nexact hP", record: "rejected" });
  assert.equal(await count(), 3);
  // ...and a submitted one is always kept (the replay counts a repeat once).
  await post({ ...base, body: "intro hP\nexact hP", record: "submitted" });
  assert.equal(await count(), 4);
  // On a later day a solve is kept again: that is a review.
  await query("update attempts set created_at = created_at - interval '2 days'");
  await post({ ...base, body: "intro hP\nexact hP", record: "live" });
  assert.equal(await count(), 5);
  // The input ladder's rung the check was made at goes on the row (a rung
  // that is not one, or none, is kept as null).
  await post({ ...base, body: "exact hP", record: "rejected", ladder: 2 });
  await post({ ...base, body: "exact hP", record: "submitted", ladder: 9 });
  await post({ ...base, body: "exact hP", record: "submitted" });
  const rungs = (await query("select input_rung from attempts order by id desc limit 3")) as { input_rung: number | null }[];
  assert.deepEqual(rungs.map((r) => r.input_rung), [null, null, 2]);
  // So does the working time the browser sent (web/shared/clock.ts); one
  // that is not a time is kept as null.
  await post({ ...base, body: "exact hP", record: "rejected", elapsedMs: 12_345 });
  await post({ ...base, body: "exact hP", record: "submitted", elapsedMs: -5 });
  await post({ ...base, body: "exact hP", record: "submitted" });
  const times = (await query("select elapsed_ms from attempts order by id desc limit 3")) as { elapsed_ms: number | null }[];
  assert.deepEqual(times.map((r) => r.elapsed_ms), [null, null, 12_345]);
});

test("a board move Lean takes but that gets nowhere is said so and kept as a stumble; a step that moves is not", { skip }, async () => {
  const learner = await ensureLearner(db);
  const base = { lessonId: lesson.id, exerciseId: "prove-it" };
  const count = () => attemptCount(db, learner, lesson.id, "prove-it");
  const before = await count();
  // A step that changes the goals: not unchanged, not kept.
  const moved = await post({ ...base, body: "intro hP", record: "rejected" });
  assert.equal(moved.reply.unchanged, undefined);
  assert.equal(await count(), before);
  // Lean takes `skip`, and the goals after it are the goals before it.
  const nowhere = await post({ ...base, body: "intro hP\nskip", record: "rejected" });
  assert.equal(nowhere.reply.error, null);
  assert.equal(nowhere.reply.solved, false);
  assert.equal(nowhere.reply.unchanged, true);
  assert.equal(await count(), before + 1);
  const [row] = (await query("select solved, error from attempts order by id desc limit 1")) as { solved: boolean; error: string }[];
  assert.deepEqual(row, { solved: false, error: UNCHANGED });
  // Not a board move: the flag is in the reply, but a live check keeps nothing.
  assert.equal((await post({ ...base, body: "intro hP\nskip", record: "live" })).reply.unchanged, true);
  assert.equal(await count(), before + 1);
  // A body of one step that gets nowhere is compared with the statement's own goal.
  assert.equal((await post({ ...base, body: "skip", record: "rejected" })).reply.unchanged, true);
  assert.equal(await count(), before + 2);
});

test("rung 3's line is Lean's to pass: one that works is offered, one that does not is not", { skip }, async () => {
  const use = exercise("use-it");
  // On the board (the moves it offers given): a line one of the moves writes, that changes the goals.
  assert.equal(await lineProblem(use, "", "apply hPQ", use.moves), null);
  assert.equal(await lineProblem(use, "apply hPQ", "exact hP", use.moves), null);
  // An error, a line that changes nothing, and a line no move on offer writes.
  assert.ok(await lineProblem(use, "", "exact hP", use.moves));
  assert.match((await lineProblem(use, "", "skip", use.moves))!, /moves|goals/);
  assert.match((await lineProblem(use, "", "simp [hP, hPQ]", use.moves))!, /moves/);
  // Typed (no board): the same exercise takes a line no move writes.
  assert.equal(await lineProblem(use, "", "simp [hP, hPQ]"), null);
  // A typed exercise takes any line, but not a forbidden one.
  const typed = exercise("typed");
  assert.equal(await lineProblem(typed, "intro hPQ", "intro hP"), null);
  assert.match((await lineProblem(typed, "", "tauto"))!, /tauto/);
});

test("/api/tutor rung 3: a line Lean refuses is retried once, then not shown; a line it accepts makes the next check assisted", { skip }, async (t) => {
  const learner = await ensureLearner(db);
  const ex = exercise("chain");
  const context = { page: "lesson", lessonId: lesson.id, exerciseId: ex.id, body: "" };
  const tutor = async (body: unknown): Promise<TutorReply> => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: "POST", headers: {}, url: "/" }) as unknown as IncomingMessage;
    let text = "";
    const res = Object.assign(new (await import("node:events")).EventEmitter(), { destroyed: false, writeHead() { return this; }, end(c?: string) { text = c ?? ""; } }) as unknown as ServerResponse;
    await handleTutor(req, res);
    return JSON.parse(text) as TutorReply;
  };
  t.after(() => setAgent(null));
  await recordHint(db, learner, lesson.id, ex.id, 1);
  await recordHint(db, learner, lesson.id, ex.id, 2);

  const asked: string[] = [];
  setAgent(async ({ prompt }) => {
    asked.push(prompt);
    return "Close it.\nLINE: exact hQR";
  });
  const refused = await tutor({ hint: 3, context });
  assert.equal(asked.length, 2, "one retry, told why");
  assert.match(asked[1], /does not work there/);
  assert.equal(refused.line, null);
  assert.equal(refused.messages.at(-1)!.role, "note");
  // Rung 3 was not reached: a check now is not assisted.
  await post({ lessonId: lesson.id, exerciseId: ex.id, body: "exact hQR", record: "submitted" });
  assert.equal((await attemptsFor(db, learner)).at(-1)!.assisted, false);

  setAgent(async () => "Suppose P first.\nLINE: `intro hP`");
  const given = await tutor({ hint: 3, context });
  assert.equal(given.line, "intro hP");
  assert.equal(given.messages.at(-1)!.rung, 3);
  assert.match(given.messages.at(-1)!.text, /`intro hP`$/);
  const solved = await post({ lessonId: lesson.id, exerciseId: ex.id, body: ex.solution, record: "submitted" });
  assert.equal(solved.reply.solved, true);
  const last = (await attemptsFor(db, learner)).at(-1)!;
  assert.equal(last.assisted, true, "rung 3 makes the check assisted");
  assert.equal(last.solved, true);
  // Check pressed again on the same proof the same day: still assisted.
  await post({ lessonId: lesson.id, exerciseId: ex.id, body: ex.solution, record: "submitted" });
  assert.deepEqual((await attemptsFor(db, learner)).slice(-2).map((r) => r.assisted), [true, true]);
});

test("rung 3 on a proof with an error: the line is checked after the part Lean accepts", { skip }, async () => {
  const typed = exercise("typed");
  assert.equal(await acceptedPart(typed, "intro hPQ\nexact hPQ\napply h"), "intro hPQ");
  assert.equal(await acceptedPart(typed, "intro hPQ\nintro hP"), "intro hPQ\nintro hP");
  assert.equal(await acceptedPart(typed, ""), "");
  assert.equal(await lineProblem(typed, await acceptedPart(typed, "intro hPQ\nexact hPQ"), "intro hP"), null);
});

const fills = content.lessons.flatMap((l) => l.exercises.filter((e) => e.kind === "fill").map((e) => ({ lesson: l, e })));
/** The choice form, from the lessons: the gap is a move after `by` in a calc link. */
const choiceFill = content.lessons.find((l) => l.id === "math-3-calc")!.exercises.find((e) => e.id === "which-reason")!;
/** The typed form, from the lessons: the gap is a term, the reason for a calc link. */
const termFill = content.lessons.find((l) => l.id === "math-3-absolute-value")!.exercises.find((e) => e.id === "add-one")!;
/** A gap inside a move, with lines of the proof after it. */
const typedFill = { ...termFill, id: "edge", statement: "(x : ℝ) (h : |x - 3| < 1) : 2 < x", proof: "rw [<gap>] at h\nobtain ⟨h1, h2⟩ := h\nlinarith", forbid: [], solution: "abs_lt" };
const target = (reply: CheckReply) => reply.cursorGoals?.map((g) => g.target);

test("fill the gap: Lean refuses every option but the solution", { skip }, async () => {
  assert.ok(fills.length >= 2, `${fills.length} fill exercises`);
  let refused = 0;
  for (const { lesson: l, e } of fills) {
    for (const option of e.options.filter((o) => o !== e.solution)) {
      const reply = await checkExercise(leanServer(), e, option);
      assert.equal(reply.solved, false, `${l.id}/${e.id}: the option "${option}" also completes the proof`);
      refused++;
    }
  }
  assert.ok(refused >= 3, `${refused} wrong options refused`);
});

test("fill the gap: Lean judges the proof with the fill in place, and says where it went wrong", { skip }, async () => {
  assert.equal((await checkExercise(leanServer(), typedFill, " abs_lt ")).solved, true);
  // An empty gap is never solved, though the state is read with the solution in place.
  const empty = await checkExercise(leanServer(), typedFill, "  ");
  assert.deepEqual([empty.solved, empty.refusal, empty.error, empty.goals], [false, null, null, []]);

  // A fact that does not fit: the error is on the gap's line.
  const wrong = await checkExercise(leanServer(), typedFill, "abs_nonneg");
  assert.equal(wrong.solved, false);
  assert.equal(wrong.error?.line, 0);
  // A name Lean has never heard of.
  const unknown = await checkExercise(leanServer(), typedFill, "abs_window");
  assert.equal(unknown.solved, false);
  assert.match(unknown.error?.message ?? "", /abs_window/i);
  // Another fact that also does the job is accepted: there is no answer key.
  assert.equal((await checkExercise(leanServer(), typedFill, "abs_sub_lt_iff")).solved, true);
  assert.equal((await checkExercise(leanServer(), termFill, "abs_add_le _ _")).solved, true);
  // A fill Lean accepts on its own line, which breaks a later line of the
  // proof: the error is on that line, and is said in words a learner can read.
  const later = await checkExercise(leanServer(), typedFill, "abs_sub_comm");
  assert.equal(later.solved, false);
  assert.equal(later.error?.line, 1);
  assert.match(explain(later.error?.message ?? "") ?? "", /^h is not a fact with parts to take apart/);
  // The right fact for the wrong numbers.
  const swapped = await checkExercise(leanServer(), termFill, "abs_add_le 1 x");
  assert.equal(swapped.solved, false);
  assert.equal(swapped.error?.line, 0);
  // A step Lean can read that does not finish the proof.
  const weak = await checkExercise(leanServer(), { ...typedFill, proof: "<gap>" }, "skip");
  assert.deepEqual([weak.solved, weak.error], [false, null]);

  // The marker is not Lean: a proof whose gap was never filled is not a proof.
  assert.equal((await checkExercise(leanServer(), { ...typedFill, kind: "prove" }, typedFill.proof)).solved, false);
  // sorry in the gap is still sorry, and it is Lean that says so.
  const sorry = await checkExercise(leanServer(), { ...typedFill, proof: "<gap>" }, "sorry");
  assert.equal(sorry.solved, false);
  assert.ok(sorry.diagnostics.some((d) => /declaration uses .?sorry/.test(d.message)), JSON.stringify(sorry.diagnostics));
});

test("fill the gap: where a step might start", () => {
  const at = (proof: string) => gapPlaces(proof).map((p) => `${p.line}:${p.character}`);
  // The gap, then the start of its line, then the lines above set in no further.
  assert.deepEqual(at("<gap>"), ["0:0"]);
  assert.deepEqual(at("use <gap>\nnorm_num"), ["0:4", "0:0"]);
  assert.deepEqual(at("constructor\n· <gap>\n· exact hQ"), ["1:2", "0:0"]);
  assert.deepEqual(at("intro ε\n\n-- the choice\nuse <gap>"), ["3:4", "3:0", "0:0"]);
  // On the gap's line, after each word a step can follow, nearest first.
  assert.deepEqual(at("calc x + y ≤ 2 + 3 := by <gap>\n  _ = 5 := by norm_num"), ["0:25", "0:0"]);
  assert.deepEqual(at("have h : P := by exact <gap>\nexact h"), ["0:23", "0:17", "0:0"]);
  assert.deepEqual(at("cases h with\n| inl hp => exact Or.inr <gap>\n| inr hq => exact hq"), ["1:25", "1:12", "1:0", "0:0"]);
  assert.deepEqual(at("constructor <;> intro x; exact <gap>"), ["0:31", "0:25", "0:16", "0:0"]);
  // Not after a `by` whose proof a bracket has closed before the gap; a comma alone does not say so here.
  assert.deepEqual(at("exact mul_pos (by positivity) <gap>"), ["0:30", "0:0"]);
  assert.deepEqual(at("exact ⟨by exact hP, <gap>⟩"), ["0:20", "0:10", "0:0"]);
  assert.deepEqual(at("have h : P := by simp [a, b]; exact f (<gap>)"), ["0:39", "0:30", "0:17", "0:0"]);
  // A later line of a move: lines set in further are passed over, a line set in the same is not.
  assert.deepEqual(at("intro ε\nobtain ⟨N, hN⟩ :=\n  exists_nat_gt (<gap>)\nuse N"), ["2:17", "2:2", "1:0", "0:0"]);
  assert.deepEqual(at("have h : P ∧\n    Q := by\n  <gap>\nexact h"), ["2:2", "0:0"]);
  assert.deepEqual(at("constructor\ncalc a ≤ b := by\n      exact h1\n  _ ≤ c := <gap>\ntrivial"), ["3:11", "3:2", "1:0", "0:0"]);
  // Under a bullet, of either spelling: past the bullet.
  assert.deepEqual(at("constructor\n· trivial\n· obtain ⟨N, hN⟩ :=\n  f (<gap>)\n  use N"), ["3:5", "3:2", "2:2", "1:2", "0:0"]);
  assert.deepEqual(at("constructor\n. intro x\n  use <gap>"), ["2:6", "2:2", "1:2", "0:0"]);
  // No more than eight, however long the proof.
  assert.equal(at(`${"intro x\n".repeat(20)}exact f (<gap>)`).length, 8);
});

test("fill the gap: the state shown is what the missing step has to prove", { skip }, async () => {
  // A move after `by` in a calc link: the link, not the whole statement.
  assert.deepEqual(target(await checkExercise(leanServer(), choiceFill, "")), ["x + y ≤ 2 + 3"]);
  assert.deepEqual(target(await checkExercise(leanServer(), choiceFill, "gcongr")), ["x + y ≤ 2 + 3"]);
  assert.deepEqual(target(await checkExercise(leanServer(), choiceFill, "norm_num")), ["x + y ≤ 2 + 3"]);
  // A gap inside a move: the state the move starts from.
  const inside = await checkExercise(leanServer(), typedFill, "");
  assert.deepEqual(target(inside), ["2 < x"]);
  assert.deepEqual(inside.cursorGoals?.[0].hypotheses.map((h) => h.type), ["ℝ", "|x - 3| < 1"]);
  // A gap under a bullet: that case alone.
  const bullet = { ...typedFill, statement: "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q", proof: "constructor\n· <gap>\n· exact hQ", solution: "exact hP" };
  assert.deepEqual(target(await checkExercise(leanServer(), bullet, "")), ["P"]);
  assert.deepEqual(target(await checkExercise(leanServer(), bullet, "exact hQ")), ["P"]);
  // A gap that is a term has no state of its own: the start of its line.
  assert.deepEqual(target(await checkExercise(leanServer(), termFill, "")), ["|x + 1| ≤ |x| + 1"]);
  // A gap inside a move with no move inside it: Lean's state there is the
  // one the move leaves, which shows what the fill did. The state before the
  // line is shown, with the gap empty and with a choice in it.
  const witness = { ...typedFill, statement: ": ∃ n : ℕ, n > 3", proof: "use <gap>\nnorm_num", solution: "4", options: ["2", "4"] };
  assert.deepEqual(target(await checkExercise(leanServer(), witness, "")), ["∃ n, n > 3"]);
  assert.deepEqual(target(await checkExercise(leanServer(), witness, "2")), ["∃ n, n > 3"]);
  const named = { ...typedFill, statement: "(ε : ℝ) : ∃ N : ℕ, 2 / ε < N", proof: "obtain ⟨N, hN⟩ := exists_nat_gt (<gap>)\nuse N", solution: "2 / ε" };
  const unnamed = await checkExercise(leanServer(), named, "");
  assert.deepEqual(target(unnamed), ["∃ N, 2 / ε < ↑N"]);
  assert.deepEqual(unnamed.cursorGoals?.[0].hypotheses.map((h) => h.type), ["ℝ"]);
  // The same with the move over two lines: the start of the gap's line is
  // inside the move too, and the state is the one the move starts from.
  const wrapped = await checkExercise(leanServer(), { ...named, proof: "obtain ⟨N, hN⟩ :=\n  exists_nat_gt (<gap>)\nuse N" }, "");
  assert.deepEqual(target(wrapped), ["∃ N, 2 / ε < ↑N"]);
  assert.deepEqual(wrapped.cursorGoals?.[0].hypotheses.map((h) => h.type), ["ℝ"]);
  // Under a bullet, of either spelling: that case alone, as it was before the move.
  for (const dot of ["·", "."]) {
    const cased = await checkExercise(leanServer(), { ...named, statement: "(ε : ℝ) : True ∧ ∃ N : ℕ, 2 / ε < N", proof: `constructor\n${dot} trivial\n${dot} obtain ⟨N, hN⟩ := exists_nat_gt (<gap>)\n  use N` }, "");
    assert.deepEqual(target(cased), ["∃ N, 2 / ε < ↑N"]);
    assert.deepEqual(cased.cursorGoals?.[0].hypotheses.map((h) => h.type), ["ℝ"]);
  }
  // A move that closes its goal with the fill leaves the next goal, whatever
  // the fill: the same state for every fill, and still not what the fill has
  // to prove. The state before the move is shown, on one line or two.
  const closes = { ...typedFill, statement: "(P Q : Prop) (hP : P) (hQ : Q) : P ∧ Q", proof: "constructor\nexact <gap>\nexact hQ", solution: "hP", options: ["hP", "hQ"] };
  assert.deepEqual(target(await checkExercise(leanServer(), closes, "")), ["P", "Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), closes, "hQ")), ["P", "Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, proof: "constructor\nexact\n  <gap>\nexact hQ" }, "")), ["P", "Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, statement: "(P : Prop) (hP : P) : P ∧ True", proof: "exact\n  ⟨<gap>, trivial⟩" }, "")), ["P ∧ True"]);
  // A gap after a term's `=>` is in a term, though it looks like a step: Lean's
  // state there is the one the move leaves (the next goal, or none). The state
  // before the move is shown.
  const lam = { ...typedFill, statement: "(P Q : Prop) (hQ : Q) : (P → P) ∧ Q", proof: "constructor\nexact fun x => <gap>\nexact hQ", solution: "x", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), lam, "")), ["P → P", "Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...lam, proof: "constructor\nexact fun x =>\n  <gap>\nexact hQ" }, "")), ["P → P", "Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...lam, proof: "refine ⟨fun x => <gap>, ?_⟩\nexact hQ" }, "")), ["(P → P) ∧ Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...lam, statement: "(P : Prop) : P → P", proof: "exact fun x =>\n  <gap>" }, "")), ["P → P"]);
  // A calc link after a link that took more than one line: the calc, not what is left after it.
  const link = { ...typedFill, statement: "(a b c : ℕ) (h1 : a ≤ b) (h2 : b ≤ c) : a ≤ c ∧ True", proof: "constructor\ncalc a ≤ b := by\n      exact h1\n  _ ≤ c := <gap>\ntrivial", solution: "h2", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), link, "")), ["a ≤ c", "True"]);
  // A `have` over two lines, the second set in further than its block: the block's goal.
  const have = { ...typedFill, statement: "(P Q : Prop) (hP : P) (hQ : Q) : Q ∧ P", proof: "have h : P ∧\n    Q := by\n  <gap>\nexact ⟨h.2, h.1⟩", solution: "exact ⟨hP, hQ⟩", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), have, "")), ["P ∧ Q"]);
  // A move under a bullet whose second line is set in no further than its first: the move's start.
  const flush = await checkExercise(leanServer(), { ...named, statement: "(ε : ℝ) : True ∧ ∃ N : ℕ, 2 / ε < N", proof: "constructor\n· trivial\n· obtain ⟨N, hN⟩ :=\n  exists_nat_gt (<gap>)\n  use N" }, "");
  assert.deepEqual(target(flush), ["∃ N, 2 / ε < ↑N"]);
  // A gap in a proof inside a move's term, on a later line of the move: that proof's own goal.
  const inner = { ...typedFill, statement: "(P Q : Prop) (hP : P) (hQ : Q) : Q ∧ P", proof: "have h : P :=\n  id\n    (by exact <gap>)\nexact ⟨hQ, h⟩", solution: "hP", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), inner, "")), ["P"]);
  // The same places whatever the reference fill is: one that ends in a proof of its own changes nothing.
  assert.deepEqual(target(await checkExercise(leanServer(), { ...link, solution: "by exact h2" }, "")), ["a ≤ c", "True"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...lam, solution: "id <| by exact x" }, "")), ["P → P", "Q"]);
  // A step that leaves the state as it was (`show`) is still a step: its own state, not an earlier step's or another case's.
  const shown = { ...typedFill, statement: "(P : ℕ → Prop) (h : ∀ n, P n) : ∀ n, P n", proof: "intro n\nshow <gap>\nexact h n", solution: "P n", options: [] };
  for (const proof of [shown.proof, "intro n\n<gap>\nexact h n"]) {
    const state = await checkExercise(leanServer(), { ...shown, proof, solution: proof === shown.proof ? "P n" : "show P n" }, "");
    assert.deepEqual(target(state), ["P n"]);
    assert.deepEqual(state.cursorGoals?.[0].hypotheses.map((x) => x.type), ["ℕ → Prop", "∀ (n : ℕ), P n", "ℕ"]);
  }
  const cased = { ...shown, statement: "(P : ℕ → Prop) (h : ∀ n, P n) (n : ℕ) : True ∧ P n", proof: "constructor\n· trivial\n· show <gap>\n  exact h n" };
  assert.deepEqual(target(await checkExercise(leanServer(), cased, "")), ["P n"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...cased, statement: "(P : Prop) (hP : P) : P", proof: "show <gap>; exact hP", solution: "P" }, "")), ["P"]);
  // After `by` or `;` on the gap's line: the step there, not the line's first.
  assert.deepEqual(target(await checkExercise(leanServer(), { ...inner, proof: "have h : P := by exact <gap>\nexact ⟨hQ, h⟩" }, "")), ["P"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, proof: "constructor; exact <gap>\nexact hQ" }, "")), ["P", "Q"]);
  // A proof inside a term that closed before the gap is a step, and not one the gap is in: the move's own start.
  const args = { ...typedFill, statement: "(a b : ℝ) (ha : 0 < a) (hb : 0 < b) : 0 < a * b", proof: "exact mul_pos (by positivity) <gap>", solution: "hb", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), args, "")), ["0 < a * b"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, proof: "exact ⟨by exact hP, <gap>⟩", solution: "hQ" }, "")), ["P ∧ Q"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, statement: "(P Q : Prop) (hP : P) (hQ : Q) : Q ∧ P", proof: "have h : P ∧ Q := ⟨by exact hP, <gap>⟩\nexact ⟨h.2, h.1⟩", solution: "hQ" }, "")), ["Q ∧ P"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...typedFill, statement: "(x : ℝ) (h : x = 2) : x = 1 + 1", proof: "rw [show (1:ℝ) + 1 = 2 by norm_num, <gap>]", solution: "h", options: [] }, "")), ["x = 1 + 1"]);
  const arms = await checkExercise(leanServer(), { ...typedFill, statement: "(P Q : Prop) (h : P ∨ Q) : Q ∨ P", proof: "exact match h with | .inl a => by exact Or.inr a | .inr b => <gap>", solution: "Or.inl b", options: [] }, "");
  assert.deepEqual(arms.cursorGoals?.[0].hypotheses.map((x) => x.names.join(" ")), ["P Q", "h"]);
  // The same when the closed proof is what the gap's line starts with.
  assert.deepEqual(target(await checkExercise(leanServer(), { ...closes, statement: "(P Q : Prop) (hQ : Q) : (P → P) ∧ Q", proof: "exact ⟨fun h => by\n  exact h, <gap>⟩", solution: "hQ" }, "")), ["(P → P) ∧ Q"]);
  // Where a name goes Lean does not read what is in the gap, and cannot say what is in reach of it:
  // the start of its move, before the name is given, and not a proof that closed before it on its line.
  const intro = await checkExercise(leanServer(), { ...typedFill, statement: "(P : Prop) : P → P", proof: "intro <gap>\nexact hp", solution: "hp", options: [] }, "");
  assert.deepEqual(target(intro), ["P → P"]);
  const binder = { ...typedFill, statement: "(P : Prop) : True ∧ (P → P)", proof: "exact ⟨by trivial, fun <gap> => x⟩", solution: "x", options: [] };
  assert.deepEqual(target(await checkExercise(leanServer(), binder, "")), ["True ∧ (P → P)"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...binder, proof: "refine ⟨by trivial, fun <gap> => ?_⟩\nexact hp", solution: "hp" }, "")), ["True ∧ (P → P)"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...binder, proof: "refine ⟨by trivial, ?_⟩; intro <gap>\nexact hp", solution: "hp" }, "")), ["P → P"]);
  // The same when that proof closed on an earlier line, with a comma or a bracket.
  assert.deepEqual(target(await checkExercise(leanServer(), { ...binder, proof: "refine ⟨by\n  trivial,\n  fun <gap> => ?_⟩\nexact hp", solution: "hp" }, "")), ["True ∧ (P → P)"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...binder, proof: "exact And.intro (by\n  trivial) fun <gap> => x" }, "")), ["True ∧ (P → P)"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...typedFill, statement: "(x : ℝ) (h : x = 2) : x = 1 + 1", proof: "rw [show (1:ℝ) + 1 = 2 by\n    norm_num,\n    <gap>]", solution: "h", options: [] }, "")), ["x = 1 + 1"]);
  // A comma with no bracket around the step is the step's own: its state, with what the step before it left.
  const comma = { ...typedFill, statement: "(a b : ℕ) (h : a = b ∧ True) : ∃ x, a = x", proof: "have t : True := trivial\nuse b, h.<gap>", solution: "1", options: [] };
  assert.equal((await checkExercise(leanServer(), comma, "1")).solved, true);
  const used = await checkExercise(leanServer(), comma, "");
  assert.deepEqual(target(used), ["∃ x, a = x"]);
  assert.deepEqual(used.cursorGoals?.[0].hypotheses.map((x) => x.names.join(" ")), ["a b", "h", "t"]);
  const forall = { ...typedFill, statement: "(a : ℕ → ℝ) : (∀ n, 0 ≤ a n ∧ True) → 0 ≤ a 0", proof: "intro h\nhave key : ∀ n, 0 ≤ a n := fun n => (h n).<gap>\nexact key 0", solution: "1", options: [] };
  assert.equal((await checkExercise(leanServer(), forall, "1")).solved, true);
  assert.deepEqual((await checkExercise(leanServer(), forall, "")).cursorGoals?.[0].hypotheses.map((x) => x.names.join(" ")), ["a", "h"]);
  // A bracket in a comment is not one of the proof's.
  const noted = await checkExercise(leanServer(), { ...named, statement: "(ε : ℝ) : ∃ N : ℕ, 2 / ε < N", proof: "have t : True := trivial\nobtain ⟨N, hN⟩ := -- 1) choose N\n  exists_nat_gt (<gap>)\nuse N" }, "");
  assert.deepEqual(target(noted), ["∃ N, 2 / ε < ↑N"]);
  assert.deepEqual(noted.cursorGoals?.[0].hypotheses.map((x) => x.names.join(" ")), ["ε", "t"]);
  assert.deepEqual(target(await checkExercise(leanServer(), { ...comma, proof: "-- the witness (b\nhave t : True := trivial\nuse b, h.<gap>" }, "")), ["∃ x, a = x"]);
  // A name gap in a proof inside a bracket: read with a name in it, so the lines after it are still the proof's.
  const pattern = { ...typedFill, statement: "(h : ∃ n : ℕ, n = 1) : (∃ m : ℕ, m = 1) ∧ True", proof: "exact And.intro (by\n  obtain ⟨n, <gap>⟩ := h\n  exact ⟨n, hn⟩) trivial", solution: "hn", options: [] };
  assert.equal((await checkExercise(leanServer(), pattern, "hn")).solved, true);
  assert.deepEqual(target(await checkExercise(leanServer(), pattern, "")), ["∃ m, m = 1"]);
  // Nor in `rw [<gap>]`: still the step after `by` on its line, when nothing between them says that proof is over.
  const rewrite = { ...typedFill, statement: "(x : ℝ) (h : x = 2) : x + 0 = 1 + 1", proof: "have h2 : x = 1 + 1 := by rw [<gap>]; norm_num\nsimpa using h2", solution: "h", options: [] };
  assert.equal((await checkExercise(leanServer(), rewrite, "h")).solved, true);
  assert.deepEqual(target(await checkExercise(leanServer(), rewrite, "")), ["x = 1 + 1"]);
  // The state beside a typed fill is the empty gap's, right or wrong, and the marking step is in neither.
  const beside = await checkExercise(leanServer(), closes, "hQ");
  assert.equal(beside.solved, false);
  assert.ok(sameGoals(beside.cursorGoals!, (await checkExercise(leanServer(), closes, "")).cursorGoals!));
  assert.ok(!JSON.stringify(beside).includes("lii_here"));
  // A refusal that needs no Lean does not ask it.
  const never = { check: () => assert.fail("Lean was asked") } as unknown as ReturnType<typeof leanServer>;
  assert.match((await checkExercise(never, { ...closes, proof: "constructor\nexact (<gap>\nexact hQ" }, "hP)")).refusal ?? "", /./);
  assert.match((await checkExercise(never, { ...closes, proof: "constructor\nexact  <gap>\nexact hQ" }, "hR")).refusal ?? "", /not one of the choices/);
  // A term gap whose fill is a proof after `by` is still a term: the start of its line, whatever is typed.
  const byTerm = { ...choiceFill, proof: choiceFill.proof.replace("by <gap>", "<gap>"), solution: `by ${choiceFill.solution}`, options: [] };
  assert.notEqual(byTerm.proof, choiceFill.proof);
  assert.deepEqual(target(await checkExercise(leanServer(), byTerm, "")), ["x + y ≤ 5"]);
  // Every fill exercise of the lessons shows a state, the same beside every
  // choice, with nothing of the server's marking in it; and for the ones
  // here, the state before the gap's step, which was read off the proofs by
  // hand (four of them showed their answer before `lii-u2i`).
  const expected: Record<string, string[]> = {
    "logic-1-truth-tables neither": ["False", "False"],
    "math-3-calc which-reason": ["x + y ≤ 2 + 3"],
    "math-3-absolute-value add-one": ["|x + 1| ≤ |x| + 1"],
    "math-3-cases choose-split": ["x ≤ |x|"],
    "lean-4-sets-are-predicates either-way": ["{n | n = 2 ∨ n = 4} ⊆ {n | Even n}"],
    "math-5-epsilon-n find-n": ["∃ N, ∀ n ≥ N, |1 / (↑n + 1) - 0| < 1 / 10"],
    "math-5-limit-proofs which-n": ["∃ N, ∀ n ≥ N, |v n - 0| < ε"],
    "math-5-sums-products product-split": ["|x * y - L * M| ≤ |x| * |y - M| + |M| * |x - L|"],
    "math-5-sums-products product": ["∃ N, ∀ n ≥ N, |a n * b n - L * M| < ε"],
  };
  for (const name of Object.keys(expected)) assert.ok(fills.some(({ lesson, e }) => `${lesson.id} ${e.id}` === name), `${name} is no longer a fill exercise`);
  for (const { lesson, e } of fills) {
    const name = `${lesson.id} ${e.id}`;
    const empty = await checkExercise(leanServer(), e, "");
    assert.ok(empty.cursorGoals?.length, `${name} shows no state at its gap`);
    assert.ok(!JSON.stringify(empty).includes("lii_"), `${name} shows the server's marking`);
    if (expected[name]) assert.deepEqual(target(empty), expected[name], name);
    for (const fill of [...e.options.filter((o) => o !== "sorry"), ...(e.options.length ? [] : ["sorry"])]) {
      const beside = (await checkExercise(leanServer(), e, fill)).cursorGoals ?? [];
      assert.ok(sameGoals(empty.cursorGoals!, beside), `${name}: the state beside "${fill}" is not the state at the empty gap`);
    }
  }
});

test("fill the gap: a fill stays in its gap, and a choice must be one on offer", { skip }, async () => {
  for (const [fill, why] of [
    ["abs_lt] at h\nobtain ⟨h1, h2⟩ := h\nlinarith\n--", /one line/],
    ["abs_lt] at h; obtain ⟨h1, h2⟩ := h; linarith --", /comment/],
    ["abs_lt] at h; obtain ⟨h1, h2⟩ := h; linarith; simp [", /closes a bracket/],
    ['abs_lt, "', /string is opened/],
    ["abs_lt, show True by run_tac pure ()", /run_tac/],
  ] as const) {
    const reply = await checkExercise(leanServer(), typedFill, fill);
    assert.equal(reply.solved, false, fill);
    assert.match(reply.refusal ?? "", why, fill);
  }
  // The choice form takes what it offers and nothing else, though Lean would accept it.
  assert.equal((await checkExercise(leanServer(), choiceFill, "gcongr")).solved, true);
  const typedIn = await checkExercise(leanServer(), choiceFill, "linarith");
  assert.equal(typedIn.solved, false);
  assert.match(typedIn.refusal ?? "", /not one of the choices/);
  assert.equal((await checkExercise(leanServer(), { ...choiceFill, options: [] }, "linarith")).solved, true);
  // The forbid list is about the fill: the proof around it uses linarith freely.
  assert.equal((await checkExercise(leanServer(), { ...typedFill, forbid: ["linarith", "abs_sub_lt_iff"] }, "abs_lt")).solved, true);
  const banned = await checkExercise(leanServer(), { ...typedFill, forbid: ["abs_lt"] }, "abs_lt");
  assert.deepEqual([banned.solved, banned.forbidden], [false, ["abs_lt"]]);
  const lazy = await checkExercise(leanServer(), termFill, "by simp");
  assert.deepEqual([lazy.solved, lazy.forbidden], [false, ["simp"]]);
});

test("/api/check on a fill-the-gap exercise takes the fill, and records it", { skip }, async () => {
  const learner = await ensureLearner(db);
  const base = { lessonId: "math-3-absolute-value", exerciseId: "add-one" };
  const count = () => attemptCount(db, learner, base.lessonId, base.exerciseId);
  // Looking at the empty gap is not an attempt, however it is sent.
  assert.equal((await post({ ...base, body: "" })).reply.solved, false);
  assert.equal((await post({ ...base, body: "  ", record: "submitted" })).reply.solved, false);
  assert.equal(await count(), 0);
  assert.equal((await post({ ...base, body: "abs_nonneg x", record: "submitted" })).reply.solved, false);
  assert.equal(await count(), 1);
  assert.equal((await post({ ...base, body: " abs_add_le x 1 ", record: "submitted" })).reply.solved, true);
  assert.equal(await count(), 2);
  // What is kept is the learner's fill, not the proof it went into, and not the spaces around it.
  assert.deepEqual((await solvedFor(db, learner)).filter((r) => r.exerciseId === "add-one").map((r) => r.solution), ["abs_add_le x 1"]);
});

test("the exercise examples in the reference are real: Lean accepts each solution and refuses each other option", { skip }, async () => {
  let checked = 0;
  for (const [kind, spec] of Object.entries(EXERCISES)) {
    for (const [i, example] of spec.examples.entries()) {
      const tf = kind === "truefalse" ? trueFalseOf(example) : null;
      const e = {
        ...exercise("use-it"),
        given: "",
        moves: [],
        forbid: [],
        proof: "",
        options: [],
        ...example,
        kind,
        id: `${kind}-${i}`,
        ...(tf ? { truefalse: tf.spec, solution: tf.solution } : {}),
        ...(kind === "predict" ? { predict: { before: example.before ?? "", move: example.move } } : {}),
        ...(kind === "flaw" ? { steps: example.steps, solution: String(example.flaw), statement: "" } : {}),
        ...(kind === "match" ? { pairs: { english: example.english, lean: example.lean }, solution: (example.english as string[]).map((_, j) => j).join(","), statement: "" } : {}),
      } as Exercise;
      assert.deepEqual((await checkSolution(leanServer(), e)).problems, [], `${kind} example ${i + 1}`);
      if (kind === "prove" && example.mode === "board") assert.ok((await replay(`${kind} example ${i + 1}`, e)) > 0);
      checked++;
    }
  }
  assert.ok(checked >= 12);
});

test("predict, read and match: Lean decides a prediction, the author's answer a reading, and npm test holds both to Lean", { skip }, async () => {
  const lean = leanServer();
  const base = { ...exercise("use-it"), given: "", moves: [], forbid: [], proof: "", options: [], mode: "typed" } as Exercise;
  const [first, second] = EXERCISES.predict.examples;
  const predict = (ex: Record<string, unknown>, more: Partial<Exercise> = {}) =>
    ({ ...base, ...ex, kind: "predict", id: "pr", predict: { before: (ex.before as string) ?? "", move: ex.move as string }, ...more }) as Exercise;
  const p1 = predict(first);
  // Nothing chosen: the state before the move, to show.
  const start = await checkExercise(lean, p1, "");
  assert.equal(goalsText(start.cursorGoals), "p q : Prop\nhp : p\nhpq : p → q\n⊢ q");
  // The right state, written another way, is right; a wrong one is not, and Lean's real state comes back.
  assert.equal((await checkExercise(lean, p1, "hpq : p → q\nhp : p\np q : Prop\n⊢  p")).solved, true);
  const wrong = await checkExercise(lean, p1, (first.options as string[])[2]);
  assert.equal(wrong.solved, false);
  assert.equal(goalsText(wrong.goals), "p q : Prop\nhp : p\nhpq : p → q\n⊢ p");
  // A move that finishes the proof leaves no goals.
  const done = predict({ ...first, move: "exact hpq hp", options: ["no goals", "⊢ q"], solution: "no goals" });
  assert.equal((await checkExercise(lean, done, "no goals")).solved, true);
  // The content check refuses a prediction whose solution is not Lean's state, and one where another option is Lean's too.
  assert.deepEqual((await checkSolution(lean, predict(second))).problems, []);
  const misread = predict({ ...second, solution: (second.options as string[])[1] });
  assert.match((await checkSolution(lean, misread)).problems.join("\n"), /reference solution is not accepted/);
  const twice = predict({ ...first, options: [...(first.options as string[]), "hp : p\nhpq : p → q\np q : Prop\n⊢ p"] });
  assert.match((await checkSolution(lean, twice)).problems.join("\n"), /Lean also accepts the option/);
  // A bullet's move leaves the other case open, though the end of the body shows no goal: that case is the state.
  const bullet = predict({ says: "s", statement: "(p q : Prop) (hp : p) (hq : q) : p ∧ q", before: "constructor", move: "· exact hp", options: ["no goals", "p q : Prop\nhp : p\nhq : q\n⊢ q"], solution: "p q : Prop\nhp : p\nhq : q\n⊢ q" });
  assert.equal((await checkExercise(lean, bullet, "no goals")).solved, false);
  assert.deepEqual((await checkSolution(lean, bullet)).problems, []);
  // Lines that step outside a proof are never run, so nothing is marked right, and the content check says why.
  const escaping = predict({ ...first, move: "native_decide", options: ["no goals", "⊢ q"], solution: "no goals" });
  const escaped = await checkExercise(lean, escaping, "no goals");
  assert.equal(escaped.solved, false);
  assert.match(escaped.refusal!, /^The move fails in this exercise/);
  assert.match((await checkSolution(lean, escaping)).problems.join("\n"), /reference solution is not accepted/);
  // A move that fails is the exercise's fault, said in words.
  assert.match((await checkExercise(lean, predict({ ...first, move: "exact hp" }), "⊢ p")).refusal!, /^The move fails in this exercise/);
  // Read and match: marked against the author's answer, and their Lean must be Lean that Lean reads.
  const read = { ...base, ...EXERCISES.read.examples[0], kind: "read", id: "rd" } as Exercise;
  assert.equal((await checkExercise(lean, read, read.solution)).solved, true);
  assert.equal((await checkExercise(lean, read, read.options[1])).solved, false);
  assert.deepEqual((await checkSolution(lean, read)).problems, []);
  assert.match((await checkSolution(lean, { ...read, statement: "(f : ℕ → ℕ) : ∀ n, ∃ m, f m > nope" })).problems.join("\n"), /Lean cannot read/);
  // A one-letter name never bound is a typo, not a variable Lean may invent.
  assert.match((await checkSolution(lean, { ...read, statement: "(f : ℕ → ℕ) : ∀ n, ∃ m, f m > k" })).problems.join("\n"), /Lean cannot read/);
  const m = EXERCISES.match.examples[0] as { english: string[]; lean: string[] };
  const match = { ...base, kind: "match", id: "mt", statement: "", pairs: { english: m.english, lean: m.lean }, solution: "0,1,2" } as Exercise;
  assert.equal((await checkExercise(lean, match, "0,1,2")).solved, true);
  assert.equal((await checkExercise(lean, match, "1,0,2")).solved, false);
  assert.match((await checkExercise(lean, match, "0,0,2")).refusal!, /exactly one sentence/);
  assert.deepEqual((await checkSolution(lean, match)).problems, []);
  assert.match((await checkSolution(lean, { ...match, pairs: { english: m.english, lean: ["∀ n : ℕ, ∃ m, m >", "True", "False"] } })).problems.join("\n"), /Lean cannot read/);
  // Spot the flaw: the wrong step's number, marked against the author's; rung 3 names it.
  const f = EXERCISES.flaw.examples[0] as { steps: string[]; flaw: number };
  const flaw = { ...base, kind: "flaw", id: "fl", statement: "", steps: f.steps, solution: String(f.flaw) } as Exercise;
  assert.equal((await checkExercise(lean, flaw, "5")).solved, true);
  assert.equal((await checkExercise(lean, flaw, "6")).solved, false);
  assert.deepEqual((await checkSolution(lean, flaw)).problems, []);
  assert.equal(await lineProblem(flaw, "", "Step 5"), null);
  assert.notEqual(await lineProblem(flaw, "", "Step 6"), null);
  assert.notEqual(await lineProblem(flaw, "", "Steps 5 and 6"), null);
  // The Tutor's rung 3 is the answer, checked as the app would.
  assert.equal(await lineProblem(p1, "", "p q : Prop; hpq : p → q; hp : p ⊢ p"), null);
  assert.notEqual(await lineProblem(p1, "", "p q : Prop; hp : p ⊢ p"), null, "a fact missing");
  assert.notEqual(await lineProblem(p1, "", "p q : Prop; hp : p; hpq : p → q ⊢ q"), null);
  assert.equal(await lineProblem(read, "", read.solution), null);
  assert.notEqual(await lineProblem(read, "", read.options[1]), null);
  assert.equal(await lineProblem(match, "", `${m.english[1]} ↔ ${m.lean[1]}`), null);
  assert.notEqual(await lineProblem(match, `${m.english[1]} ↔ ${m.lean[1]}`, `${m.english[1]} ↔ ${m.lean[1]}`), null, "a pair the learner already has");
  assert.notEqual(await lineProblem(match, "", `${m.english[1]} ↔ ${m.lean[0]}`), null);
});

test("true or false: Lean decides each side; the wrong side is answered at once, values that are no counterexample are refused, and a proof is a proof", { skip }, async () => {
  const make = (example: Record<string, unknown>) => {
    const tf = trueFalseOf(example);
    return { ...exercise("use-it"), kind: "truefalse", mode: "typed", given: "", moves: [], forbid: [], proof: "", options: [], ...example, id: "tf", truefalse: tf.spec, solution: tf.solution } as Exercise;
  };
  const [falseOne, trueOne, byProof] = EXERCISES.truefalse.examples.map(make);
  const lean = leanServer();
  const ask = (e: Exercise, answer: string) => checkExercise(lean, e, answer);
  // The wrong side: refused with the exercise's why, and Lean is not asked.
  assert.match((await ask(falseOne, "true\nomega")).refusal!, /^This claim is false, so it cannot be proved[\s\S]*At n = 1/);
  assert.match((await ask(trueOne, "false: 3")).refusal!, /^This claim is true, so no counterexample can exist/);
  // The right side, nothing written yet: not solved, nothing refused.
  const bare = await ask(falseOne, "false");
  assert.deepEqual([bare.solved, bare.refusal], [false, null]);
  // Values: a counterexample is accepted; one that is not is refused in words; a non-number, or the wrong count, never reaches Lean.
  assert.equal((await ask(falseOne, "false: 1")).solved, true);
  const holds = await ask(falseOne, "false: 5");
  assert.equal(holds.solved, false);
  assert.match(holds.refusal!, /^Lean could not show that the claim fails at n = 5: these values may not be a counterexample/);
  assert.match((await ask(falseOne, "false: x")).refusal!, /“x” is not a number/);
  assert.match((await ask(byProof, "false: 1")).refusal!, /^This claim has 2 variables, a, b: give a value for each/);
  // A value Lean cannot read as the variable's type is Lean's to refuse.
  assert.equal((await ask(falseOne, "false: -1")).solved, false);
  // With witness: proof, the learner's lines must prove False from hc; the server's lines are not theirs.
  assert.equal((await ask(byProof, "false: 1, 1\nnorm_num at hc")).solved, true);
  const wrongProof = await ask(byProof, "false: 1, 1\nexact hc");
  assert.equal(wrongProof.solved, false);
  assert.equal(wrongProof.error?.line, 0, "the error is on the learner's first line, not the server's");
  // The values must really be a counterexample: at a = b = 0 nothing proves False,
  // not even the claim at other values, since the server clears it after taking these.
  assert.equal((await ask(byProof, "false: 0, 0\nnorm_num at hc")).solved, false);
  assert.equal((await ask(byProof, "false: 0, 0\nexact absurd (hall 1 1) (by norm_num)")).solved, false);
  // Proof lines without values are asked for the values; a fraction is not a natural number.
  assert.match((await ask(byProof, "false\nnorm_num at hc")).refusal!, /give a value for each/);
  assert.match((await ask(falseOne, "false: 1/2")).refusal!, /not a whole number/);
  // An error is underlined on the learner's own line, not the server's.
  const ranged = wrongProof.diagnostics.filter((d) => d.range);
  assert.ok(ranged.length > 0 && ranged.every((d) => d.range!.start.line === d.line), "every underline is on the line it names, in the learner's own lines");
  // The Tutor's rung 3 gives a counterexample's values, and Lean checks them, with or without the proof being the learner's.
  assert.equal(await lineProblem(byProof, "", "1, 1"), null);
  assert.notEqual(await lineProblem(byProof, "", "0, 0"), null);
  assert.equal(await lineProblem(falseOne, "", "1"), null);
  assert.notEqual(await lineProblem(falseOne, "", "4"), null);
  // The true side is the statement's own proof.
  assert.equal((await ask(trueOne, trueOne.solution)).solved, true);
  assert.equal((await ask(trueOne, "true\nsimp")).solved, false);
  // An escape is refused on either side.
  assert.ok((await ask(byProof, "false: 1, 1\nrun_tac pure ()")).refusal);
  assert.ok((await ask(trueOne, "true\n)\n#eval 1")).refusal);
});

test("the complete lesson in docs/CONTENT.md is real: Lean accepts its solutions and refuses its other option", { skip }, async () => {
  const { dir } = documentedLesson();
  try {
    const pass = await checkWithLean(leanServer(), loadContent(dir), { dir });
    assert.deepEqual(pass.problems, []);
    assert.deepEqual([pass.counts.lessons, pass.counts.solutions, pass.counts.options], [1, 2, 1]);
    for (const e of loadContent(dir).lessons[0]!.exercises.filter((x) => x.mode === "board")) assert.ok((await replay(`CONTENT.md/${e.id}`, e)) > 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a failure of Lean reaches the browser as a 503 with its own sentence and a code", () => {
  const timeout = leanError(new LeanTimeout("Lean took longer than 20 seconds on this and gave up.")) as HttpError;
  assert.deepEqual([timeout.status, timeout.code, timeout.message], [503, "lean_timeout", "Lean took longer than 20 seconds on this and gave up."]);
  const down = leanError(new LeanUnavailable("Lean is stopped.")) as HttpError;
  assert.deepEqual([down.status, down.code, down.message], [503, "lean_unavailable", "Lean is stopped."]);
  // Anything else is a bug of ours and stays one.
  const bug = new TypeError("x is not a function");
  assert.equal(leanError(bug), bug);
});

test("/api/lean says what Lean is doing, and /api/lean/restart starts it again", { skip }, async () => {
  const ask = async (method: string, url: string) => {
    let status = 0;
    let text = "";
    const res = { writeHead: (code: number) => ((status = code), res), end: (chunk?: string) => void (text = chunk ?? ""), on: () => res } as unknown as ServerResponse;
    await handleLean(Object.assign(Readable.from([]), { method, headers: {}, url }) as unknown as IncomingMessage, res);
    return { status, reply: JSON.parse(text) as LeanStatus & { error?: string } };
  };
  await checkExercise(leanServer(), exercise("use-it"), "exact hPQ hP");
  for (const url of ["/", "", "/status", "/status?x=1"]) {
    const { status, reply } = await ask("GET", url);
    assert.equal(status, 200, url);
    assert.deepEqual({ state: reply.state, installed: reply.installed, problem: reply.problem }, { state: "ready", installed: true, problem: null }, url);
    assert.match(reply.toolchain ?? "", /^leanprover\/lean4:v/);
  }
  assert.equal((await ask("POST", "/")).status, 405);
  assert.equal((await ask("GET", "/restart")).status, 405);
  assert.equal((await ask("GET", "/elsewhere")).status, 404);
  // Restarting answers once the new server is up; its library is still loading.
  const restarted = await ask("POST", "/restart");
  assert.equal(restarted.status, 200);
  assert.equal(restarted.reply.state, "restarting");
  // And a check after it works.
  assert.equal((await checkExercise(leanServer(), exercise("use-it"), "exact hPQ hP")).solved, true);
  assert.equal((await ask("GET", "/")).reply.state, "ready");
});

test("/api/check refuses an exercise that does not exist", { skip }, async () => {
  await assert.rejects(post({ lessonId: lesson.id, exerciseId: "nope", body: "" }), /no such exercise/);
  await assert.rejects(post({ lessonId: lesson.id, exerciseId: "use-it" }), /required/);
});

test("the Playground reports everything Lean says, linters' remarks included, and grades nothing", { skip }, async () => {
  const source = "import Mathlib\n\nexample (P Q : Prop) (hP : P) (hQ : Q) : P := hP\n\n#check Nat.succ\n";
  const { status, reply } = await call<PlaygroundReply>(handlePlayground, { source, cursor: { line: 2, character: 0 } });
  assert.equal(status, 200);
  const unused = reply.diagnostics.find((d) => /`hQ` is not explicitly referenced/.test(d.message));
  assert.equal(unused?.severity, "warning");
  assert.match(unused?.message ?? "", /This linter can be disabled/);
  assert.ok(reply.diagnostics.some((d) => d.severity === "info" && d.line === 4), "the #check answer is there too");
  assert.equal("solved" in reply, false);
});

test("every move's example in the Lab is real: Lean accepts it, and shows the opening goal where the cursor starts", { skip }, async () => {
  for (const [tactic, example] of Object.entries(TACTIC_EXAMPLES)) {
    const { status, reply } = await call<PlaygroundReply>(handlePlayground, { source: labSource(example.lean), cursor: { line: LAB_FIRST_LINE + 1, character: 0 } });
    assert.equal(status, 200, tactic);
    assert.deepEqual(reply.diagnostics.filter((d) => d.severity !== "info"), [], `the example for ${tactic}`);
    assert.equal(reply.cursorGoals?.length, 1, `${tactic}: one goal before the first line of the proof`);
  }
  // exact? answers with the fact it found, which is the point of its example.
  const found = await call<PlaygroundReply>(handlePlayground, { source: labSource(TACTIC_EXAMPLES["exact?"].lean) });
  assert.ok(found.reply.diagnostics.some((d) => d.severity === "info" && /Nat\.add_comm/.test(d.message)));
  // So does apply?, with a line that finishes the goal.
  const applied = await call<PlaygroundReply>(handlePlayground, { source: labSource(TACTIC_EXAMPLES["apply?"].lean) });
  assert.ok(applied.reply.diagnostics.some((d) => d.severity === "info" && /exact Order\.lt_add_one_iff/.test(d.message)));
});

test("a refused body is never handed to Lean", async () => {
  // No Lean needed: one that is asked anything fails the test.
  const never = { check: () => Promise.reject(new Error("Lean was asked")) } as unknown as ReturnType<typeof leanServer>;
  for (const body of ["run_tac foo", "exact hP\n#eval 1", "exact hP\n)\nexample : True := (trivial", "set_option maxRecDepth 9 in\nexact hP"]) {
    const reply = await checkExercise(never, exercise("use-it"), body);
    assert.equal(reply.solved, false, body);
    assert.ok(reply.refusal, body);
  }
  await assert.rejects(checkExercise(never, exercise("use-it"), "exact hP"), /Lean was asked/);
});

test("a bracket left open, and a body of comments only, are unfinished proofs with their goals shown", { skip }, async () => {
  const open = await checkExercise(leanServer(), exercise("use-it"), "exact (hPQ hP");
  assert.equal(open.solved, false);
  assert.equal(open.error?.line, 0);
  const comment = await checkExercise(leanServer(), exercise("use-it"), "-- thinking");
  assert.equal(comment.solved, false);
  assert.equal(comment.error, null, JSON.stringify(comment.diagnostics));
  assert.equal(comment.goals[0]?.target, "Q");
});

test("an exercise with definitions of its own: goals, error lines and the axiom report all land where they should", { skip }, async () => {
  const e = content.lessons.find((l) => l.id === "programs-2-list-induction")!.exercises.find((x) => x.id === "len-app")!;
  assert.match(e.given, /def len/);
  const opened = await checkExercise(leanServer(), e, "induction' xs with x xs ih");
  assert.equal(opened.error, null);
  assert.deepEqual(opened.goals.map((g) => g.caseName), ["nil", "cons"]);
  // rfl cannot do the base case (0 + len ys): the error is on the learner's second line.
  // More lines follow it, so an error placed past the end of the body could not land there by luck.
  const wrong = await checkExercise(leanServer(), e, "induction' xs with x xs ih\nrfl\nsimp\nsimp\nrw [ih]");
  assert.equal(wrong.error?.line, 1);
  assert.match(wrong.error?.message ?? "", /^Tactic `rfl` failed/);
  assert.ok(!wrong.diagnostics.some((d) => /axioms/.test(d.message)), "the axiom report is not shown as a diagnostic");
  // The goal at the cursor is read at the right place too.
  const at = await checkExercise(leanServer(), e, e.solution, { line: 3, character: 0 });
  assert.equal(at.solved, true);
  assert.match(at.cursorGoals?.[0]?.target ?? "", /len \(app xs ys\) \+ 1/);
  // A learner cannot lean on a definition that is not the exercise's.
  const other = content.lessons.find((l) => l.id === "programs-2-first-function")!.exercises.find((x) => x.id === "test-len")!;
  assert.equal((await checkExercise(leanServer(), other, "exact len_app [] []")).solved, false);
});

/* ------------------------- the Tutor as proof partner ------------------------- */

/** The Tutor's Lean runs under macOS's sandbox, and nowhere without it. */
const skipSandbox = skip || (process.platform !== "darwin" ? "the Tutor's Lean needs macOS's sandbox-exec" : false);
if (!skip && skipSandbox) console.warn(`[lean.test] SKIPPED the Tutor's Lean: ${skipSandbox}. Nothing about it was checked.`);

test("the Tutor's Lean is shut in: it cannot read the user's files, write, or start a program, and still proves things", { skip: skipSandbox }, async () => {
  const os = await import("node:os");
  const repoFile = path.resolve(import.meta.dirname, "../../package.json");
  const out = path.join(os.tmpdir(), `lean-into-it-sandbox-probe-${process.pid}.txt`);
  const toolchainFile = path.resolve(import.meta.dirname, "../../lean/lean-toolchain");
  // Harmless probes (the word filter would refuse them unread, so they are
  // given to each Lean directly): each tries one thing and says whether it
  // could, with Lean's reason when it could not.
  const probe = `import Mathlib
def tryIt (what : String) (act : IO Unit) : IO Unit := do
  try act; IO.println s!"{what}: ALLOWED" catch e => IO.println s!"{what}: {e}"
#eval tryIt "read a file of the repository" (do let s ← IO.FS.readFile ${JSON.stringify(repoFile)}; if s.length == 0 then throw (IO.userError "empty"))
#eval tryIt "list the home folder" (do let _ ← System.FilePath.readDir ${JSON.stringify(os.homedir())})
#eval tryIt "ask about a folder in the home folder" (do let _ ← System.FilePath.metadata ${JSON.stringify(path.join(os.homedir(), "Library"))})
#eval tryIt "list a folder outside the home folder" (do let _ ← System.FilePath.readDir "/Applications")
#eval tryIt "read a system setting" (do let s ← IO.FS.readFile "/private/etc/hosts"; if s.length == 0 then throw (IO.userError "empty"))
#eval tryIt "write a temp file" (IO.FS.writeFile ${JSON.stringify(out)} "x")
#eval tryIt "start a program" (do let o ← IO.Process.output { cmd := "/bin/echo", args := #["hi"] }; if o.stdout != "hi\\n" then throw (IO.userError "it did not run"))
#eval tryIt "start the toolchain's lake" (do let o ← IO.Process.output { cmd := "lake", args := #["--version"] }; if o.exitCode != 0 then throw (IO.userError "it did not run"))
#eval tryIt "read a file of lean/" (do let s ← IO.FS.readFile ${JSON.stringify(toolchainFile)}; if s.length == 0 then throw (IO.userError "empty"))
example (a b : ℝ) : (a + b)^2 = a^2 + 2*a*b + b^2 := by ring
example : (37 : ℕ).Prime := by norm_num
`;
  const told = (r: { diagnostics: { severity: string; message: string }[] }) => r.diagnostics.filter((d) => d.severity === "info").map((d) => d.message.trim().split("\n")[0]);
  const shut = await tutorLean().check("tutor", probe, []);
  const refused = (what: string) => new RegExp(`^${what}: operation not permitted`);
  const said = told(shut);
  for (const [i, what] of ["read a file of the repository", "list the home folder", "ask about a folder in the home folder", "list a folder outside the home folder", "read a system setting", "write a temp file"].entries()) assert.match(said[i], refused(what));
  assert.equal(said[6], "start a program: it did not run");
  assert.equal(said[7], "start the toolchain's lake: it did not run");
  assert.equal(said[8], "read a file of lean/: ALLOWED");
  assert.equal(said.length, 9);
  assert.deepEqual(shut.diagnostics.filter((d) => d.severity === "error"), []);
  assert.equal(fs.existsSync(out), false);
  // The control: the same file on the learner's own Lean, where nothing is
  // shut in. Every probe is allowed there, so it is the sandbox that refused.
  try {
    const open = told(await leanServer().check("sandbox-control", probe, []));
    assert.deepEqual(open.map((l) => l.replace(/^.*: /, "")), Array.from({ length: 9 }, () => "ALLOWED"), open.join("\n"));
    assert.equal(fs.existsSync(out), true);
  } finally {
    fs.rmSync(out, { force: true });
  }
});

test("proof partner: a statement in Lean elaborates, a lemma is found and accepted in use, a step shows the goals it leaves", { skip: skipSandbox }, async () => {
  const { tryLean, TUTOR_DOCUMENT } = await import("./partner.ts");
  const lean = tutorLean();
  assert.equal(TUTOR_DOCUMENT, "tutor");
  // "Formalise: the sum of two even numbers is even."
  const stated = await tryLean(lean, "theorem sum_of_evens (m n : ℕ) (hm : Even m) (hn : Even n) : Even (m + n) := by\n  sorry");
  assert.deepEqual([stated.ran, stated.accepted, stated.sorry], [true, true, true]);
  const wrong = await tryLean(lean, "theorem sum_of_evens (m n : ℕ) : IsEven (m + n) := by\n  sorry");
  assert.equal(wrong.accepted, false);
  assert.equal(wrong.messages.find((m) => m.severity === "error")!.line, 1);
  // "What lemma says a + 0 = a?": a guessed name is looked up, and accepted in use; a wrong guess is not.
  const used = await tryLean(lean, "#check Nat.add_zero\nexample (a : ℕ) : a + 0 = a := Nat.add_zero a");
  assert.deepEqual([used.accepted, used.sorry], [true, false]);
  assert.ok(used.messages.some((m) => m.severity === "info" && m.line === 1 && /Nat\.add_zero.*\+ 0 = /.test(m.message)), JSON.stringify(used.messages));
  assert.equal((await tryLean(lean, "#check Nat.zero_plus_nothing")).accepted, false);
  // Lean's own search finds a proof too (not always the lemma one would name), and what it found is accepted in use.
  const found = await tryLean(lean, "example (a : ℕ) : a + 0 = a := by\n  exact?");
  const said = found.messages.find((m) => m.severity === "info" && m.line === 2)?.message ?? "";
  const term = /exact (.+)$/m.exec(said)?.[1];
  assert.ok(term, JSON.stringify(found.messages));
  assert.equal((await tryLean(lean, `example (a : ℕ) : a + 0 = a := ${term}`)).accepted, true);
  // A next step, run: the goals after its line, as Lean prints them.
  const step = await tryLean(lean, "example (P Q : Prop) (hP : P) (hPQ : P → Q) : Q := by\n  apply hPQ\n  sorry", 2);
  assert.equal(step.goals?.length, 1);
  assert.match(step.goals![0], /hP : P[\s\S]*⊢ P$/);
  const done = await tryLean(lean, "example (P Q : Prop) (hP : P) (hPQ : P → Q) : Q := by\n  apply hPQ\n  exact hP", 3);
  assert.deepEqual([done.accepted, done.sorry, done.goals], [true, false, []]);
  // Not asked for, or past the end of the text: no goals reported.
  assert.equal((await tryLean(lean, "example : True := trivial", 9)).goals, null);
  // What would run a program is refused unread.
  const refused = await tryLean(lean, "example : True := trivial\n#eval 1 + 1");
  assert.deepEqual([refused.ran, refused.accepted], [false, false]);
  assert.match(refused.refused[0], /^line 2: “#eval” is not run for the Tutor/);
});

test("proof partner: a Playground reply's Lean is labelled with what Lean said, and the tool's post is answered during the turn", { skip: skipSandbox }, async (t) => {
  const { db } = await freshDb().then((f) => (t.after(f.close), setDb(f.db as unknown as Db), f));
  t.after(() => setDb(null));
  t.after(() => setAgent(null));
  await ensureLearner(db);
  const call = async <T,>(url: string, body: unknown): Promise<{ status: number; reply: T }> => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: "POST", headers: { host: "localhost:38800" }, url }) as unknown as IncomingMessage;
    let text = "";
    let status = 0;
    const res = Object.assign(new (await import("node:events")).EventEmitter(), { destroyed: false, writeHead(c: number) { status = c; return this; }, end(c?: string) { text = c ?? ""; } }) as unknown as ServerResponse;
    try {
      await handleTutor(req, res);
    } catch (e) {
      return { status: (e as HttpError).status, reply: { error: (e as Error).message } as T };
    }
    return { status, reply: JSON.parse(text) as T };
  };
  let tool: { status: number; reply: { accepted: boolean; goals: string[] | null } } | null = null;
  setAgent(async ({ lean }) => {
    tool = await call("/lean", { token: lean!.token, lean: "example (P : Prop) (hP : P) : P ∧ P := by\n  constructor\n  all_goals sorry", goalsAfterLine: 2 });
    return [
      "Here it is in Lean:",
      "```lean",
      "theorem sum_of_evens (m n : ℕ) (hm : Even m) (hn : Even n) : Even (m + n) := by",
      "  sorry",
      "```",
      "Proved:",
      "```lean",
      "example (a : ℕ) : a + 0 = a := Nat.add_zero a",
      "```",
      "Not right:",
      "```lean",
      "example (a : ℕ) : a + 0 = a := Nat.no_such_lemma a",
      "```",
      "Then:",
      "```lean",
      "exact hP",
      "```",
      "And never:",
      "```lean",
      "example : True := by run_tac pure ()",
      "```",
    ].join("\n");
  });
  const { reply } = await call<TutorReply>("/", { message: "formalise: the sum of two even numbers is even", context: { page: "playground", source: "" } });
  assert.equal(tool!.status, 200);
  assert.equal(tool!.reply.accepted, true);
  assert.equal(tool!.reply.goals?.length, 2);
  const labels = reply.messages.at(-1)!.text.split("\n").filter((l) => l.startsWith("*Lean:"));
  assert.equal(labels.length, 5);
  assert.match(labels[0], /the statement is accepted; the proof is left open/);
  assert.equal(labels[1], "*Lean: checked, no errors.*");
  assert.match(labels[2], /a sketch, not accepted as written \(.*no_such_lemma/);
  assert.match(labels[3], /not checked; this is part of a proof/);
  assert.match(labels[4], /not checked \(“run_tac” is not run for the Tutor/);
  // Outside the Playground a reply is left as it is.
  setAgent(async () => "```lean\nexample : True := trivial\n```");
  const plain = await call<TutorReply>("/", { message: "show me", context: { page: "path" } });
  assert.ok(!plain.reply.messages.at(-1)!.text.includes("Lean:"));
});

test("lesson authoring with the real Lean: an exercise whose reference solution fails never lands, Lean that runs a program is refused by name, and a good exercise is committed", { skip: skipSandbox }, async (t) => {
  const { db } = await freshDb().then((f) => (t.after(f.close), setDb(f.db as unknown as Db), f));
  const repo = authorRepo();
  t.after(() => {
    setAgent(null);
    setDb(null);
    repo.close();
  });
  await ensureLearner(db);
  const ask = async (): Promise<TutorReply> => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({ message: "write more exercises on if-then", context: { page: "path" } }))]), { method: "POST", headers: { host: "localhost:38800" }, url: "/" }) as unknown as IncomingMessage;
    let text = "";
    const res = Object.assign(new (await import("node:events")).EventEmitter(), { destroyed: false, writeHead() { return this; }, end(c?: string) { text = c ?? ""; } }) as unknown as ServerResponse;
    await handleTutor(req, res);
    return JSON.parse(text) as TutorReply;
  };
  const notes = (r: TutorReply) => r.messages.filter((m) => m.role === "note").map((m) => m.text).join("\n");
  const write = (content: string, ...exercises: Parameters<typeof withExercise>[1][]) => {
    const file = path.join(content, LESSON_FILE);
    fs.writeFileSync(file, exercises.reduce((raw, e) => withExercise(raw, e), fs.readFileSync(file, "utf8")));
  };
  const base = repo.git("rev-parse", "HEAD");

  // A good exercise and a bad one (its "solution" does not prove the statement): the repair turn leaves it, so nothing lands.
  let runs = 0;
  let prompt2 = "";
  setAgent(async ({ workspace, prompt }) => {
    if (++runs === 1) write(workspace!.content, { id: "good-one" }, { id: "bad-one", solution: "exact hP" });
    else prompt2 = prompt;
    return "Two more exercises.\nChanged: two exercises on if-then";
  });
  let reply = await ask();
  assert.equal(runs, 2);
  assert.match(prompt2, /exercise "bad-one": the reference solution is not accepted: Lean says, at line 1 of the solution: /);
  assert.ok(!prompt2.includes('exercise "good-one"'), "Lean accepted the good one");
  assert.match(notes(reply), /could not accept one file the Tutor wrote[\s\S]*exercise "bad-one": the reference solution is not accepted/);
  assert.equal(reply.commit, null);
  assert.equal(repo.git("rev-parse", "HEAD"), base);
  assert.equal(repo.git("status", "--porcelain"), "");

  // Lean that would run a program is refused by name, before Lean is given it.
  runs = 0;
  setAgent(async ({ workspace }) => {
    if (++runs === 1) write(workspace!.content, { id: "sly-one", given: '#eval IO.println "hi"' });
    return "One more.\nChanged: an exercise";
  });
  reply = await ask();
  assert.match(notes(reply), /exercise "sly-one": “#eval” is not run for the Tutor[\s\S]*A lesson the Tutor writes may not use it\./);
  assert.equal(repo.git("rev-parse", "HEAD"), base);

  // The good one alone: Lean accepts it, and it is committed.
  setAgent(async ({ workspace }) => {
    write(workspace!.content, { id: "good-one" });
    return "One more exercise.\nChanged: one more exercise on if-then";
  });
  reply = await ask();
  assert.match(notes(reply), /^Committed [0-9a-f]{7}: one more exercise on if-then\. Lean accepted every exercise in it/m);
  assert.equal(repo.git("rev-parse", "HEAD^"), base);
  assert.equal(repo.git("diff-tree", "-r", "--name-only", "HEAD^", "HEAD"), `content/${LESSON_FILE}`);
  const landed = loadContent(repo.content).lessons.find((l) => l.id === "logic-1-if-then")!.exercises.find((e) => e.id === "good-one")!;
  // And it is solvable in the app, by the learner's own Lean.
  assert.equal((await checkExercise(leanServer(), landed, landed.solution)).solved, true);
});
