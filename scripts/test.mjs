// `npm test`, and with --full `npm run test:full`: the tests, then the sweeps
// over the whole course (scripts/sweeps.mjs says when they are needed). One
// after the other: the sweeps start a Lean of their own, and side by side
// they would take memory and time from the tests that measure both.

import { spawn } from "node:child_process";
import { leanProblem } from "../web/server/lean/lsp.ts";
import { ROOT } from "./env.mjs";
import { cannotRun, sweepNote } from "./sweeps.mjs";

let child;
let stopped = false;
// Told to stop, stop the tests too: they have Leans of their own running.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    stopped = true;
    // node --test ends its test files on the first two, not on SIGHUP.
    child?.kill(signal === "SIGHUP" ? "SIGTERM" : signal);
  });
}

/** Run test files; the exit code, 1 for a run that was killed or could not start. */
const run = (...files) =>
  new Promise((done) => {
    if (stopped) return done(1);
    child = spawn(process.execPath, ["--test", "--test-timeout=300000", ...files], { cwd: ROOT, stdio: "inherit" });
    child.on("error", (e) => {
      console.error(String(e));
      done(1);
    });
    child.on("exit", (code) => done(code ?? 1));
  });

const args = process.argv.slice(2);
const full = args.includes("--full");
const no = cannotRun(args, leanProblem());
if (no) {
  console.error(no);
  process.exitCode = 1;
} else {
  const tests = await run("web/shared/**/*.test.ts", "web/server/**/*.test.ts", "scripts/tests/*.test.mjs");
  let sweeps = 0;
  if (full && !stopped) {
    console.log("\nThe whole course, exercise by exercise:");
    sweeps = await run("web/server/lean.sweep.ts");
  }
  if (stopped) console.log("\nStopped: not everything was run.");
  else if (full) console.log(`\nTests: ${tests ? "FAILED" : "passed"}. Whole course: ${sweeps ? "FAILED" : "passed"}.`);
  else console.log(`\n${sweepNote(ROOT)}`);
  process.exitCode = stopped ? 1 : tests || sweeps;
}
