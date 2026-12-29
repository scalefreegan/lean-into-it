// `npm test`, and with --full `npm run test:full`: the tests, then the sweeps
// over the whole course (scripts/sweeps.mjs says when they are needed). One
// after the other: the sweeps start a Lean of their own, and side by side
// they would take memory and time from the tests that measure both.

import { spawnSync } from "node:child_process";
import { ROOT } from "./env.mjs";
import { sweepNote } from "./sweeps.mjs";

const run = (...files) => spawnSync(process.execPath, ["--test", "--test-timeout=300000", ...files], { cwd: ROOT, stdio: "inherit" }).status ?? 1;

const full = process.argv.includes("--full");
const tests = run("web/shared/**/*.test.ts", "web/server/**/*.test.ts", "scripts/tests/*.test.mjs");
let sweeps = 0;
if (full) {
  console.log("\nThe whole course, exercise by exercise:");
  sweeps = run("web/server/lean.sweep.ts");
  console.log(`\nTests: ${tests ? "FAILED" : "passed"}. Whole course: ${sweeps ? "FAILED" : "passed"}.`);
} else console.log(`\n${sweepNote(ROOT)}`);
process.exitCode = tests || sweeps;
