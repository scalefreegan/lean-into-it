// The routes that ask Lean: /api/check (an exercise's proof), /api/playground
// (any Lean source, nothing scored), /api/gallery (a Famous Proofs entry)
// and /api/lean (can Lean check a proof now, and start it again).

import { isLadder, onBoard } from "../shared/ladder.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import { parseGoals, sameGoals, type Goal } from "../shared/goals.ts";
import { leavesGoals, suggestion, UNCHANGED } from "../shared/explain.ts";
import { withRemoved } from "../shared/interactive.ts";
import { mapGoal, namesInLine, type StepGoals } from "../shared/proofmap.ts";
import { assemble, axiomsOf, bracketOf, commandInBody, leftBrackets, commandsOf, commandsSource, replayOf, usesOf, bodyLines, endOfBody, escapesIn, fillBody, fillProblem, gapPosition, judge, lex, ringFailures, ringNotes, toBody, toSource, type BodyDiagnostic, type Position, forbiddenIn } from "../shared/proof.ts";
import type { CheckReply, CheckRequest, GalleryRequest, LeanStatus, PlaygroundReply, PlaygroundRequest } from "../shared/wire.ts";
import { galleryExercise, type Exercise } from "../shared/content.ts";
import { isFixed, isReading, optionGoals, readPairing, sameState } from "../shared/recognize.ts";
import { unsolvedGoals } from "../shared/goals.ts";
import { bareAnswer, COUNTER_PREFIX, counterBody, negation, readAnswer, splitStatement, valuesProblem, wrongSide } from "../shared/truefalse.ts";
import { hintRung, recordAttempt, solvedSince } from "../../scripts/db/progress.ts";
import { startOfDay } from "../shared/progress.ts";
import { elapsedFrom } from "../shared/clock.ts";
import { learnerId, rawDb } from "./db.ts";
import { LeanAbandoned, LeanTimeout, LeanUnavailable, leanProblem, leanServer, leanToolchain, restartTutorLean, wantedWhile, type LeanCheck, type LeanServer } from "./lean/lsp.ts";
import { loadContent } from "./loader.ts";
import { HttpError, methodNotAllowed, readJsonBody, sendJson } from "./sse.ts";

/** A proof body is a few lines; a playground file a few screens. */
const MAX_BODY = 20_000;
const MAX_SOURCE = 200_000;

function isPosition(v: unknown): v is Position {
  const p = v as Position | null;
  return !!p && Number.isInteger(p.line) && Number.isInteger(p.character) && p.line >= 0 && p.character >= 0;
}

/** Lean being absent or stuck is a state to explain (503), not a crash. */
async function withLean<T>(run: (lean: LeanServer) => Promise<T>): Promise<T> {
  try {
    return await run(leanServer());
  } catch (e) {
    throw leanError(e);
  }
}

/** Lean, for as long as the browser waits for this reply. A check whose turn
 *  comes after the browser has stopped waiting (it asked again as the
 *  learner typed on) is skipped, not sent to Lean (lsp.ts wantedWhile), and
 *  this resolves to null: there is no one to answer and nothing to record. */
async function whileAsked<T>(res: ServerResponse, run: (lean: LeanServer) => Promise<T>): Promise<T | null> {
  const asked = new AbortController();
  if (res.destroyed) asked.abort();
  res.on("close", () => {
    if (!res.writableFinished) asked.abort();
  });
  try {
    return await wantedWhile(asked.signal, () => withLean(run));
  } catch (e) {
    if (e instanceof LeanAbandoned) return null;
    throw e;
  }
}

/** What a failure of Lean itself becomes for the browser: a 503 whose
 *  sentence is Lean's own, and a code that says whether it was this proof
 *  that ran out of time (Lean is still there) or Lean that could not answer. */
export function leanError(e: unknown): unknown {
  if (e instanceof LeanTimeout) return new HttpError(503, e.message, "lean_timeout");
  if (e instanceof LeanUnavailable) return new HttpError(503, e.message, "lean_unavailable");
  return e;
}

/**
 * Check an answer to an exercise: the pure part of /api/check, so tests can
 * run it against a real Lean without HTTP or a database. For kind `prove`
 * the answer is the proof body. For `fill` it is what goes in the gap, and
 * the body is the exercise's own proof with it put there.
 */
export async function checkExercise(lean: LeanServer, exercise: Exercise, answer: string, cursor?: Position, map = false): Promise<CheckReply> {
  if (exercise.kind === "truefalse") return checkTrueFalse(lean, exercise, answer, cursor);
  if (exercise.kind === "predict") return checkPredict(lean, exercise, answer);
  if (isFixed(exercise.kind)) return checkFixed(exercise, answer);
  if (exercise.kind !== "fill") return checkBody(lean, exercise, answer, answer, cursor, map && exercise.kind === "prove");
  const fill = answer.trim();
  // Nothing in the gap yet: only what the missing step has to prove, and an empty gap is never solved.
  if (!fill) return { ...refuse(null), cursorGoals: await gapGoals(lean, exercise) };
  const wrong = fillProblem(fill);
  if (wrong) return refuse(wrong);
  if (exercise.options.length && !exercise.options.includes(fill)) return refuse("That is not one of the choices.");
  const reply = await checkBody(lean, exercise, fillBody(exercise.proof, fill), fill);
  // The fill has been judged. If Lean is lost only now, the verdict stands and no state is shown with it.
  let cursorGoals: Goal[] = [];
  try {
    cursorGoals = await gapGoals(lean, exercise);
  } catch (e) {
    if (!(e instanceof LeanUnavailable)) throw e;
  }
  return { ...reply, cursorGoals };
}

