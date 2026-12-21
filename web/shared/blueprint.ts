// The blueprint-graph widget's logic (bead lii-0lv.4.1): a long proof cut
// into lemmas, each drawn with an arrow to the lemmas and definitions it
// uses, in layers so that every arrow points down. Which are proved, which
// can be started now, and what a proved one still rests on. Pure.

/** At most this many nodes: the widget is for a lesson's small blueprint, not a project's. */
export const MAX_NODES = 12;
/** At most this many nodes side by side in one layer (they must fit 390 px across). */
export const MAX_PER_ROW = 4;
/** A label of at most this many characters fits in its box. */
export const MAX_LABEL = 16;

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface BlueprintNode {
  id: string;
  label: string;
  /** One line saying what it states, when the author gave one. */
  says: string;
  definition: boolean;
  /** The exercise whose solving proves it (an id in the lesson). */
  exercise: string;
  /** The author says it is proved. */
  given: boolean;
}

export interface Blueprint {
  nodes: BlueprintNode[];
  /** For each node, the indices of the nodes it uses. */
  uses: number[][];
  /** For each node, its layer counted from the top: what uses nothing is at the bottom. */
  row: number[];
  /** For each node, its place in its layer from the left. */
  col: number[];
  rows: number;
  /** The most nodes in any one layer. */
  width: number;
}

const texts = (p: Record<string, unknown>, k: string) => (Array.isArray(p[k]) ? (p[k] as unknown[]).map((x) => String(x).trim()) : []);

/** `"key: rest"`, split at the first colon; null when there is none. */
function keyed(s: string): [string, string] | null {
  const at = s.indexOf(":");
  return at < 0 ? null : [s.slice(0, at).trim(), s.slice(at + 1).trim()];
}

