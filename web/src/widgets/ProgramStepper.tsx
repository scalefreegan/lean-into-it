import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { becomes, callText, foldOf, frameAt, holdsAt, invariantAt, proofCaseAt, readStepper, showExpr, showValue, stateAt, type CallNode, type Induction, type LoopNode, type PassNode, type Stepper } from "../../shared/stepper.ts";
import { Button, cx, Notice } from "../ui.tsx";
import { str } from "./params.ts";
import type { WidgetProps } from "./types.ts";

// `program-stepper`: a small Lean program run a step at a time
// (web/shared/stepper.ts runs it). The calls are drawn as a tree as they are
// entered, and given their results as they return. Beside it, the program
// with the case the selected call matched lit, and, with a proof, the
// induction case that call falls under: a base case is a leaf, a step case
// a node whose induction hypotheses are the property at the calls below it.
// A loop is drawn by its passes instead (LoopView): the state after each,
// and the invariant at each state.

export function ProgramStepper({ params }: WidgetProps) {
  const read = useMemo(() => readStepper(params), [params]);
  if (typeof read === "string") return <Notice tone="warn">{`This program cannot be stepped through: ${read}`}</Notice>;
  if (read.loop) return <LoopView s={read} loop={read.loop} program={String(params.program)} caption={str(params, "caption", "")} />;
  return <StepperView s={read} program={String(params.program)} proof={typeof params.proof === "string" ? params.proof : null} caption={str(params, "caption", "")} />;
}

/** The lines a case takes, from its own to the line before the next case (or the end of its block). */
function span(lines: string[], from: number, isCase: (l: string) => boolean): Set<number> {
  const out = new Set([from]);
  for (let n = from + 1; n < lines.length && lines[n]!.trim() && !isCase(lines[n]!) && /^\s/.test(lines[n]!); n++) out.add(n);
  return out;
}

const isCaseLine = (l: string) => /^\s*\|/.test(l);
/** A case of the proof's own induction: a `|` at its cases' column. A `|`
 *  written deeper, inside a case's own tactics (a nested `cases` or
 *  `match`), is not one, and must not cut the case's highlighting short. */
const isProofCaseLine = (ind: Induction) => (l: string) => /^\s*\|/.test(l) && /^ */.exec(l)![0].length === ind.indent;