/** Per fill exercise (its statement, definitions and proof): the state shown beside it. */
const gapStates = new Map<string, Goal[]>();

/** Where a line's own step starts: past the indentation, and past a bullet. */
const stepStart = (line: string) => /^\s*(?:[·.]\s+)?/.exec(line)![0].length;
/** A line with nothing on it but space or a comment. */
const idle = (line: string) => !line.trim() || line.trim().startsWith("--");

/**
 * What a stretch of a proof does to the brackets around it (of `bareLines`,
 * so a bracket in a string or a comment does not count): `open`, how
 * many it leaves open; `closed`, whether it closes one that was open before
 * it; `comma`, whether a comma in it stands outside every bracket it opens.
 */
function brackets(text: string): { open: number; closed: boolean; comma: boolean } {
  let open = 0;
  let closed = false;
  let comma = false;
  for (const c of text) {
    if ("([{⟨".includes(c)) open++;
    else if (")]}⟩".includes(c)) {
      if (open) open--;
      else closed = true;
    } else if (c === "," && open === 0) comma = true;
  }
  return { open, closed, comma };
}

/** A proof's lines with its strings and comments blanked, every character where it was. */
const bareLines = (proof: string) => bodyLines(lex(proof).bare);

/** The proof from one place up to another. */
function stretch(lines: string[], from: Position, to: Position): string {
  if (from.line === to.line) return lines[from.line].slice(from.character, to.character);
  return [lines[from.line].slice(from.character), ...lines.slice(from.line + 1, to.line), lines[to.line].slice(0, to.character)].join("\n");
}

/** The most places `gapGoals` asks Lean about: each costs an elaboration. */
const GAP_PLACES = 8;

/**
 * The places a step of a fill exercise's proof might start, at or before
 * the gap, nearest first:
 *
 * - the gap;
 * - on the gap's line, after each `by`, `=>`, `<;>` and `;` before the gap;
 * - the start of the gap's line (past a bullet);
 * - going up, the start of each line set in no further than any so far: the
 *   first line of the move the gap is in, then the moves that one is in.
 *
 * None where a bracket that was open at the place closes before the gap:
 * a step that starts there is over by then (`f (by simp) <gap>`).
 *
 * The layout only says where to look, and most of these are not the start
 * of a step. Lean says which are (`gapGoals`).
 */
export function gapPlaces(proof: string): Position[] {
  const gap = gapPosition(proof);
  if (!gap) return [];
  const lines = bodyLines(proof);
  const bare = bareLines(proof);
  const places: Position[] = [gap];
  const add = (p: Position) => {
    if (!places.some((q) => q.line === p.line && q.character === p.character) && !brackets(stretch(bare, p, gap)).closed) places.push(p);
  };
  const before = lines[gap.line].slice(0, gap.character);
  for (const opener of [...before.matchAll(/(?:\bby|=>|<;>|;)\s+/g)].reverse()) add({ line: gap.line, character: opener.index + opener[0].length });
  let col = Infinity;
  for (let line = gap.line; line >= 0; line--) {
    if (line !== gap.line && idle(lines[line])) continue;
    const at = stepStart(lines[line]);
    if (at > col) continue;
    col = at;
    add({ line, character: at });
  }
  return places.slice(0, GAP_PLACES);
}

/** A step that changes nothing but to leave its name among the facts. Not a term: where no step can start, Lean cannot read it. */
const HERE = "lii_here";
const MARK = `obtain ${HERE} : True := trivial`;
/** What the small proof inside `ASK` has to prove: a goal no proof has unless the mark is in reach of it. */
const REACHED = `${HERE} = ${HERE}`;
/** What stands in the gap: `sorry`, as a step or as a term, after a small proof about the mark. */
const ASK = `(have lii_seen : ${REACHED} := (by rfl); sorry)`;
/** What stands in a gap Lean would not read `ASK` in: a name, which Lean can at least read past. */
const NAME = "lii_gap";

