import assert from "node:assert/strict";
import path from "node:path";
import { after, test } from "node:test";
import { replay } from "./boardreplay.ts";
import { checkExercise } from "./check.ts";
import { leanProblem, leanServer } from "./lean/lsp.ts";
import { loadContent } from "./loader.ts";

// The sweeps: every exercise of the course given to the real Lean, about
// seven minutes. Not named .test.ts, so `npm test` leaves them out;
// `npm run test:full` runs them after everything else. They can only come
// out differently when a lesson or what checks a proof has changed, and
// scripts/sweeps.mjs lists those files, for `npm test` to say when a branch
// needs them. A change to what this file imports is held to that list
// (scripts/tests/sweeps.test.mjs).

const problem = leanProblem();
const skip = problem ? `Lean is not installed: ${problem}` : false;
if (skip) console.warn(`[lean.sweep] SKIPPED, nothing here was checked. ${skip}`);

const content = loadContent(path.resolve(import.meta.dirname, "../../content"));

after(() => leanServer().stop());

// One test a level, not one for them all: a test is given 300 s, and the
// whole course takes longer than that. The last one holds them to having
// looked at every exercise there is.
let solutionsChecked = 0;
for (const level of [...new Set(content.lessons.map((l) => l.level))].sort((a, b) => a - b)) {
  test(`every exercise's reference solution is accepted by Lean: level ${level}`, { skip }, async () => {
    for (const l of content.lessons.filter((x) => x.level === level)) {
      for (const e of l.exercises) {
        const reply = await checkExercise(leanServer(), e, e.solution);
        assert.equal(reply.solved, true, `${l.id}/${e.id}: ${JSON.stringify(reply.diagnostics)}`);
        // A prediction is solved when Lean's state after the move is the one
        // picked, so it leaves goals; every other kind leaves none.
        if (e.kind !== "predict") assert.deepEqual(reply.goals, [], `${l.id}/${e.id} leaves no goal`);
        // Board exercises have their goals checked at every step by the replay below; a typed one, at its start.
        if (e.kind === "prove" && e.mode === "typed") {
          const start = await checkExercise(leanServer(), e, "");
          assert.ok(start.goals.length && start.goals.every((g) => g.targetTagged), `${l.id}/${e.id}: Lean's structured goals`);
        }
        solutionsChecked++;
      }
    }
  });
}
test("the levels' tests above checked every exercise, and content/ loads with no problem", { skip }, () => {
  assert.deepEqual(content.problems, []);
  const all = content.lessons.flatMap((l) => l.exercises).length;
  assert.ok(all >= 5, `${all} exercises`);
  assert.equal(solutionsChecked, all);
});

test("every board solution is what the board's own clicks write, against the goals Lean reports", { skip }, async () => {
  // The reference solutions are typed by hand; the board writes its lines
  // with moveLine from Lean's goals. Replaying each solution through moveLine
  // catches a name or a pattern the board would get wrong.
  let lines = 0;
  for (const l of content.lessons) for (const e of l.exercises.filter((x) => x.mode === "board")) lines += await replay(`${l.id}/${e.id}`, e);
  assert.ok(lines >= 80, `replayed ${lines} lines`);
});