function StepperView({ s, program, proof, caption }: { s: Stepper; program: string; proof: string | null; caption: string }) {
  const t = s.trace;
  // Without a loop, every node is a call.
  const nodes = t.nodes as CallNode[];
  const last = t.steps.length - 1;
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const f = frameAt(t, i);
  const focus = nodes[picked !== null && f.shown.has(picked) ? picked : f.current]!;
  const head = t.follow[0]!;
  /** To a step, or by one from wherever it is now (two quick clicks are two steps). */
  const go = (to: number | ((now: number) => number)) => {
    setI((now) => Math.max(0, Math.min(last, typeof to === "number" ? to : to(now))));
    setPicked(null);
  };
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowRight: (n: number) => n + 1, ArrowLeft: (n: number) => n - 1, Home: () => 0, End: () => last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  const programLines = program.replace(/\s+$/, "").split("\n");
  const lit = span(programLines, focus.line, isCaseLine);
  const proofLines = proof?.replace(/\s+$/, "").split("\n") ?? [];
  const inProof = s.induction && focus.fn === head ? proofCaseAt(t, s.induction, focus) : null;
  const proofLit = inProof ? span(proofLines, inProof.case.line, isProofCaseLine(s.induction!)) : new Set<number>();
  const holds = (n: CallNode) => (s.property && n.fn === head ? holdsAt(t.program, s.property, n.args) : null);
  // `follow` may leave some of the top call's own calls undrawn, so the
  // tree can be a forest (several roots, not one): finished is the whole
  // trace stepped through, not any one node done.
  const finished = i === last;

  const now = nodes[f.current]!;
  const said = f.at === "enter" ? `${callText(now)} is called.` : `${callText(now)} returns ${showValue(now.result!)}.`;

  const node = (id: number, depth: number): ReactNode => {
    const n = nodes[id]!;
    const h = holds(n);
    const pc = s.induction && n.fn === head ? proofCaseAt(t, s.induction, n) : null;
    const def = t.program.defs.get(n.fn)!;
    const tag = pc ? `${pc.case.name}, ${pc.case.hypotheses.length ? "step" : "base case"}` : def.cases && n.case !== null ? def.cases[n.case]!.text : null;
    const kids = n.children.filter((k) => f.shown.has(k));
    return (
      <li key={id} data-node={id} className={cx(depth > 0 && "border-l border-line-strong pl-3")}>
        <button
          type="button"
          onClick={() => setPicked(id)}
          aria-pressed={focus.id === id}
          className={cx(
            "my-1 flex w-full flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg border px-2.5 py-1.5 text-left text-sm",
            focus.id === id ? "border-accent bg-accent-soft" : "border-line bg-raised hover:border-line-strong",
            f.current === id && "ring-2 ring-accent",
          )}
        >
          <span className="lean text-fg">{callText(n)}</span>
          {f.done.has(id) ? <span className="lean text-fg" data-result>= {showValue(n.result!)}</span> : <span className="text-fg-3">…</span>}
          {tag && <span className="text-xs text-fg-3">{tag}</span>}
          {n.measure !== undefined && (
            <span className="lean text-xs text-fg-3" data-measure={showValue(n.measure)} title="What shrinks at each call (termination_by)">
              {def.measureText} = {showValue(n.measure)}
            </span>
          )}
          {h && (
            <span data-holds={h.holds} className={cx("lean ml-auto text-xs", h.holds ? "text-good" : "text-bad")}>
              {h.holds ? "✓" : "✗"} {h.sides ?? (h.holds ? "holds" : "fails")}
            </span>
          )}
        </button>
        {kids.length > 0 && <ul className="ml-3">{kids.map((k) => node(k, depth + 1))}</ul>}
      </li>
    );
  };

  const focusHolds = holds(focus);
  return (
    <figure data-widget="program-stepper" className="max-w-5xl rounded-2xl border border-line-strong bg-panel p-4 shadow-sm sm:p-5" onKeyDown={onKey}>
      <p className="text-sm text-fg-2">
        Running <span className="lean text-fg">{t.call}</span>
        {finished && (
          <>
            {" "}
            gives <span className="lean text-fg">{showValue(t.value)}</span>
          </>
        )}
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <pre className="lean overflow-x-auto rounded-xl border border-line bg-raised py-2 text-sm leading-6" aria-label="The program">
            {programLines.map((l, n) => (
              <div key={n} data-lit={lit.has(n) || undefined} className={cx("px-3", lit.has(n) ? "bg-accent-soft text-fg" : "text-fg-2")}>
                {l || " "}
              </div>
            ))}
          </pre>
          {proof && s.property && (
            <div>
              <p className="mb-1 text-sm text-fg-2">
                The property, proved by induction on <span className="lean text-fg">{s.induction!.variable}</span>:
              </p>
              <pre className="lean overflow-x-auto rounded-xl border border-line bg-raised py-2 text-sm leading-6" aria-label="The proof">
                <div className="px-3 text-fg">
                  example {s.property.binders} : {s.property.bodyText} := by
                </div>
                {proofLines.map((l, n) => (
                  <div key={n} data-lit={proofLit.has(n) || undefined} className={cx("px-3 pl-7", proofLit.has(n) ? "bg-accent-soft text-fg" : "text-fg-2")}>
                    {l || " "}
                  </div>
                ))}
              </pre>
            </div>
          )}
          {!proof && s.property && (
            <p className="text-sm text-fg-2">
              Checked at each call of <span className="lean text-fg">{head}</span>: <span className="lean text-fg">{s.property.bodyText}</span>
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <ul aria-label="The calls" data-tree>
            {/* Like a node's children, a root is drawn once its call has been entered. */}
            {t.roots.filter((r) => f.shown.has(r)).map((r) => node(r, 0))}
          </ul>
          <div className="rounded-xl border border-line px-3 py-2 text-sm text-fg-2" data-focus>
            <p>
              <span className="lean text-fg">{callText(focus)}</span>
              {focus.case !== null && (
                <>
                  {" "}
                  matches <span className="lean text-fg">| {t.program.defs.get(focus.fn)!.cases![focus.case]!.text}</span>
                </>
              )}
              {focus.bindings.length > 0 && <>, so {focus.bindings.map(([k, v], n) => <span key={n} className="lean text-fg">{`${n ? ", " : ""}${k} = ${showValue(v)}`}</span>)}</>}.{" "}
              {f.done.has(focus.id) ? (
                <>
                  It returns <span className="lean text-fg">{showValue(focus.result!)}</span>.
                </>
              ) : (
                <>
                  It becomes <span className="lean text-fg">{becomes(t, focus, f.done)}</span>.
                </>
              )}
            </p>
            {focusHolds && s.property && (
              <p className="mt-1">
                The property here: <span className={cx("lean", focusHolds.holds ? "text-good" : "text-bad")}>{focusHolds.sides ?? s.property.bodyText}</span>, {focusHolds.holds ? "true" : "false"}.
              </p>
            )}
            {inProof && (
              <p className="mt-1" data-proof-case={inProof.case.name}>
                In the proof this call is the case <span className="lean text-fg">{inProof.case.name}</span>
                {inProof.hypotheses.length === 0 ? ", a base case: it needs nothing from any other call." : ": "}
                {inProof.hypotheses.map((h, n) => (
                  <span key={h.name}>
                    {n ? "; " : ""}
                    <span className="lean text-fg">{h.name}</span> is the property at{" "}
                    {h.node === null ? (
                      "a smaller input"
                    ) : (
                      <button type="button" className="lean text-accent underline" onClick={() => setPicked(h.node)} disabled={!f.shown.has(h.node)}>
                        {callText(nodes[h.node]!)}
                      </button>
                    )}
                  </span>
                ))}
                {inProof.hypotheses.length > 0 && "."}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Step through the program">
        <Button onClick={() => go(0)} disabled={i === 0} aria-label="Back to the start">
          ⏮
        </Button>
        <Button onClick={() => go((n) => n - 1)} disabled={i === 0}>
          ◀ Back
        </Button>
        <Button variant="primary" onClick={() => go((n) => n + 1)} disabled={i === last}>
          Step ▶
        </Button>
        <Button onClick={() => go(last)} disabled={i === last} aria-label="To the end">
          ⏭
        </Button>
        <span className="text-sm text-fg-3" data-step={i}>
          Step {i + 1} of {last + 1}
        </span>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-fg-2" data-said>
        {said}
      </p>
      {caption && <figcaption className="mt-1 text-sm text-fg-3">{caption}</figcaption>}
    </figure>
  );
}

/** A loop, one pass at a time: the program with the lines of the step lit,
 *  the state after every pass so far, and the invariant at each state. */
function LoopView({ s, loop, program, caption }: { s: Stepper; loop: LoopNode; program: string; caption: string }) {
  const t = s.trace;
  const def = t.program.defs.get(loop.fn)!.loop!;
  const names = def.vars.map((v) => v.name);
  const passes = loop.children.length;
  const last = t.steps.length - 1;
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const f = frameAt(t, i);
  const current = t.nodes[f.current]!;
  /** Passes done at this step: 0 before the loop, k after pass k, all of them once it returns. */
  const now = current.kind === "pass" ? current.k : f.at === "exit" ? passes : 0;
  const k = picked !== null && picked <= now ? picked : now;
  const go = (to: number | ((n: number) => number)) => {
    setI((n) => Math.max(0, Math.min(last, typeof to === "number" ? to : to(n))));
    setPicked(null);
  };
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowRight: (n: number) => n + 1, ArrowLeft: (n: number) => n - 1, Home: () => 0, End: () => last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };
  const finished = f.at === "exit" && current.kind === "loop";

  const programLines = program.replace(/\s+$/, "").split("\n");
  const lit = new Set<number>();
  if (k === 0 && !finished) for (const v of def.vars) lit.add(v.line);
  else if (finished && k === passes) lit.add(def.retLine);
  else for (let n = def.forLine; n <= def.bodyEnd; n++) lit.add(n);

  const state = (at: number) => stateAt(t, loop, at);
  const inv = (at: number) => (s.invariant ? invariantAt(t, s.invariant, loop, at) : null);
  const pass = (at: number) => t.nodes[loop.children[at - 1]!] as PassNode;
  const vars = (vs: readonly unknown[]) => names.map((n, j) => `${n} = ${showValue(vs[j] as never)}`).join(", ");
  const fold = def.vars.length === 1 && def.body.length === 1 ? foldText(def) : null;
  const said = finished ? `The loop has made its ${passes} pass${passes === 1 ? "" : "es"}: return ${showExpr(def.ret)} gives ${showValue(loop.result!)}.` : now === 0 ? `Before the loop: ${vars(loop.start)}.` : `Pass ${now}: ${def.x} = ${showValue(pass(now).x)}, and ${changes(names, pass(now))}.`;
  const here = inv(k);
  const before = k > 0 ? inv(k - 1) : null;

  return (
    <figure data-widget="program-stepper" data-loop className="max-w-5xl rounded-2xl border border-line-strong bg-panel p-4 shadow-sm sm:p-5" onKeyDown={onKey}>
      <p className="text-sm text-fg-2">
        Running <span className="lean text-fg">{t.call}</span>
        {finished && (
          <>
            {" "}
            gives <span className="lean text-fg">{showValue(t.value)}</span>
          </>
        )}
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <pre className="lean overflow-x-auto rounded-xl border border-line bg-raised py-2 text-sm leading-6" aria-label="The program">
            {programLines.map((l, n) => (
              <div key={n} data-lit={lit.has(n) || undefined} className={cx("px-3", lit.has(n) ? "bg-accent-soft text-fg" : "text-fg-2")}>
                {l || " "}
              </div>
            ))}
          </pre>
          {fold && (
            <p className="text-sm text-fg-2" data-fold>
              The loop is the fold <span className="lean text-fg">{fold}</span>: the same states, one element at a time.
            </p>
          )}
          {s.invariant && (
            <p className="text-sm text-fg-2">
              The invariant, after <span className="lean text-fg">k</span> passes: <span className="lean text-fg">{s.invariant.bodyText}</span>
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm" aria-label="The passes" data-passes>
              <thead className="text-xs text-fg-3">
                <tr>
                  <th className="px-2 py-1 font-normal">k</th>
                  <th className="lean px-2 py-1 font-normal">{def.x}</th>
                  {names.map((n) => (
                    <th key={n} className="lean px-2 py-1 font-normal">
                      {n}
                    </th>
                  ))}
                  {s.invariant && <th className="px-2 py-1 font-normal">invariant</th>}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: now + 1 }, (_, at) => {
                  const h = inv(at);
                  return (
                    <tr key={at} data-pass={at} className={cx("border-t border-line", at === k && "bg-accent-soft", at === now && "font-medium")}>
                      <td className="px-2 py-1">
                        <button type="button" onClick={() => setPicked(at)} aria-pressed={at === k} className="lean text-fg underline-offset-2 hover:underline">
                          {at}
                        </button>
                      </td>
                      <td className="lean px-2 py-1 text-fg-2">{at === 0 ? "–" : showValue(pass(at).x)}</td>
                      {state(at).map((v, j) => (
                        <td key={j} className="lean px-2 py-1 text-fg">
                          {showValue(v)}
                        </td>
                      ))}
                      {h && (
                        <td data-holds={h.holds} className={cx("lean px-2 py-1 text-xs", h.holds ? "text-good" : "text-bad")}>
                          {h.holds ? "✓" : "✗"} {h.sides ?? (h.holds ? "holds" : "fails")}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="rounded-xl border border-line px-3 py-2 text-sm text-fg-2" data-focus>
            <p>
              {k === 0 ? (
                <>
                  Before the first pass: <span className="lean text-fg">{vars(loop.start)}</span>.
                </>
              ) : (
                <>
                  Pass {k}: <span className="lean text-fg">{`${def.x} = ${showValue(pass(k).x)}`}</span>, and <span className="lean text-fg">{changes(names, pass(k))}</span>.
                </>
              )}
              {finished && k === passes && (
                <>
                  {" "}
                  Then <span className="lean text-fg">return {showExpr(def.ret)}</span> gives <span className="lean text-fg">{showValue(loop.result!)}</span>.
                </>
              )}
            </p>
            {here && s.invariant && (
              <p className="mt-1" data-invariant={here.holds}>
                The invariant with <span className="lean text-fg">k = {k}</span>: <span className={cx("lean", here.holds ? "text-good" : "text-bad")}>{here.sides ?? s.invariant.bodyText}</span>, {here.holds ? "true" : "false"}.{" "}
                {k === 0 ? (here.holds ? "It holds before the first pass." : "It does not hold even before the first pass.") : before?.holds ? (here.holds ? "It held before this pass, so this pass kept it." : "It held before this pass, and this pass broke it.") : here.holds ? "It did not hold before this pass." : "It did not hold before this pass either."}
                {k === passes && finished && here.holds && " After the last pass, it is what the loop gives."}
              </p>
            )}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Step through the loop">
        <Button onClick={() => go(0)} disabled={i === 0} aria-label="Back to the start">
          ⏮
        </Button>
        <Button onClick={() => go((n) => n - 1)} disabled={i === 0}>
          ◀ Back
        </Button>
        <Button variant="primary" onClick={() => go((n) => n + 1)} disabled={i === last}>
          Step ▶
        </Button>
        <Button onClick={() => go(last)} disabled={i === last} aria-label="To the end">
          ⏭
        </Button>
        <span className="text-sm text-fg-3" data-step={i}>
          Step {i + 1} of {last + 1}
        </span>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-sm text-fg-2" data-said>
        {said}
      </p>
      {caption && <figcaption className="mt-1 text-sm text-fg-3">{caption}</figcaption>}
    </figure>
  );
}

/** What a pass changed: `s goes from 1 to 3`, or that it changed nothing. */
function changes(names: string[], p: PassNode): string {
  const moved = names.flatMap((n, j) => (showValue(p.before[j]!) === showValue(p.after[j]!) ? [] : [`${n} goes from ${showValue(p.before[j]!)} to ${showValue(p.after[j]!)}`]));
  return moved.length ? moved.join(", ") : "nothing changes";
}

function foldText(def: Parameters<typeof foldOf>[0]): string | null {
  const fold = foldOf(def);
  return fold && `${fold.list}.foldl (${fold.fn}) ${fold.init}`;
}
