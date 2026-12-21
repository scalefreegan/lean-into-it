import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { finals, openBelow, readBlueprint, standingMarks, states, usedBy, type NodeState } from "../../shared/blueprint.ts";
import { useApp } from "../state.tsx";
import { Button, cx, Notice } from "../ui.tsx";
import { bool, str } from "./params.ts";
import type { WidgetProps } from "./types.ts";

// `blueprint-graph`: a long proof cut into lemmas, each with arrows to what
// it uses (web/shared/blueprint.ts). A node tied to an exercise is proved
// when the learner has solved it (the app's solved map, which only Lean's
// verdict fills); others are given as proved by the author or marked by the
// learner. A mark is drawn and named as a mark, never as proved: it counts
// for what is ready above it, and for nothing else.

const BOX_W = 108;
const BOX_H = 46;
const GAP_X = 12;
const GAP_Y = 42;
const PAD = 6;
/** Room at the sides for an arrow routed past the end box of the widest layer. */
const PAD_X = PAD + GAP_X;
/** How far apart the ends of n arrows leaving or entering one box sit: never past the box's corners. */
const spread = (n: number) => Math.min(14, (BOX_W - 16) / Math.max(1, n - 1));

const LOOK: Record<NodeState, string> = {
  proved: "fill-good-soft stroke-good",
  ready: "fill-accent-soft stroke-accent",
  stated: "fill-panel stroke-line-strong",
  definition: "fill-raised stroke-line-strong",
};
/** A node the learner marked: the outline of proved without its fill. */
const MARKED_LOOK = "fill-panel stroke-good";
const TAG: Record<NodeState, string> = { proved: "✓ proved", ready: "ready", stated: "stated", definition: "definition" };