export function readBlueprint(p: Record<string, unknown>): Blueprint | string {
  const nodes: BlueprintNode[] = [];
  const index = new Map<string, number>();
  const raw = texts(p, "nodes");
  if (!raw.length) return "`nodes` needs at least one node";
  if (raw.length > MAX_NODES) return `\`nodes\` has ${raw.length} nodes; at most ${MAX_NODES} fit`;
  for (const n of raw) {
    const kv = keyed(n);
    if (!kv || !kv[1]) return `\`nodes\`: “${n}” is not of the form "id: label"`;
    const [id, label] = kv;
    if (!ID.test(id)) return `\`nodes\`: “${id}” is not an id (lowercase letters, digits and hyphens)`;
    if (label.length > MAX_LABEL) return `\`nodes\`: the label “${label}” has ${label.length} characters; at most ${MAX_LABEL} fit in a box (put the rest in \`says\`)`;
    if (index.has(id)) return `\`nodes\`: the id ${id} is used twice`;
    index.set(id, nodes.length);
    nodes.push({ id, label, says: "", definition: false, exercise: "", given: false });
  }
  const known = (key: string, id: string) => (index.has(id) ? null : `\`${key}\`: ${id} is not one of the \`nodes\``);

  const uses: number[][] = nodes.map(() => []);
  for (const a of texts(p, "uses")) {
    const m = a.split(/\s*(?:->|→)\s*/);
    if (m.length !== 2 || !m[0] || !m[1]) return `\`uses\`: “${a}” is not of the form "theorem -> lemma"`;
    const wrong = known("uses", m[0]) ?? known("uses", m[1]);
    if (wrong) return wrong;
    const [i, j] = [index.get(m[0])!, index.get(m[1])!];
    if (i === j) return `\`uses\`: ${m[0]} uses itself, and a proof cannot rest on itself`;
    if (uses[i].includes(j)) return `\`uses\`: ${a} is given twice`;
    uses[i].push(j);
  }

  for (const [key, field] of [["says", "says"], ["exercises", "exercise"]] as const) {
    const seen = new Set<string>();
    for (const s of texts(p, key)) {
      const kv = keyed(s);
      if (!kv || !kv[1]) return `\`${key}\`: “${s}” is not of the form "id: ${key === "says" ? "what it states" : "exercise-id"}"`;
      const wrong = known(key, kv[0]);
      if (wrong) return wrong;
      if (seen.has(kv[0])) return `\`${key}\`: ${kv[0]} is given twice`;
      seen.add(kv[0]);
      nodes[index.get(kv[0])!][field] = kv[1];
    }
  }
  for (const key of ["definitions", "proved"] as const) {
    const seen = new Set<string>();
    for (const id of texts(p, key)) {
      const wrong = known(key, id);
      if (wrong) return wrong;
      if (seen.has(id)) return `\`${key}\`: ${id} is given twice`;
      seen.add(id);
      const n = nodes[index.get(id)!];
      if (key === "definitions") n.definition = true;
      else n.given = true;
    }
  }
  for (const n of nodes) {
    if (n.definition && (n.given || n.exercise)) return `${n.id} is a definition, which is written down, not proved: it cannot be in \`${n.given ? "proved" : "exercises"}\``;
    if (n.given && n.exercise) return `${n.id} is in \`proved\` and in \`exercises\`: a node tied to an exercise is proved when the exercise is solved, and only then`;
  }
  const lemma = uses.findIndex((u, i) => nodes[i].definition && u.some((j) => !nodes[j].definition));
  if (lemma >= 0) return `\`uses\`: the definition ${nodes[lemma].id} uses ${nodes[uses[lemma].find((j) => !nodes[j].definition)!].id}, which is not a definition: a definition rests on no proof`;

  const cycle = findCycle(uses);
  if (cycle) return `\`uses\` goes round in a circle: ${[...cycle, cycle[0]].map((i) => nodes[i].id).join(" → ")}. A proof cannot rest on itself`;

  // One theorem, which everything else is under: a second node nothing uses is most often a forgotten arrow.
  const unused = nodes.flatMap((_, i) => (uses.some((us) => us.includes(i)) ? [] : [i]));
  const idle = unused.find((i) => nodes[i].definition);
  if (idle !== undefined) return `the definition ${nodes[idle].id} is used by nothing: give it an arrow from what uses it, or leave it out`;
  if (unused.length > 1) return `${unused.map((i) => nodes[i].id).join(", ")} are each used by nothing, and a blueprint is for one theorem: give the arrows that join them, or leave out what it does not need`;

  // Height: 0 for what uses nothing, else one more than the highest thing used.
  const height: number[] = nodes.map(() => -1);
  const h = (i: number): number => (height[i] >= 0 ? height[i] : (height[i] = uses[i].length ? 1 + Math.max(...uses[i].map(h)) : 0));
  nodes.forEach((_, i) => h(i));
  const top = Math.max(...height);
  const row = height.map((x) => top - x);
  const layers: number[][] = Array.from({ length: top + 1 }, () => []);
  nodes.forEach((_, i) => layers[row[i]].push(i));
  const full = layers.findIndex((l) => l.length > MAX_PER_ROW);
  if (full >= 0) return `${layers[full].length} nodes (${layers[full].map((i) => nodes[i].id).join(", ")}) sit in one layer, and at most ${MAX_PER_ROW} fit side by side`;

  const col = order(layers, uses, nodes.length);
  return { nodes, uses, row, col, rows: layers.length, width: Math.max(...layers.map((l) => l.length)) };
}

/** A cycle in the arrows, as the nodes along it, or null. */
function findCycle(uses: number[][]): number[] | null {
  const mark = uses.map(() => 0); // 0 not seen, 1 on the path, 2 done
  const path: number[] = [];
  const visit = (i: number): number[] | null => {
    mark[i] = 1;
    path.push(i);
    for (const j of uses[i]) {
      if (mark[j] === 1) return path.slice(path.indexOf(j));
      if (mark[j] === 0) {
        const c = visit(j);
        if (c) return c;
      }
    }
    path.pop();
    mark[i] = 2;
    return null;
  };
  for (let i = 0; i < uses.length; i++) {
    if (mark[i] !== 0) continue;
    const c = visit(i);
    if (c) return c;
  }
  return null;
}