/**
 * What the missing step of a fill exercise has to prove: Lean's state at
 * the nearest of `gapPlaces` where a step starts that the gap is in. Lean
 * is asked, a place at a time, with a marking step written at the place and
 * `ASK` in the gap:
 *
 * 1. if the mark is among the facts just after the marking step, the step
 *    ran, so a step starts there, and Lean's state at that point is the
 *    state before it. Inside a term the mark does not run (there Lean would
 *    answer with the state the whole move leaves, which shows what the fill
 *    did);
 * 2. if Lean has the goal `REACHED` inside the gap, it read the gap with
 *    the mark in reach: the gap is in that step, or after it in the same
 *    block. A proof inside a term that closed before the gap
 *    (`exact ⟨by simp, <gap>⟩`) is a step, and not this one.
 *
 * Lean does not always read what is in the gap: not where a name goes
 * (`intro <gap>`, `fun <gap> =>`, `h.<gap>`), and not in `rw [<gap>]`, which
 * gives up on the `sorry` first. Then it has no such goal even with the
 * mark at the proof's first step, and 2 cannot be asked. In its place: a
 * place inside a bracket is passed over when a comma lies between it and
 * the gap, outside every bracket opened after it. The comma starts the
 * next thing in that bracket, and a step that started at the place is over
 * (`⟨by simp, fun <gap> => …⟩`); with no bracket around the place, a comma
 * is the step's own (`use b, h.<gap>`). The state is then read again with
 * a name in the gap: where a name goes `ASK` cannot be read at all, and
 * what Lean makes of the lines after it is not the proof's.
 *
 * No fill is in what Lean reads, the reference one included, so the state
 * cannot give it away, and it is the same whatever is typed. It is
 * remembered under the exercise's statement, definitions and proof, so an
 * exercise that is edited is asked about again. Empty when no place will do: no state is shown. Nothing is
 * remembered when Lean cannot answer.
 */
async function gapGoals(lean: LeanServer, exercise: Exercise): Promise<Goal[]> {
  const key = JSON.stringify([exercise.statement, exercise.given, exercise.proof]);
  const known = gapStates.get(key);
  if (known) return known;
  // Found under this request alone: one that is abandoned takes no other's answer with it.
  const found = await findGapGoals(lean, exercise);
  gapStates.set(key, found);
  return found;
}

async function findGapGoals(lean: LeanServer, exercise: Exercise): Promise<Goal[]> {
  const gap = gapPosition(exercise.proof)!;
  const [asking, named] = [bodyLines(fillBody(exercise.proof, ASK)), bodyLines(fillBody(exercise.proof, NAME))];
  const bare = bareLines(exercise.proof);
  /** Lean on the proof with the mark at a place: the state there if a step starts there, and whether the gap is in its reach. */
  const ask = async (place: Position, lines = asking): Promise<{ state: Goal[]; reached: boolean } | null> => {
    // At the start of a line the mark gets a line of its own, so every line
    // after it stays where it was (a `calc` moved along its line would lose
    // the links under it). Further along a line it goes before what follows,
    // which a line of its own would cut off from the steps before it.
    const own = place.character === stepStart(lines[place.line]);
    const marked = lines
      .flatMap((text, i) => {
        if (i !== place.line) return [text];
        const [head, rest] = [text.slice(0, place.character), text.slice(place.character)];
        return own ? [head + MARK, " ".repeat(place.character) + rest] : [`${head}${MARK}; ${rest}`];
      })
      .join("\n");
    // A proof that steps outside a proof is never handed to Lean (checkBody refuses it too).
    if (escapesIn(marked).length) return null;
    if (await commandRefusal(lean, assemble(exercise.statement, marked, exercise.given), marked, exercise.given)) return null;
    const after = { line: place.line, character: place.character + MARK.length };
    // The small proof in the gap, moved a line down or along its line by the mark.
    const small = ASK.indexOf("rfl");
    const inside = own ? { line: gap.line + 1, character: gap.character + small } : { line: gap.line, character: gap.character + small + (place.line === gap.line ? MARK.length + 2 : 0) };
    const result = await lean.check("exercise", assemble(exercise.statement, marked, exercise.given), [place, after, inside].map((p) => toSource(p, exercise.given)), true);
    const [state, left, within] = [goalsAt(result, 0), goalsAt(result, 1), goalsAt(result, 2)];
    const has = (g: Goal) => g.hypotheses.some((h) => h.names.includes(HERE));
    if (!state.length || state.some(has) || !left.some(has)) return null;
    return { state, reached: within.some((g) => g.target === REACHED) };
  };
  /** Whether Lean reads this gap at all: it does if the gap is in reach of a mark at the proof's first step. */
  let askable: boolean | undefined;
  for (const place of gapPlaces(exercise.proof)) {
    const at = await ask(place);
    if (!at) continue;
    if (!at.reached) {
      const first = asking.findIndex((text) => !idle(text));
      askable ??= (await ask({ line: first, character: stepStart(asking[first]) }))?.reached ?? false;
      if (askable) continue;
      if (brackets(stretch(bare, { line: 0, character: 0 }, place)).open && brackets(stretch(bare, place, gap)).comma) continue;
      return ((await ask(place, named)) ?? at).state;
    }
    return at.state;
  }
  return [];
}

const refuse = (refusal: string | null): CheckReply => ({ solved: false, goals: [], cursorGoals: null, error: null, diagnostics: [], forbidden: [], refusal });

