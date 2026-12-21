import assert from "node:assert/strict";
import { test } from "node:test";
import { finals, MAX_NODES, MAX_PER_ROW, openBelow, readBlueprint, standingMarks, states, usedBy, type Blueprint } from "./blueprint.ts";
import { checkParams, WIDGETS } from "./registry.ts";

const read = (p: Record<string, unknown>): Blueprint => {
  const bp = readBlueprint(p);
  if (typeof bp === "string") throw new Error(bp);
  return bp;
};
const refused = (p: Record<string, unknown>) => {
  const bp = readBlueprint(p);
  assert.equal(typeof bp, "string", "expected a refusal");
  return bp as string;
};

// Euclid, as in the Gallery: main uses factor and big; big uses prime and divides; factor uses prime.
const EUCLID = {
  nodes: ["prime: prime", "factor: a prime factor", "divides: k divides n!", "big: a big prime", "main: no largest prime"],
  definitions: ["prime"],
  uses: ["factor -> prime", "big -> prime", "big -> divides", "main -> factor", "main -> big"],
};
const ids = (bp: Blueprint, is: number[]) => is.map((i) => bp.nodes[i].id);

test("layers: what uses nothing is at the bottom, and every arrow points down", () => {
  const bp = read(EUCLID);
  assert.equal(bp.rows, 3);
  const row = Object.fromEntries(bp.nodes.map((n, i) => [n.id, bp.row[i]]));
  assert.deepEqual(row, { main: 0, factor: 1, big: 1, prime: 2, divides: 2 });
  bp.uses.forEach((us, i) => us.forEach((j) => assert.ok(bp.row[i] < bp.row[j], `${bp.nodes[i].id} -> ${bp.nodes[j].id}`)));
  // A node is one layer above the highest thing it uses, even past a shorter path.
  const skip = read({ nodes: ["a: a", "b: b", "c: c"], uses: ["a -> b", "b -> c", "a -> c"] });
  assert.deepEqual(skip.row, [0, 1, 2]);
});

test("within a layer, nodes sit under what they are joined to, so arrows do not cross needlessly", () => {
  // Written in an order that crosses: left uses the right-hand leaf, right the left-hand one.
  const bp = read({ nodes: ["top: top", "l: l", "r: r", "x: x", "y: y"], uses: ["top -> l", "top -> r", "l -> y", "r -> x"] });
  const at = (id: string) => bp.col[bp.nodes.findIndex((n) => n.id === id)];
  assert.ok((at("l") < at("r")) === (at("y") < at("x")), "l and r keep the order of what they use");
  assert.equal(bp.width, 2);
});

test("a broken graph is refused with a message the author can act on", () => {
  assert.match(refused({ nodes: [] }), /`nodes` needs at least one node/);
  assert.match(refused({ nodes: ["a: one", "a: two"] }), /the id a is used twice/);
  assert.match(refused({ nodes: ["a one"] }), /not of the form "id: label"/);
  assert.match(refused({ nodes: ["A: one"] }), /“A” is not an id/);
  assert.match(refused({ nodes: ["a: a label that is far too long"] }), /at most 16 fit in a box/);
  assert.match(refused({ nodes: ["a: a", "b: b"], uses: ["a -> c"] }), /`uses`: c is not one of the `nodes`/);
  assert.match(refused({ nodes: ["a: a"], uses: ["a -> a"] }), /a uses itself/);
  assert.match(refused({ nodes: ["a: a", "b: b"], uses: ["a -> b", "a → b"] }), /given twice/);
  assert.match(refused({ nodes: ["a: a", "b: b", "c: c"], uses: ["a -> b", "b -> c", "c -> a"] }), /goes round in a circle: a → b → c → a/);
  assert.match(refused({ nodes: ["a: a"], says: ["b: something"] }), /`says`: b is not one of the `nodes`/);
  assert.match(refused({ nodes: ["a: a"], exercises: ["a"] }), /not of the form "id: exercise-id"/);
  assert.match(refused({ nodes: ["a: a"], proved: ["a"], exercises: ["a: ex"] }), /in `proved` and in `exercises`/);
  assert.match(refused({ nodes: ["a: a"], definitions: ["a"], proved: ["a"] }), /a is a definition.*cannot be in `proved`/);
  assert.match(refused({ nodes: ["d: d", "l: l"], definitions: ["d"], uses: ["d -> l"] }), /the definition d uses l, which is not a definition/);
  assert.match(refused({ nodes: ["a: a", "b: b"], uses: ["b -> a"], proved: ["a", "a"] }), /`proved`: a is given twice/);
  assert.match(refused({ nodes: ["a: a", "b: b"], uses: ["b -> a"], definitions: ["a", "a"] }), /`definitions`: a is given twice/);
  assert.match(refused({ nodes: ["a: a", "b: b"] }), /a, b are each used by nothing, and a blueprint is for one theorem/);
  assert.match(refused({ nodes: ["d: d", "a: a"], definitions: ["d"] }), /the definition d is used by nothing/);
  assert.match(refused({ nodes: ["d: d"], definitions: ["d"] }), /the definition d is used by nothing/);
  const many = Array.from({ length: MAX_NODES + 1 }, (_, i) => `n${i}: n${i}`);
  assert.match(refused({ nodes: many }), new RegExp(`at most ${MAX_NODES} fit`));
  const wide = Array.from({ length: MAX_PER_ROW + 1 }, (_, i) => `n${i}: n${i}`);
  assert.match(refused({ nodes: ["top: top", ...wide], uses: wide.map((_, i) => `top -> n${i}`) }), new RegExp(`sit in one layer, and at most ${MAX_PER_ROW} fit side by side`));
});