/** Places within each layer: the authors' order, then each layer sorted
 *  under the middle of what it is joined to, a few times down and up, so
 *  that few arrows cross. Ties keep the authors' order. */
function order(layers: number[][], uses: number[][], n: number): number[] {
  const usedBy: number[][] = Array.from({ length: n }, () => []);
  uses.forEach((us, i) => us.forEach((j) => usedBy[j].push(i)));
  const col: number[] = Array(n).fill(0);
  const pos = (l: number[]) => l.forEach((i, k) => (col[i] = k - (l.length - 1) / 2));
  layers.forEach(pos);
  const sortBy = (l: number[], near: (i: number) => number[]) => {
    const key = (i: number) => {
      const xs = near(i);
      return xs.length ? xs.reduce((a, j) => a + col[j], 0) / xs.length : col[i];
    };
    const keys = new Map(l.map((i) => [i, key(i)]));
    l.sort((a, b) => keys.get(a)! - keys.get(b)! || a - b);
    pos(l);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let r = layers.length - 2; r >= 0; r--) sortBy(layers[r], (i) => uses[i]);
    for (let r = 1; r < layers.length; r++) sortBy(layers[r], (i) => usedBy[i]);
  }
  const place: number[] = Array(n).fill(0);
  layers.forEach((l) => l.forEach((i, k) => (place[i] = k)));
  return place;
}

export type NodeState = "definition" | "proved" | "ready" | "stated";

/** Each node's state, given which nodes are proved (by an exercise, the
 *  author, or the learner's mark). A node is ready when it is not proved and
 *  everything it uses is a definition or proved. */
export function states(bp: Blueprint, proved: ReadonlySet<string>): NodeState[] {
  const settled = (j: number) => bp.nodes[j].definition || proved.has(bp.nodes[j].id);
  return bp.nodes.map((n, i) => (n.definition ? "definition" : proved.has(n.id) ? "proved" : bp.uses[i].every(settled) ? "ready" : "stated"));
}

/** The learner's marks that stand: a mark stands on a node when everything it
 *  uses is a definition, proved for sure (by an exercise or the author), or
 *  itself under a standing mark. So a node is only ever marked while ready,
 *  and unmarking a lemma takes down the marks on what rests on it. */
export function standingMarks(bp: Blueprint, sure: ReadonlySet<string>, marked: ReadonlySet<string>): Set<string> {
  const stand = new Set<string>();
  const settled = (j: number) => bp.nodes[j].definition || sure.has(bp.nodes[j].id) || stand.has(bp.nodes[j].id);
  // From the bottom layer up: what a node uses is always in a layer below it.
  const upward = bp.nodes.map((_, i) => i).sort((a, b) => bp.row[b] - bp.row[a]);
  for (const i of upward) {
    const n = bp.nodes[i];
    if (marked.has(n.id) && !n.definition && !sure.has(n.id) && bp.uses[i].every(settled)) stand.add(n.id);
  }
  return stand;
}

/** The nodes that use node i. */
export function usedBy(bp: Blueprint, i: number): number[] {
  return bp.uses.flatMap((us, k) => (us.includes(i) ? [k] : []));
}

/** Everything node i rests on, however far down, that is not proved: what a
 *  proved node still waits on before its proof is complete. In layer order. */
export function openBelow(bp: Blueprint, proved: ReadonlySet<string>, i: number): number[] {
  const seen = new Set<number>();
  const walk = (k: number) => {
    for (const j of bp.uses[k]) {
      if (seen.has(j)) continue;
      seen.add(j);
      walk(j);
    }
  };
  walk(i);
  return [...seen].filter((j) => !bp.nodes[j].definition && !proved.has(bp.nodes[j].id)).sort((a, b) => bp.row[a] - bp.row[b] || bp.col[a] - bp.col[b]);
}

/** The node nothing uses: the theorem the blueprint is for (readBlueprint allows only one). */
export function finals(bp: Blueprint): number[] {
  return bp.nodes.flatMap((n, i) => (!n.definition && usedBy(bp, i).length === 0 ? [i] : []));
}