const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export function BlueprintGraph({ params, lessonId }: WidgetProps) {
  const id = useId();
  const { content, solved } = useApp();
  const bp = useMemo(() => readBlueprint(params), [params]);
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [pick, setPick] = useState<number | null>(null);
  const canMark = bool(params, "mark", true);
  const caption = str(params, "caption", "");
  if (typeof bp === "string") return <Notice tone="warn">{`This blueprint cannot be drawn: ${bp}`}</Notice>;

  const lessonOf = str(params, "lesson", "") || lessonId || "";
  const lesson = content.lessons.find((l) => l.id === lessonOf);
  if (!lesson && bp.nodes.some((n) => n.exercise)) return <Notice tone="warn">{`This blueprint cannot be drawn: its nodes name exercises, and there is no lesson "${lessonOf}" to find them in (outside a lesson, give \`lesson\`).`}</Notice>;
  const mine = Object.hasOwn(solved, lessonOf) ? solved[lessonOf] : {};
  const exerciseOf = (i: number) => (bp.nodes[i].exercise ? lesson?.exercises.find((e) => e.id === bp.nodes[i].exercise) : undefined);
  const byLean = (i: number) => !!bp.nodes[i].exercise && Object.hasOwn(mine, bp.nodes[i].exercise);
  const markable = (i: number) => canMark && !bp.nodes[i].definition && !bp.nodes[i].exercise && !bp.nodes[i].given;
  const sure = new Set(bp.nodes.filter((n, i) => n.given || byLean(i)).map((n) => n.id));
  const marks = standingMarks(bp, sure, new Set(bp.nodes.filter((n, i) => markable(i) && marked.has(n.id)).map((n) => n.id)));
  const proved = new Set([...sure, ...marks]);
  const state = states(bp, proved);
  const top = new Set(finals(bp));
  const names = (is: number[]) => listed(is.map((i) => bp.nodes[i].label));

  // Geometry: each layer centred, every arrow from the bottom of a box to the top of one below.
  const W = PAD_X * 2 + bp.width * BOX_W + (bp.width - 1) * GAP_X;
  const H = PAD * 2 + bp.rows * BOX_H + (bp.rows - 1) * GAP_Y;
  const inRow = (r: number) => bp.row.filter((x) => x === r).length;
  const xOf = (i: number) => W / 2 + (bp.col[i] - (inRow(bp.row[i]) - 1) / 2) * (BOX_W + GAP_X);
  const yOf = (i: number) => PAD + bp.row[i] * (BOX_H + GAP_Y);
  const xIn = (i: number, j: number) => {
    const from = usedBy(bp, j).sort((a, b) => xOf(a) - xOf(b));
    return xOf(j) + (from.indexOf(i) - (from.length - 1) / 2) * spread(from.length);
  };
  const xOut = (i: number, j: number) => {
    const to = [...bp.uses[i]].sort((a, b) => xOf(a) - xOf(b));
    return xOf(i) + (to.indexOf(j) - (to.length - 1) / 2) * spread(to.length);
  };
  const topOf = (r: number) => PAD + r * (BOX_H + GAP_Y);
  /** Where an arrow crosses layer r without running through a box: the gap
   *  (between two boxes, or beside the end ones) nearest to x. */
  const gapNear = (r: number, x: number) => {
    const xs = bp.nodes.flatMap((_, k) => (bp.row[k] === r ? [xOf(k)] : [])).sort((a, b) => a - b);
    const gaps = [xs[0] - (BOX_W + GAP_X) / 2, ...xs.map((v) => v + (BOX_W + GAP_X) / 2)];
    return gaps.reduce((best, g) => (Math.abs(g - x) < Math.abs(best - x) ? g : best));
  };
  /** An arrow from the bottom of box i to the top of box j, through the gaps of the layers between. */
  const arrowPath = (i: number, j: number) => {
    const [x1, y1, x2, y2] = [xOut(i, j), yOf(i) + BOX_H, xIn(i, j), yOf(j) - 3];
    const pts: [number, number][] = [[x1, y1]];
    for (let r = bp.row[i] + 1; r < bp.row[j]; r++) {
      const g = gapNear(r, x1 + ((x2 - x1) * (r - bp.row[i])) / (bp.row[j] - bp.row[i]));
      pts.push([g, topOf(r)], [g, topOf(r) + BOX_H]);
    }
    pts.push([x2, y2]);
    let d = `M ${x1} ${y1}`;
    for (let k = 1; k < pts.length; k++) {
      const [[xa, ya], [xb, yb]] = [pts[k - 1], pts[k]];
      const bend = (yb - ya) / 2;
      d += k % 2 === 0 ? ` L ${xb} ${yb}` : ` C ${xa} ${ya + bend} ${xb} ${yb - bend} ${xb} ${yb}`;
    }
    return d;
  };
  const near = pick === null ? null : new Set([pick, ...bp.uses[pick], ...usedBy(bp, pick)]);
  const toggleMark = (i: number) =>
    setMarked((old) => {
      const next = new Set(old);
      if (!next.delete(bp.nodes[i].id)) next.add(bp.nodes[i].id);
      // Kept to the marks that stand, so a mark taken down with the lemma under it does not come back with it.
      return standingMarks(bp, sure, next);
    });

  const lemmas = bp.nodes.flatMap((n, i) => (n.definition ? [] : [i]));
  const done = lemmas.filter((i) => state[i] === "proved");
  const ready = lemmas.filter((i) => state[i] === "ready");
  const complete = done.length === lemmas.length;
  const tagOf = (i: number) => (marks.has(bp.nodes[i].id) ? "✓ marked" : TAG[state[i]]);
  const nameOf = (i: number) => (marks.has(bp.nodes[i].id) ? "marked proved by you" : state[i] === "definition" ? "a definition" : state[i]);
  const summary = marks.size
    ? `${complete ? `All ${lemmas.length} proved or marked` : `${done.length - marks.size} of ${lemmas.length} proved`}, ${marks.size} marked by you: a mark tries out the order, and proves nothing.`
    : complete
      ? `All ${lemmas.length} proved: the theorem rests on nothing left open.`
      : `${done.length} of ${lemmas.length} proved.`;

  return (
    <figure data-widget="blueprint-graph" className="max-w-2xl rounded-2xl border border-line-strong bg-panel p-4 shadow-sm sm:p-5">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`A blueprint of ${lemmas.length} results and ${bp.nodes.length - lemmas.length} definitions. Select a node to see what it states and what it uses.`} className="mx-auto block" style={{ width: "100%", maxWidth: W, minWidth: Math.min(W, 340) }}>
          <defs>
            {(["line", "near"] as const).map((k) => (
              <marker key={k} id={`${id}${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 0 L 10 5 L 0 10 Z" className={k === "near" ? "fill-fg" : "fill-fg-3"} />
              </marker>
            ))}
          </defs>
          {bp.uses.flatMap((us, i) =>
            us.map((j) => {
              const lit = pick === i || pick === j;
              return (
                <path
                  key={`${i}-${j}`}
                  data-uses={`${bp.nodes[i].id}:${bp.nodes[j].id}`}
                  d={arrowPath(i, j)}
                  fill="none"
                  strokeWidth={lit ? 2 : 1.25}
                  className={lit ? "stroke-fg" : "stroke-fg-3"}
                  opacity={near && !lit ? 0.3 : 1}
                  markerEnd={`url(#${id}${lit ? "near" : "line"})`}
                />
              );
            }),
          )}
          {bp.nodes.map((n, i) => {
            const x = xOf(i) - BOX_W / 2;
            const y = yOf(i);
            const select = () => setPick((p) => (p === i ? null : i));
            return (
              <g
                key={n.id}
                data-node={n.id}
                data-state={marks.has(n.id) ? "marked" : state[i]}
                role="button"
                tabIndex={0}
                aria-pressed={pick === i}
                aria-label={`${n.label}${top.has(i) ? ", the theorem" : ""}: ${nameOf(i)}`}
                onClick={select}
                onKeyDown={(e: KeyboardEvent) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  select();
                }}
                className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:opacity-100"
                opacity={near && !near.has(i) ? 0.45 : 1}
              >
                <rect x={x - 4} y={y - 4} width={BOX_W + 8} height={BOX_H + 8} rx={12} fill="none" strokeWidth={2} className="stroke-accent" opacity={0} />
                {pick === i && <rect x={x - 4} y={y - 4} width={BOX_W + 8} height={BOX_H + 8} rx={12} fill="none" strokeWidth={2} className="stroke-fg" />}
                <rect x={x} y={y} width={BOX_W} height={BOX_H} rx={8} strokeWidth={top.has(i) ? 2.5 : 1.5} strokeDasharray={state[i] === "stated" ? "5 3" : undefined} className={marks.has(n.id) ? MARKED_LOOK : LOOK[state[i]]} />
                <text x={xOf(i)} y={y + 19} textAnchor="middle" className={cx("fill-fg text-[12px]", top.has(i) && "font-semibold")} pointerEvents="none">
                  {n.label}
                </text>
                <text x={xOf(i)} y={y + 36} textAnchor="middle" className={cx("text-[10px]", state[i] === "proved" ? "fill-good" : state[i] === "ready" ? "fill-accent" : "fill-fg-3")} pointerEvents="none">
                  {top.has(i) ? `theorem · ${tagOf(i)}` : tagOf(i)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div aria-live="polite" className="mt-3 flex flex-col gap-1 text-sm">
        <p data-summary className={complete && !marks.size ? "font-semibold text-good" : "text-fg-2"}>
          {summary}
          {ready.length > 0 && ` Ready to start now: ${names(ready)}.`}
        </p>
      </div>
      {pick !== null ? selected(pick) : <p className="mt-2 text-sm text-fg-3">Select a node to see what it states and what it uses.</p>}
      {marks.size > 0 && (
        <div className="mt-3">
          <Button onClick={() => setMarked(new Set())}>Clear my marks</Button>
        </div>
      )}
      {caption && <figcaption className="mt-3 text-sm text-fg-2">{caption}</figcaption>}
    </figure>
  );

  /** What the selected node states, why it is in its state, and its neighbours. */
  function selected(i: number) {
    if (typeof bp === "string") return null;
    const n = bp.nodes[i];
    const exercise = exerciseOf(i);
    const says = n.says || exercise?.says || "";
    // What is only marked below a node proved for sure is still open: a mark proves nothing.
    const below = marks.has(n.id) ? [] : openBelow(bp, sure, i);
    const waiting = bp.uses[i].filter((j) => state[j] === "ready" || state[j] === "stated");
    const users = usedBy(bp, i);
    const why =
      state[i] === "definition"
        ? "A definition: written down, nothing to prove."
        : byLean(i)
          ? `Proved: “${exercise?.title ?? n.exercise}” is solved, and Lean accepted it.`
          : n.given
            ? "Proved: given as proved in this picture."
            : marks.has(n.id)
              ? "Marked proved by you, to see what it opens up. Nothing has checked it."
              : n.exercise
                ? `${state[i] === "ready" ? "Ready" : "Stated"}: proved when “${exercise?.title ?? n.exercise}”${lessonId ? " in this lesson" : lesson ? ` in the lesson ${lesson.title}` : ""} is solved.`
                : state[i] === "ready"
                  ? "Ready: everything it uses is settled, so it can be started now."
                  : `Stated: it waits on ${names(waiting)}.`;
    return (
      <div data-selected={n.id} className="mt-2 rounded-xl border border-line bg-raised/40 p-3 text-sm">
        <p className="font-semibold text-fg">
          {n.label}
          {top.has(i) && <span className="font-normal text-fg-3"> (the theorem)</span>}
        </p>
        {says && <p className="mt-1 text-fg-2">{says}</p>}
        <p className="mt-1 text-fg-2">{why}</p>
        {state[i] === "proved" && below.length > 0 && <p className="mt-1 text-fg-2">{`Its own proof is done, but it rests on ${names(below)}, not proved yet.`}</p>}
        <p className="mt-1 text-fg-3">{bp.uses[i].length ? `Uses ${names(bp.uses[i])}.` : "Uses nothing in this picture."} {users.length ? `Used by ${names(users)}.` : state[i] === "definition" ? "" : "Nothing here uses it."}</p>
        {markable(i) && (marks.has(n.id) || state[i] === "ready") && (
          <div className="mt-2">
            <Button onClick={() => toggleMark(i)}>{marks.has(n.id) ? "Unmark it" : "Mark it proved"}</Button>
          </div>
        )}
      </div>
    );
  }
}
