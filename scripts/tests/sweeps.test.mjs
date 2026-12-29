import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { ROOT } from "../env.mjs";
import { cannotRun, changedFiles, gitEnv, swept, SWEPT, sweepNote } from "../sweeps.mjs";

/** What the sweeps import, directly or not, that cannot change what Lean is
 *  asked about an exercise or whether its answer passes. */
const NOT_SWEPT = [
  // The database, HTTP and the progress a check records: the sweeps record nothing.
  "scripts/db/config.mjs", "scripts/db/migrations.mjs", "scripts/db/progress.ts", "scripts/db/schema.ts", "scripts/env.mjs",
  "web/server/db.ts", "web/server/sse.ts", "web/shared/clock.ts", "web/shared/progress.ts",
  // The Tutor's Lean only.
  "web/server/lean/sandbox.ts",
  // Widgets, prose and speech, which the loader checks: loader.test.ts loads the real content/ in every run.
  "web/shared/arrows.ts", "web/shared/blueprint.ts", "web/shared/expr.ts", "web/shared/lab.ts", "web/shared/leaneditor.ts", "web/shared/leanwords.ts",
  "web/shared/limits.ts", "web/shared/links.ts", "web/shared/numberline.ts", "web/shared/paired.ts", "web/shared/plot.ts", "web/shared/registry.ts",
  "web/shared/setdiagram.ts", "web/shared/stepper.ts", "web/shared/truthtable.ts", "web/shared/tts/say.ts", "web/shared/tts/speakable.ts",
];

test("every file the sweeps import is on one list or the other, and every file on a list is there", () => {
  const seen = new Set();
  const follow = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(path.join(ROOT, file), "utf8");
    for (const m of text.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"(\.[^"]+)"|^import\s+"(\.[^"]+)"|\bimport\("(\.[^"]+)"\)/gm)) follow(path.posix.join(path.posix.dirname(file), m[1] ?? m[2] ?? m[3]));
  };
  follow("web/server/lean.sweep.ts");
  assert.ok(seen.has("web/shared/proof.ts") && seen.size > 20, "the imports were followed");
  const unsorted = [...seen].filter((f) => !swept([f]).length && !NOT_SWEPT.includes(f));
  assert.deepEqual(unsorted, [], "new to the sweeps: add each to SWEPT (scripts/sweeps.mjs) if it can change what Lean is asked or how its answer is read, or to NOT_SWEPT here");
  for (const f of [...SWEPT, ...NOT_SWEPT]) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is there`);
  assert.deepEqual(swept(NOT_SWEPT), []);
});

test("lessons, the Lean project and what checks a proof call for the sweeps; the page, the Tutor and the docs do not", () => {
  const yes = ["content/lessons/logic/1-01.md", "content/curriculum.yaml", "lean/lean-toolchain", "lean/LeanIntoIt/Ran.lean", "web/shared/proof.ts", "web/shared/moves.ts"];
  assert.deepEqual(swept([...yes, "web/src/index.css", "web/server/tutor.ts", "web/server/lean.test.ts", "docs/content/x.md", "web/shared/proof.test.ts"]), yes);
});

test("a full run with no Lean is refused, not passed; and arguments are refused, not dropped", () => {
  assert.equal(cannotRun([], null), null);
  assert.equal(cannotRun([], "no Lean"), null, "npm test skips its Lean tests, and says so");
  assert.equal(cannotRun(["--full"], null), null);
  assert.match(cannotRun(["--full"], "Lean's libraries are not installed yet."), /^NOT RUN[^]*not installed yet/);
  const said = spawnSync(process.execPath, [path.join(ROOT, "scripts/test.mjs"), "web/shared/links.test.ts"], { encoding: "utf8" });
  assert.equal(said.status, 1);
  assert.match(said.stderr, /take no arguments \(web\/shared\/links\.test\.ts\)/);
});

test("what a branch changes: committed, not committed, new and moved; and the note says so", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lii-sweeps-"));
  // As in a hook: git told of another repository, which is neither read nor written.
  const was = process.env.GIT_DIR;
  const other = path.join(dir, "..", `${path.basename(dir)}-other`);
  process.env.GIT_DIR = other;
  try {
    const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, env: gitEnv(), stdio: "ignore" });
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      fs.writeFileSync(path.join(dir, file), text);
    };
    assert.match(sweepNote(dir), /could not say/);
    git("init", "-b", "main");
    for (const f of ["a.txt", "b.txt", "content/old é.md"]) write(f, `${f}\n`);
    git("add", ".");
    git("commit", "-m", "one");
    git("switch", "-c", "work");
    assert.deepEqual(changedFiles(dir), []);
    assert.match(sweepNote(dir), /Nothing this branch changes/);
    write("a.txt", "changed\n");
    git("commit", "-am", "two");
    write("b.txt", "changed\n");
    write("new.txt", "new\n");
    assert.deepEqual(changedFiles(dir), ["a.txt", "b.txt", "new.txt"]);
    assert.match(sweepNote(dir), /Nothing this branch changes/);
    git("mv", "content/old é.md", "moved.md");
    assert.ok(changedFiles(dir).includes("content/old é.md"));
    assert.match(sweepNote(dir), /NEEDS IT[^]*content\/old é\.md/);
    assert.ok(!fs.existsSync(other), "nothing was made where GIT_DIR pointed");
  } finally {
    if (was === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = was;
    fs.rmSync(other, { recursive: true, force: true });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