/**
 * Kind `predict` (web/shared/recognize.ts): Lean runs the exercise's
 * `before` lines and its move, and the state it leaves is compared with the
 * one picked. An empty answer asks only for the state before the move (in
 * `cursorGoals`), to show. Lean's state after the move goes back in `goals`
 * once an answer is given, so the learner sees what it really is.
 */
async function checkPredict(lean: LeanServer, exercise: Exercise, answer: string): Promise<CheckReply> {
  const { before, move } = exercise.predict!;
  if (!answer.trim()) {
    const at = await checkBody(lean, exercise, before, before);
    if (at.refusal || at.error) return refuse(`This exercise's own lines fail before the move: ${at.refusal ?? at.error!.message.split("\n")[0]}`);
    return { ...refuse(null), cursorGoals: at.goals };
  }
  const body = before ? `${before}\n${move}` : move;
  const ran = await checkBody(lean, exercise, body, body);
  // A refusal (the lines step outside a proof) means Lean never judged them: nothing to compare with.
  if (ran.refusal || ran.error || ran.forbidden.length) return refuse(`The move fails in this exercise, so there is nothing to predict: ${ran.refusal ?? ran.error?.message.split("\n")[0] ?? "it uses what is switched off"}`);
  // After a bullet or a case the end of the body shows no goal while another
  // case is still open; Lean's "unsolved goals" error names what is left.
  const goals = ran.solved ? [] : ran.goals.length ? ran.goals : unsolvedGoals(ran.diagnostics);
  if (!ran.solved && !goals.length) return refuse("Lean left this proof unfinished but did not say what is left, so there is nothing to compare with.");
  return { ...refuse(null), solved: sameState(optionGoals(answer), goals), goals };
}

/** Kinds `read`, `match` and `flaw` (`isFixed`): a fixed answer, marked against the author's (no Lean). */
export function checkFixed(exercise: Exercise, answer: string): CheckReply {
  if (exercise.kind === "read" || exercise.kind === "flaw") return { ...refuse(null), solved: answer.trim() === exercise.solution.trim() };
  const n = exercise.pairs!.english.length;
  const picks = readPairing(answer, n);
  if (typeof picks === "string") return refuse(picks);
  return { ...refuse(null), solved: picks.every((p, i) => p === i) };
}

/**
 * Kind `truefalse` (web/shared/truefalse.ts). The true side is a proof of
 * the statement, checked as for `prove`. The false side is a proof of the
 * claim's negation that the server writes around the learner's values (and
 * their proof lines, with `witness: proof`); what Lean says is moved back
 * onto the learner's own lines. The side Lean has not backed up is refused
 * with the exercise's `why`, before Lean is asked anything.
 */
async function checkTrueFalse(lean: LeanServer, exercise: Exercise, text: string, cursor?: Position): Promise<CheckReply> {
  const tf = exercise.truefalse!;
  const answer = readAnswer(text);
  if (typeof answer === "string") return refuse(answer);
  if ((answer.side === "true") !== tf.truth) return refuse(wrongSide(tf.truth, tf.why));
  if (answer.side === "true") return checkBody(lean, exercise, answer.body, answer.body, cursor);
  // Only the side so far: nothing to check yet. Proof lines without values are asked for the values.
  if (!answer.values.length && !answer.body.trim()) return refuse(null);
  const split = splitStatement(exercise.statement);
  if (!split) return refuse("This exercise's statement cannot be read.");
  const wrong = valuesProblem(answer.values, tf.names, split);
  if (wrong) return refuse(wrong);
  const written = tf.witness === "proof" ? answer.body : answer.values.join(", ");
  const negated = { ...exercise, statement: negation(split).replace(/^:\s*/, ": ") };
  const shift = (p?: Position) => (p ? { line: p.line + COUNTER_PREFIX, character: p.character } : undefined);
  const reply = await checkBody(lean, negated, counterBody(answer.values, tf.close, tf.witness, answer.body), written, tf.witness === "proof" ? shift(cursor) : undefined);
  // Lines the server wrote are not the learner's: what Lean says about them is said about the values.
  const back = (d: BodyDiagnostic): BodyDiagnostic => {
    const { range, ...rest } = d;
    if (tf.witness !== "proof" || d.line === null || d.line < COUNTER_PREFIX) return { ...rest, line: null };
    const up = (p: Position) => ({ line: p.line - COUNTER_PREFIX, character: p.character });
    return { ...rest, line: d.line - COUNTER_PREFIX, ...(range ? { range: { start: up(range.start), end: up(range.end) } } : {}) };
  };
  const diagnostics = reply.diagnostics.map(back);
  if (tf.witness === "values" && !reply.solved && !reply.refusal && !reply.forbidden.length) {
    const said = reply.error?.message.split("\n")[0] ?? "it leaves something unproved";
    return { ...reply, error: null, diagnostics, refusal: `Lean could not show that the claim fails at ${tf.names.map((n, i) => `${n} = ${answer.values[i]}`).join(", ")}: these values may not be a counterexample. (Lean says: ${said})` };
  }
  return { ...reply, diagnostics, error: reply.error ? back(reply.error) : null };
}

