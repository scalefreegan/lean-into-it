// When the sweeps (web/server/lean.sweep.ts: every exercise of the course
// given to the real Lean) could come out differently: a lesson changed, or
// something that decides what Lean is asked or how its answer is read.
// `npm test` leaves them out and says when a branch needs them.

import { execFileSync } from "node:child_process";

/** Folders and files the sweeps' results rest on. A folder ends in "/". */
export const SWEPT = [
  "content/",
  "lean/",
  "scripts/lean-setup.sh",
  // The YAML parser reads every statement and solution.
  "web/package-lock.json",
  "web/package.json",
  "web/server/boardreplay.ts",
  "web/server/check.ts",
  "web/server/lean.sweep.ts",
  "web/server/lean/lsp.ts",
  "web/server/lean/memory.ts",
  "web/server/loader.ts",
  "web/shared/content.ts",
  "web/shared/explain.ts",
  "web/shared/goals.ts",
  "web/shared/interactive.ts",
  "web/shared/ladder.ts",
  "web/shared/moves.ts",
  "web/shared/proof.ts",
  "web/shared/proofmap.ts",
  "web/shared/recognize.ts",
  "web/shared/truefalse.ts",
];

/** Which of these files (paths from the repository's root) call for the sweeps. */
export const swept = (files) => files.filter((f) => SWEPT.some((s) => (s.endsWith("/") ? f.startsWith(s) : f === s)));

/** Why the test command may not start, or null. A full run with no Lean would
 *  skip every exercise and still pass, and it is what a merge waits for. */
export function cannotRun(args, leanProblem) {
  const extra = args.filter((a) => a !== "--full");
  if (extra.length) return `The test commands take no arguments (${extra.join(" ")}). For some of the tests: node --test <file>`;
  if (args.includes("--full") && leanProblem) return `NOT RUN: npm run test:full gives every exercise to Lean, and there is none here. ${leanProblem}`;
  return null;
}

/** The environment without what points git at a repository: git sets these
 *  for a hook or a `rebase --exec`, and they win over the folder git is run in. */
export function gitEnv() {
  const env = { ...process.env };
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_PREFIX", "GIT_NAMESPACE", "GIT_OBJECT_DIRECTORY"]) delete env[name];
  return env;
}

/** Every file that differs from where this branch left main: committed,
 *  not committed, and new. On main itself, what is not pushed. */
export function changedFiles(root) {
  const git = (...args) => execFileSync("git", args, { cwd: root, env: gitEnv(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const names = (text) => text.split("\0").filter(Boolean);
  let base;
  try {
    base = git("merge-base", "HEAD", "origin/main").trim();
  } catch {
    base = git("merge-base", "HEAD", "main").trim();
  }
  // No renames: a file moved out of content/ is a change to content/.
  return [...new Set([...names(git("diff", "--name-only", "--no-renames", "-z", base)), ...names(git("ls-files", "--others", "--exclude-standard", "-z"))])].sort();
}

/** What `npm test` says at its end about the sweeps it did not run. */
export function sweepNote(root) {
  const left = "npm test did not give every exercise in the course to Lean; `npm run test:full` does (about 7 minutes more).";
  let why;
  try {
    why = swept(changedFiles(root));
  } catch {
    return `${left}\nGit could not say what this branch changes, so run it before merging.`;
  }
  if (!why.length) return `${left}\nNothing this branch changes calls for it.`;
  const shown = why.slice(0, 5).map((f) => `  ${f}`).join("\n");
  return `${left}\nTHIS BRANCH NEEDS IT before merging, because it changes:\n${shown}${why.length > 5 ? `\n  and ${why.length - 5} more` : ""}`;
}