test("states: proved, ready when everything used is settled, stated otherwise; definitions settle", () => {
  const bp = read(EUCLID);
  const of = (proved: string[]) => Object.fromEntries(bp.nodes.map((n, i) => [n.id, states(bp, new Set(proved))[i]]));
  assert.deepEqual(of([]), { prime: "definition", factor: "ready", divides: "ready", big: "stated", main: "stated" });
  assert.deepEqual(of(["divides"]), { prime: "definition", factor: "ready", divides: "proved", big: "ready", main: "stated" });
  assert.deepEqual(of(["divides", "big", "factor"]), { prime: "definition", factor: "proved", divides: "proved", big: "proved", main: "ready" });
  // Proved out of order: its own proof is done, and it still rests on what is open below it.
  assert.equal(of(["main"]).main, "proved");
  assert.deepEqual(ids(bp, openBelow(bp, new Set(["main"]), bp.nodes.findIndex((n) => n.id === "main"))), ["factor", "big", "divides"]);
  assert.deepEqual(openBelow(bp, new Set(["factor", "big", "divides", "main"]), bp.nodes.findIndex((n) => n.id === "main")), []);
});

test("a mark stands only on what is settled below it: unmarking a lemma takes down the marks above", () => {
  const bp = read(EUCLID);
  const stand = (sure: string[], marked: string[]) => [...standingMarks(bp, new Set(sure), new Set(marked))].sort();
  assert.deepEqual(stand(["divides"], ["factor", "big", "main"]), ["big", "factor", "main"]);
  // factor unmarked: main rested on it, so main's mark goes too; big's stands.
  assert.deepEqual(stand(["divides"], ["big", "main"]), ["big"]);
  // big rests on divides, which nothing settles: its mark does not stand, nor main's above it.
  assert.deepEqual(stand([], ["factor", "big", "main"]), ["factor"]);
  // A mark on a definition, or on a node already proved for sure, is no mark.
  assert.deepEqual(stand(["divides", "factor"], ["prime", "factor"]), []);
});

test("neighbours, and the theorem is what nothing uses", () => {
  const bp = read(EUCLID);
  const at = (id: string) => bp.nodes.findIndex((n) => n.id === id);
  assert.deepEqual(ids(bp, usedBy(bp, at("prime"))), ["factor", "big"]);
  assert.deepEqual(ids(bp, finals(bp)), ["main"]);
});

test("says, exercises, definitions and proved land on their nodes", () => {
  const bp = read({ ...EUCLID, says: ["main: For every n there is a prime bigger than n."], exercises: ["big: big-prime"], proved: ["divides"] });
  const n = Object.fromEntries(bp.nodes.map((x) => [x.id, x]));
  assert.equal(n.main.says, "For every n there is a prime bigger than n.");
  assert.equal(n.big.exercise, "big-prime");
  assert.ok(n.divides.given && n.prime.definition && !n.main.given);
});

test("the registry's check refuses what readBlueprint refuses, and `lesson` without `exercises`", () => {
  const spec = WIDGETS["blueprint-graph"];
  assert.match(checkParams(spec, { nodes: ["a: a"], uses: ["a -> b"] }).join("\n"), /b is not one of the `nodes`/);
  assert.match(checkParams(spec, { nodes: ["a: a"], lesson: "logic-1-if-then" }).join("\n"), /`lesson` says where the `exercises` are/);
  for (const example of spec.examples) assert.deepEqual(checkParams(spec, example), []);
});