/** The goals at the `i`th position checked: Lean's structured goals, or
 *  where it gave none, its printed goals parsed. */
function goalsAt(result: LeanCheck, i: number): Goal[] {
  return result.structured[i]?.map((g) => g.goal) ?? parseGoals(result.goals[i] ?? []);
}

/** Where the body's last step starts: the first character of its last
 *  line that is not blank. Null for a blank body. */
function lastStep(body: string): Position | null {
  const lines = bodyLines(body);
  for (let line = lines.length - 1; line >= 0; line--) {
    const at = lines[line].search(/\S/);
    if (at >= 0) return { line, character: at };
  }
  return null;
}

/**
 * Check a proof body against an exercise's statement. `written` is the part
 * of the body the learner wrote, which the forbid list applies to.
 * All exercises share one Lean document: they share the import, so moving
 * between them costs a re-check, not a fresh Mathlib load.
 */
/** Sources whose reading found no command in the body, newest last (a bounded set). */
const readSafe = new Set<string>();

/**
 * Why a body is not handed to Lean, or null. After a parse error Lean starts
 * a command wherever one parses, even inside the body's brackets, and runs
 * it though the proof fails (`1elab "x" : command => …`), and no list of
 * words can say where: so Lean first reads the file as a string and says
 * which commands it holds, running none (proof.ts `commandsSource`). One
 * that starts in the body's lines is refused.
 */
async function commandRefusal(lean: LeanServer, source: string, body: string, given: string): Promise<string | null> {
  // A source read before is not asked about again: the reading is the same, and asking would
  // cost Lean the work it keeps from one check of the document to the next.
  // Keyed by the documents opened so far, so a Lean worker started since (after a crash, a timeout,
  // a restart, perhaps on a rebuilt library) is asked again.
  const key = `${lean.opens}\n${source}`;
  if (readSafe.has(key)) return null;
  const read = await lean.check("exercise", commandsSource(source));
  const commands = commandsOf(read.diagnostics, source);
  const bracket = bracketOf(read.diagnostics, source);
  if (!commands || !bracket || !commands.length) return "Lean did not say how it reads this proof, so it was not run. Try again.";
  // Lean's own parse says whether the body stayed inside the brackets the server wrote (lii-2mh).
  if (leftBrackets(bracket, commands[0]!.ok, body, given))
    return "Lean reads this proof as closing the bracket it is written in, so what follows would not be a step of the proof; it was not sent to Lean. Check the brackets: every “)” needs its “(”.";
  if (!commandInBody(commands, body, given) && `${lean.opens}\n${source}` === key) {
    if (readSafe.size >= 500) readSafe.delete(readSafe.values().next().value!);
    readSafe.add(key);
  }
  const stray = commandInBody(commands, body, given);
  if (!stray) return null;
  const text = bodyLines(body)[stray.line - toSource({ line: 0, character: 0 }, given).line]?.trim() ?? "";
  const name = (stray.kind.split(".").pop() ?? stray.kind).replace(/[«»]/g, "");
  return `Lean would read \`${text}\` as the start of a command (\`${name}\`), not a step of the proof, and a command there could run, so this proof was not sent to Lean. Write the proof's steps only; the Playground takes commands.`;
}

