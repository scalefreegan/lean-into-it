import assert from "node:assert/strict";
import type { Exercise } from "../shared/content.ts";
import { misfit, moveLine, obtainMisfit, readLine } from "../shared/moves.ts";
import { checkExercise } from "./check.ts";
import { leanServer } from "./lean/lsp.ts";

// For the tests that give a board exercise to the real Lean (lean.test.ts, lean.sweep.ts).

/** Replay a board exercise's solution as clicks: each line must be offered,
 *  fit the goal Lean reports there, and be the line the board would write. */
export async function replay(label: string, e: Exercise): Promise<number> {
  const solution = e.solution.split("\n").filter((s) => s.trim());
  for (let i = 0; i < solution.length; i++) {
    const want = solution[i];
    const read = readLine(want);
    assert.ok(read && e.moves.includes(read.move.id), `${label}: "${want}" is not a move this exercise offers`);
    const { move, arg } = read;
    const state = await checkExercise(leanServer(), e, solution.slice(0, i).join("\n"));
    assert.ok(state.goals.length && state.goals.every((g) => g.targetTagged), `${label} line ${i + 1}: Lean's structured goals`);
    assert.equal(misfit(move, state.goals[0]), null, `${label} line ${i + 1}: the board would refuse "${want}"`);
    if (move.id === "obtain") assert.equal(obtainMisfit(state.goals[0], arg ?? ""), null, `${label} line ${i + 1}: the board would refuse "${want}"`);
    assert.equal(moveLine(move, state.goals[0], arg), want, `${label} line ${i + 1}`);
  }
  return solution.length;
}