async function checkBody(lean: LeanServer, exercise: Exercise, body: string, written: string, cursor?: Position, map = false): Promise<CheckReply> {
  // A body that would step outside a proof is never handed to Lean: what it
  // asks for (`run_tac`, `#eval` …) is a program, and this is not the Playground.
  const escapes = escapesIn(body);
  if (escapes.length) {
    return { solved: false, goals: [], cursorGoals: null, error: null, diagnostics: [], forbidden: [], refusal: escapes[0].message };
  }
  const given = exercise.given;
  const end = toSource(endOfBody(body), given);
  // Last, the start of the last step: Lean marks what a step takes away
  // only on the goals before it (web/shared/interactive.ts withRemoved).
  const last = lastStep(body);
  const positions = [end, ...(cursor ? [toSource(cursor, given)] : []), ...(last ? [toSource(last, given)] : [])];
  // For the proof map: the start and end of every line that is not blank.
  const lines = map ? mapLines(body) : [];
  const mapFrom = positions.length;
  for (const l of lines) positions.push(toSource({ line: l.line, character: l.start }, given), toSource({ line: l.line, character: l.end }, given));
  const source = assemble(exercise.statement, body, given);
  let result: LeanCheck;
  try {
    const refusal = await commandRefusal(lean, source, body, given);
    if (refusal) return { solved: false, goals: [], cursorGoals: null, error: null, diagnostics: [], forbidden: [], refusal };
    result = await lean.check("exercise", source, positions, true, mapFrom);
  } catch (e) {
    // A switched-off tactic is often a search (`try?`, `exact?`) and can run
    // out the time limit. The learner is told it is switched off, which is
    // true whatever Lean would have said, and not that Lean took too long.
    const forbidden = forbiddenIn(written, exercise.forbid);
    if (!(e instanceof LeanTimeout) || !forbidden.length) throw e;
    return { solved: false, goals: [], cursorGoals: null, error: null, diagnostics: [], forbidden, refusal: null };
  }
  // A `ring` that did not finish says so in a note, not an error: whether it
  // failed is read from the goals on either side of it (proof.ts
  // `ringNotes`). The same source again costs Lean no elaboration.
  const notes = ringNotes(result.diagnostics);
  const around = notes.length ? (await lean.check("exercise", source, notes.flatMap((d) => [d.start, d.end]))).goals : [];
  const diagnostics = toBody(ringFailures(result.diagnostics, notes, around), body, given);
  const verdict = judge(diagnostics, body, exercise.forbid, axiomsOf(result.diagnostics, body, given), replayOf(result.diagnostics, body, given), written, usesOf(result.diagnostics, body, given), exercise.theorems);
  // The last step got nowhere: Lean took it, and the goals are as they were before it.
  const unchanged = !verdict.solved && !verdict.error && !verdict.refusal && last !== null && sameGoals(goalsAt(result, 0), goalsAt(result, mapFrom - 1));
  return {
    solved: verdict.solved,
    goals: result.structured[0] ? withRemoved(result.structured[0], last ? result.structured[mapFrom - 1] : null) : parseGoals(result.goals[0] ?? []),
    cursorGoals: cursor && result.goals[1]?.length ? goalsAt(result, 1) : cursor && result.goals[1] ? [] : null,
    error: verdict.error,
    diagnostics,
    forbidden: verdict.forbidden,
    refusal: verdict.refusal,
    ...(map ? { map: proofMapOf(result, lines, mapFrom, new Set(diagnostics.flatMap((d) => (d.severity === "error" && d.line !== null ? [d.line] : []))), verdict.solved ? NOTHING_ASSUMED : assumedLines(body, diagnostics)) } : {}),
    ...(unchanged ? { unchanged: true as const } : {}),
  };
}

/** The most lines the proof map is drawn for: two goal queries each. */
const MAP_LINES = 60;

/** The lines of a body the proof map has a step for: those not blank, with
 *  where their text starts and ends. */
function mapLines(body: string): { line: number; start: number; end: number; text: string }[] {
  return bodyLines(body).slice(0, MAP_LINES).flatMap((text, line) => {
    const start = text.search(/\S/);
    return start < 0 || /^\s*--/.test(text) ? [] : [{ line, start, end: text.length, text }];
  });
}

/** The lines that leave a goal assumed: `written`, those with a `sorry` in
 *  them (or `admit`, `stop` or `sorryAx`, which are the same; not a field
 *  of that name, `r.stop`); `searched`, those whose
 *  search proposed lines that leave goals: an `apply?` that finds no finished
 *  line, which puts a `sorry` in its place. Lean's warning ("declaration uses
 *  `sorry`") points at the statement, never at the line. */
function assumedLines(body: string, diagnostics: BodyDiagnostic[]): { written: Set<number>; searched: Set<number> } {
  const written = bareLines(body).flatMap((text, line) => {
    const names = namesInLine(text.replace(/(?<=[\p{L}\p{N}_')\]⟩])\.(?:stop|admit)\b/gu, ""));
    return ["sorry", "sorryAx", "admit", "stop"].some((w) => names.has(w)) ? [line] : [];
  });
  const searched = diagnostics.flatMap((d) => (d.severity === "info" && d.line !== null && suggestion(d.message) !== null && leavesGoals(d.message) ? [d.line] : []));
  return { written: new Set(written), searched: new Set(searched) };
}
const NOTHING_ASSUMED: ReturnType<typeof assumedLines> = { written: new Set(), searched: new Set() };

/** The proof map's data from a check: the goals at the start, and Lean's
 *  goals around each line. A line with an error is left out (what Lean
 *  reports after it is its recovery, not the line's work), and so is a line
 *  Lean gave no goals for (after an error, the rest of its block). An error
 *  on the head of a block (\`induction n with\` missing a case) leaves the
 *  lines inside it, which Lean did run. */
function proofMapOf(result: LeanCheck, lines: ReturnType<typeof mapLines>, from: number, errorLines: Set<number>, assumed: ReturnType<typeof assumedLines>): NonNullable<CheckReply["map"]> {
  const steps: StepGoals[] = [];
  lines.forEach((l, i) => {
    const before = result.structured[from + 2 * i];
    const after = result.structured[from + 2 * i + 1];
    if (!before || !after) return;
    if (errorLines.has(l.line)) {
      // The head of a block still says where the block's goals came from: as a line that made nothing yet.
      if (/(\bwith|\bby|=>|:=)\s*$/.test(l.text.replace(/--.*$/, "").trimEnd())) steps.push({ line: l.line, text: l.text, before: before.map(mapGoal), after: before.map(mapGoal), refused: true });
      return;
    }
    // A search that left its goal on the board assumed nothing: the goal is still there to prove.
    const unproved = assumed.written.has(l.line) || (assumed.searched.has(l.line) && !after.some((g) => g.id === before[0]?.id));
    steps.push({ line: l.line, text: l.text, before: before.map(mapGoal), after: after.map(mapGoal), ...(unproved ? { unproved: true as const } : {}) });
  });
  // If a continuation line has an error, mark its enclosing step as refused.
  // A continuation line doesn't start with a bullet (·, •, .) and doesn't end with block-opening syntax.
  // Find each error line that wasn't added as a refused step (it was a continuation, not a head).
  for (let i = 1; i < lines.length; i++) {
    const errorLine = lines[i];
    if (!errorLines.has(errorLine.line)) continue;
    const isHeadOfBlock = /(\bwith|\bby|=>|:=)\s*$/.test(errorLine.text.replace(/--.*$/, "").trimEnd());
    if (isHeadOfBlock) continue; // Already handled above
    const startsWithBullet = /^\s*[·•.]\s+/.test(errorLine.text);
    if (startsWithBullet) continue; // Also already handled
    // This is an error on a continuation line. Find the step it belongs to by looking backwards.
    // The step it belongs to is the most recent line that starts with a bullet OR has shallower indentation.
    const errorIndent = errorLine.start;
    for (let j = i - 1; j >= 0; j--) {
      const prevLine = lines[j];
      const prevIndent = prevLine.start;
      const prevStartsWithBullet = /^\s*[·•.]\s+/.test(prevLine.text);
      if (prevIndent < errorIndent || (prevIndent === errorIndent && prevStartsWithBullet)) {
        // Found the head of the step containing the error. Mark it as refused.
        const headStep = steps.find((s) => s.line === prevLine.line);
        if (headStep && !headStep.refused) {
          headStep.refused = true;
          headStep.after = headStep.before; // Refused steps have no progress
        }
        break;
      }
    }
  }
  const start = lines.length ? result.structured[from] : result.structured[0];
  return { start: (start ?? []).map(mapGoal), steps };
}

export async function handleCheck(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const input = await readJsonBody<Partial<CheckRequest>>(req);
  if (typeof input.lessonId !== "string" || typeof input.exerciseId !== "string" || typeof input.body !== "string") {
    throw new HttpError(400, "lessonId, exerciseId and body are required");
  }
  if (input.body.length > MAX_BODY) throw new HttpError(413, "that proof is too long");
  const cursor = isPosition(input.cursor) ? input.cursor : undefined;
  const lesson = loadContent().lessons.find((l) => l.id === input.lessonId);
  const exercise = lesson?.exercises.find((e) => e.id === input.exerciseId);
  if (!lesson || !exercise) throw new HttpError(404, "no such exercise");

  // A fill is kept as it was checked, without the spaces around it.
  const body = exercise.kind === "fill" ? input.body.trim() : input.body;
  // A fixed answer needs no Lean, so it is marked even while Lean is down.
  const fixed = isFixed(exercise.kind);
  // A press of Check is an attempt whether or not the page is still there
  // to show its verdict: it is always run, and kept. Live checks are skipped
  // once the editor has asked again.
  const run = (lean: LeanServer) => checkExercise(lean, exercise, body, cursor, input.map === true);
  const reply = fixed ? checkFixed(exercise, body) : input.record === "submitted" ? await withLean(run) : await whileAsked(res, run);
  if (!reply) return;
  // Looking at an empty gap is not an attempt at it, nor is choosing the
  // right side of a true-or-false before writing anything (the wrong side
  // is), nor asking for the state a prediction starts from.
  const tf = exercise.kind === "truefalse" ? readAnswer(body) : null;
  const bare =
    ((exercise.kind === "fill" || exercise.kind === "predict" || fixed) && !body.trim()) ||
    (tf !== null && (typeof tf === "string" || (bareAnswer(tf, exercise.truefalse!.witness) && reply.refusal === null)));
  if (!bare) await keep(lesson.id, exercise.id, body, reply, input.record, exercise.kind === "prove" && isLadder(input.ladder) && !(onBoard(input.ladder) && exercise.mode === "typed") ? input.ladder : null, elapsedFrom(input.elapsedMs));
  sendJson(res, 200, reply);
}

/** /api/gallery: one Famous Proofs entry checked by Lean: with no cursor,
 *  its proof map; with one, the goals there (and no map, which costs two
 *  goal queries a line). Only the entry's id comes from the
 *  browser: its statement and proof are read from content/gallery.yaml.
 *  Nothing is recorded; the gallery is not an exercise. */
export async function handleGallery(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const input = await readJsonBody<Partial<GalleryRequest>>(req);
  if (typeof input.id !== "string") throw new HttpError(400, "id is required");
  const entry = loadContent().gallery?.find((e) => e.id === input.id);
  if (!entry) throw new HttpError(404, "no such proof in the gallery");
  const cursor = isPosition(input.cursor) ? input.cursor : undefined;
  const reply = await whileAsked(res, (lean) => checkExercise(lean, galleryExercise(entry), entry.solution, cursor, cursor === undefined));
  if (reply) sendJson(res, 200, reply);
}

/** Which checks become attempt rows (wire.ts CheckRequest.record). A check
 *  with no `record` is not an attempt. A live or board solve is kept once a
 *  day (a proof typed live is re-checked on every pause); a submitted one is
 *  always kept, and the mastery replay counts a repeat of the row before it
 *  on the same day only once (web/shared/progress.ts). On a later day a
 *  solve is kept again: then it is a review. */
async function keep(lessonId: string, exerciseId: string, body: string, reply: CheckReply, record: unknown, ladder: number | null, elapsedMs: number | null): Promise<void> {
  // First: a check that records nothing must not need the database.
  if (record !== "rejected" && record !== "submitted" && record !== "live") return;
  const refused = reply.error !== null || reply.forbidden.length > 0 || reply.refusal !== null;
  const db = rawDb();
  const learner = await learnerId();
  // The Tutor's hints on this exercise today: rung 3 gave the line, and
  // makes the check assisted (seen, not credited).
  const rung = (await hintRung(db, learner, lessonId, exerciseId, startOfDay(new Date()))) || null;
  if (reply.solved) {
    if (record !== "submitted" && (await solvedSince(db, learner, lessonId, exerciseId, startOfDay(new Date())))) return;
    await recordAttempt(db, learner, { lessonId, exerciseId, body, solved: true, rung, inputRung: ladder, elapsedMs });
    return;
  }
  // A board move that got nowhere is a stumble too, though Lean raised no error.
  const nowhere = record === "rejected" && !refused && reply.unchanged === true;
  if (record === "submitted" || (record === "rejected" && refused) || nowhere) {
    const reading = (await findExercise(lessonId, exerciseId))?.kind;
    const error = reply.error?.message ?? reply.refusal ?? (reply.forbidden.length ? `uses ${reply.forbidden.join(", ")}` : nowhere ? UNCHANGED : reading && isReading(reading) ? "a wrong answer" : "unsolved goals");
    await recordAttempt(db, learner, { lessonId, exerciseId, body, solved: false, error, rung, inputRung: ladder, elapsedMs });
  }
}

export async function handlePlayground(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== "POST") return methodNotAllowed(res, "POST");
  const input = await readJsonBody<Partial<PlaygroundRequest>>(req);
  if (typeof input.source !== "string") throw new HttpError(400, "source is required");
  if (input.source.length > MAX_SOURCE) throw new HttpError(413, "that file is too long");
  const cursor = isPosition(input.cursor) ? input.cursor : undefined;
  const source = input.source.endsWith("\n") ? input.source : `${input.source}\n`;
  const result = await whileAsked(res, (lean) => lean.check("playground", source, cursor ? [cursor] : [], true));
  if (!result) return;
  const reply: PlaygroundReply = {
    // Everything Lean said, linters included: here the file is the learner's own.
    diagnostics: result.diagnostics.map((d) => ({ severity: d.severity, message: d.message, line: d.start.line, range: { start: d.start, end: d.end } })),
    cursorGoals: cursor && result.goals[0] ? goalsAt(result, 0) : null,
  };
  sendJson(res, 200, reply);
}

export function leanStatus(): LeanStatus {
  const missing = leanProblem();
  const health = missing ? { state: "down" as const, problem: missing } : leanServer().health();
  return { ...health, installed: !missing, toolchain: leanToolchain() };
}

/** GET /api/lean and /api/lean/status: can Lean check a proof now.
 *  POST /api/lean/restart: stop it and start it again. */
export async function handleLean(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const route = (req.url ?? "/").split("?")[0].replace(/\/+$/, "");
  if (route === "/restart") {
    if (req.method !== "POST") return methodNotAllowed(res, "POST");
    if (!leanProblem()) {
      // A failure to start is not an error of this request: the status says it.
      await leanServer().restart().catch(() => {});
      void restartTutorLean();
      warmLean();
    }
    return sendJson(res, 200, leanStatus());
  }
  if (route !== "" && route !== "/status") return sendJson(res, 404, { error: "no such route" });
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  sendJson(res, 200, leanStatus());
}

/** Load Mathlib into the exercise document before the first click needs it.
 *  Best effort: a failure here is reported by the first real check. */
export function warmLean(): void {
  if (leanProblem()) return;
  leanServer()
    .check("exercise", assemble("(P : Prop) (hP : P) : P", "exact hP"), [])
    .catch(() => {});
}

/** An exercise by its ids, from the content as now loaded. */
async function findExercise(lessonId: string, exerciseId: string): Promise<Exercise | undefined> {
  return loadContent().lessons.find((l) => l.id === lessonId)?.exercises.find((e) => e.id === exerciseId);
}
