// Lean's error messages, said the way a tutor would say them. Only the
// messages the written lessons can produce are covered; anything else is
// shown as Lean wrote it. The original message is always available beside
// the explanation: reading Lean's own words is part of what is being learned.

import type { Goal } from "./goals.ts";
import type { BodyDiagnostic } from "./proof.ts";

/** What the board reports, in place of a Lean message, for a move that Lean
 *  accepts but that changes nothing (`norm_num` on a goal it cannot touch). */
export const UNCHANGED = "The move ran without error, and the proof state after it is the same as before it.";

/** What the board reports for `constructor` on a goal that is not an "and"
 *  or an "if and only if". Lean would accept the move on many such goals and
 *  do something the learner has not been taught (on "there exists" it leaves
 *  the witness to be filled in later), so the board does not send it. */
export const NOT_SPLITTABLE = "The goal is not of the form A ∧ B or A ↔ B, so the board did not send this move to Lean.";

/** What the board reports for `use` on a goal that is not a "there exists". */
export const NOT_AN_EXISTS = "The goal is not of the form ∃ x, …, so the board did not send this move to Lean.";

/** What the board reports for `obtain` on a fact it has no pattern for. On
 *  some such facts Lean would refuse in words about its internals; on others
 *  it would do something else quietly (an equation is substituted away, a
 *  ≤ between natural numbers split into Lean's own cases), so the board
 *  does not send it. */
export const NO_PARTS = "The fact is not of the form A ∧ B, A ∨ B, A ↔ B or ∃ x, … (nor one of those by definition), so the board did not send this move to Lean.";
/** The same for a fact that is an equation. */
export const NO_PARTS_EQUATION = "The fact is an equation, not of the form A ∧ B, A ∨ B, A ↔ B or ∃ x, … (nor one of those by definition), so the board did not send this move to Lean.";

/** What the board reports for `induction` when the goal has nothing to do induction on. */
export const NO_NUMBER = "There is no natural number and no list among this goal's objects, so the board did not send this move to Lean.";

/** The sentence for a proof whose one goal left is False. */
export const LEFT_FALSE =
  "What is left to show is False, which cannot be proved outright. Either two facts on the board contradict each other: apply a fact of the form “not A” to turn the goal into A, or use contradiction. Or a move gave up a goal that was true: exfalso does that, and Undo or deleting the line takes it back. Or the claim was false all along, and norm_num or simp worked it out to False.";

/** True when `message` is Lean's "unsolved goals" with one goal, and that goal is False. */
export function leftFalse(message: string): boolean {
  return /^unsolved goals/.test(message) && /(^|\n)⊢ False\s*$/.test(message) && !/\n\s*\n/.test(message.trim());
}

/**
 * A calc chain with no strict link (≤ or = all along) where the goal is <
 * (or ≥/= where it is >): Lean does not refuse it, it adds a last link to
 * make up the difference, from the end of the chain to itself, and leaves
 * that as the one goal, "case calc.step ⊢ c < c", which nothing can prove.
 * Inside a bullet or a case the tag has that case's name before it
 * ("left.calc.step"). A goal Lean wraps over several lines is not
 * recognised, and gets the general sentence. The sentence for it, or null
 * when `message` is not that.
 */
export function chainNotStrict(message: string): string | null {
  if (!/^unsolved goals\ncase (?:\S+\.)?calc\.step\n/.test(message) || /\n\s*\n/.test(message.trim())) return null;
  const target = /\n⊢ (.+)\s*$/.exec(message)?.[1].trim();
  if (!target) return null;
  // The two sides are the same expression, so the sign is in the very middle.
  const side = (target.length - 3) / 2;
  const sign = target.slice(side, side + 3);
  if (!Number.isInteger(side) || side < 1 || (sign !== " < " && sign !== " > ") || target.slice(0, side) !== target.slice(side + 3)) return null;
  const strict = sign.trim();
  const end = target.slice(0, side);
  return `This chain gets to ${end}, but none of its links is strict, so it proves less than the goal’s “${strict}”. Lean shows what is missing as one more link, “${target}”, which can never be proved. Change a link to “${strict}”: where a fact you have says “${strict}”, give that link with the fact itself.`;
}

/** What to say about the goal an unfinished proof leaves, when there is something particular to say. */
export function whatIsLeft(message: string): string | null {
  return leftFalse(message) ? LEFT_FALSE : chainNotStrict(message);
}

/** A set given by its property, {n | n > 2} (Lean always prints the bar),
 *  or setOf: what omega passes over without a word once something is a
 *  member of it. With or without ∈: a statement A ⊆ B has its memberships
 *  only after intro, and a typed proof's last line, when refused, has no
 *  goals to show them. A set listed out, {1, 2}, has no bar. */
const MEMBERSHIP = /\{[^{}|]*\||\bsetOf\b/;

/** What `explain` may know beside Lean's message: the exercise's statement
 *  and the facts and goals in view, as one text to search. */
export function around(statement: string, goals: readonly Goal[] | null | undefined): string {
  return [statement, ...(goals ?? []).flatMap((g) => [g.target, ...g.hypotheses.map((h) => h.type)])].join("\n");
}

/** Where in a proof Lean pointed: a tactic that runs another one inside
 *  fails with that one's message (rify says simp made no progress), and only
 *  what is written there tells which it was. */
export interface Place {
  /** The proof up to there. */
  before: string;
  /** What Lean marked; the rest of the line when it only named the line. */
  text: string;
}

/** The place of an error in the proof it was reported for. */
export function placeOf(body: string, { line, range }: Pick<BodyDiagnostic, "line" | "range">): Place | undefined {
  const lines = body.split("\n");
  if (line === null || lines[line] === undefined) return undefined;
  const offset = (at: { line: number; character: number }) => lines.slice(0, at.line).reduce((n, l) => n + l.length + 1, at.character);
  const start = offset(range?.start ?? { line, character: lines[line].search(/\S|$/) });
  return { before: body.slice(0, start), text: body.slice(start, range ? offset(range.end) : offset({ line, character: lines[line].length })) };
}

/** Moves that restate a fact about one kind of number as one about a larger kind, with simp inside. */
const CASTS: Record<string, [from: string, to: string]> = {
  zify: ["natural numbers", "integers"],
  qify: ["natural numbers or integers", "rational numbers"],
  rify: ["natural numbers, integers or rational numbers", "real numbers"],
};

/** What a line like `simp at h1 h2 ⊢` works on, in words. */
function workedOn(text: string): string {
  const at = /\sat\s+([^\n]+)$/.exec(text.trim())?.[1].trim();
  if (!at) return "this goal";
  if (at === "*") return "the goal or any fact";
  return at.split(/\s+/).map((name) => (name === "⊢" ? "the goal" : name)).join(" or ");
}

const NOT_EVENTUALLY = "filter_upwards proves a goal that says something holds eventually, such as ∀ᶠ n in Filter.atTop, p n, from facts that say so too. This goal is not an “eventually”.";

/** filter_upwards given a fact it cannot use; `says` and `filter` as Lean prints them. */
function notForFilterUpwards(fact: string, says: string, filter: string): string {
  const takes = `filter_upwards takes, in its brackets, facts that say something holds eventually, here “∀ᶠ … in ${filter}, …”. ${fact} says “${says}”`;
  if (/^∀ᶠ|=ᶠ\[|≤ᶠ\[/.test(says)) return `${takes}, which is an “eventually”, but not about the same thing as the goal.`;
  if (/^∀[\s\S]*(?:∀ᶠ|=ᶠ\[|≤ᶠ\[)/.test(says)) return `${takes}: it is an “eventually” only once it is given what comes before that.`;
  // "From some place on" written out, about n ≥ N in the goal's own kind of number or another: Lean's message does not say which.
  const atTop = filter === "Filter.atTop";
  const sameKind = "if it is about the same kind of number as the goal";
  if (atTop && /^∀ \S+ > 0, ∃ (\S+), ∀ \S+ ≥ \1, /.test(says)) {
    return `${takes}, which is one such fact for every positive number, written out. Choose the number first: for 1, Filter.eventually_atTop.mpr (${fact} 1 one_pos) is an “eventually” to put there, ${sameKind}.`;
  }
  if (atTop && /^∃ (\S+), ∀ \S+ ≥ \1, /.test(says)) {
    return `${takes}, which is an “eventually” written out. Put Filter.eventually_atTop.mpr ${/\s/.test(fact) ? `(${fact})` : fact} there instead, ${sameKind}.`;
  }
  if (/^∀ /.test(says)) return `${takes}, a “for all”, which does not go in the brackets as it is. Where it is needed, use it in a later line, applied to the thing it is needed for.`;
  return `${takes}, which is not of that form.`;
}

const SET_ADVICE = " A set membership has to be written as its property first, with show or change … at h.";

/** A plain sentence for a Lean error, or null when there is none for it.
 *  `context` (from `around`) is what else is known of the proof; without
 *  it, advice that only some proofs need is given anyway. `place` (from
 *  `placeOf`) is where Lean pointed; without it, a message is taken to come
 *  from the tactic it names. */
export function explain(message: string, context?: string, place?: Place): string | null {
  const first = message.split("\n")[0];
  const flat = (s: string) => s.trim().replace(/\s*\n\s*/g, " ");
  const move = /^[\p{L}_]+/u.exec(place?.text ?? "")?.[0] ?? "";
  let m: RegExpExecArray | null;
  // filter_upwards names library lemmas and unnamed sets (?m.26) the learner never wrote.
  if (first === "Application type mismatch: The argument") {
    const [fact, says, wanted, used] = message.slice(first.length).split(/\nhas type\n|\nbut is expected to have type\n|\nin the application\n/).map(flat);
    if (/^\?m\.\d+ ∈ /.test(wanted) && /^Filter\.mp_mem /.test(used)) {
      const plain = (s: string) => s.replace(/\?m\.\d+/g, "_");
      return notForFilterUpwards(plain(fact), plain(says), plain(wanted).slice("_ ∈ ".length));
    }
  }
  if (/^numerals are data in Lean, but the expected type is a proposition\n\s*\?m\.\d+ ∈ /.test(message)) {
    return "filter_upwards takes, in its brackets, facts that say something holds eventually. A number is not a fact.";
  }
  if (/^Tactic `apply` failed: could not unify the conclusion of the term\n[\s\S]*\(∀ \(a : α\), a ∈ s\) → s ∈ f(?:\n|$)/.test(message)) {
    return NOT_EVENTUALLY;
  }
  // A fact that says n ∈ ?m.26. (Where that is only what a lemma wants, the fact is not to blame.)
  if (place && /\bfilter_upwards\b/.test(place.before) && /(?:has type|is a proof of)\n\s*(?!\?)\S+ ∈ \?m\.\d+\s*(?:\n|$)|^[^\s:]+ : (?!\?)\S+ ∈ \?m\.\d+$/m.test(message)) {
    return "This comes from the filter_upwards line before it: Lean refused a fact in its brackets, and so does not know what the names after with say. Put that line right first.";
  }
  if ((m = /^Tactic `apply` failed: could not unify the conclusion of `([^`]+)`\n\s*(.+)\nwith the goal\n\s*(.+)/.exec(message))) {
    return `${m[1]} ends in “${m[2].trim()}”, but the goal is “${m[3].trim()}”. apply needs a fact whose conclusion is the goal.`;
  }
  if ((m = /^Tactic `apply` failed: could not unify the type of `([^`]+)`\n\s*(.+ ↔ .+)\nwith the goal\n\s*(.+)/.exec(message))) {
    return `${m[1]} says “${m[2].trim()}”, an “if and only if”, which is not the goal “${m[3].trim()}”. Take it apart with obtain first, then apply the direction you need.`;
  }
  if ((m = /^Tactic `apply` failed: could not unify the type of `([^`]+)`\n\s*(.+)\nwith the goal\n\s*(.+)/.exec(message))) {
    return `${m[1]} says “${m[2].trim()}”, which is not the goal “${m[3].trim()}”.`;
  }
  if ((m = /^Type mismatch\n\s*(.+)\nhas type\n\s*(.+)\nof sort `Prop` but is expected to have type\n\s*(.+)\nof sort `Type/.exec(message))) {
    return `${m[1].trim()} is a fact (it says “${m[2].trim()}”), but what is wanted here is a thing of the kind ${m[3].trim()}, such as a number.`;
  }
  if ((m = /^failed to synthesize instance of type class\n\s*(Neg|OfScientific) (\S+)/.exec(message))) {
    return m[1] === "Neg" ? `What is wanted here is one of ${m[2]}, and ${m[2]} has no negative numbers.` : `What is wanted here is one of ${m[2]}, and ${m[2]} has no numbers with a decimal point.`;
  }
  if ((m = /^Function expected at\n\s*(.+)\nbut this term has type\n\s*(.+)/.exec(message))) {
    return `${m[1].trim()} says “${m[2].trim()}”, which is not an “if… then” or a “for all”, so nothing can be given to it. Only a fact of that form takes a fact or a thing after its name.`;
  }
  if ((m = /^Application type mismatch: The argument\n\s*(.+)\nhas type\n\s*(.+)\nbut is expected to have type\n\s*(.+)\nin the application\n\s*(.+)/.exec(message))) {
    return `In ${m[4].trim()}, ${m[1].trim()} says “${m[2].trim()}”, but what goes in that place has to say “${m[3].trim()}”.`;
  }
  if (/^Type mismatch\n\s*Filter\.mp_mem\s/.test(message)) {
    return NOT_EVENTUALLY;
  }
  if ((m = /^Type mismatch\n\s*(.+)\nhas type\n\s*(.+)\nbut is expected to have type\n\s*(.+)/i.exec(message))) {
    return `${m[1].trim()} says “${m[2].trim()}”, but the goal is “${m[3].trim()}”. exact needs a fact that says exactly what the goal says.`;
  }
  // Lean says "target" for change … at h too, so the sentence for change names
  // both. With several goals, show tries each and reports the first.
  if ((m = /^[`'](show|change)[`'] tactic failed, (?:no goals unify with the given pattern\.\n\nIn the first goal, the )?pattern\n\s*([\s\S]+?)\nis not definitionally equal to (?:the )?target\n\s*([\s\S]+?)(?:\n\(Errors for other goals omitted\))?\s*$/.exec(message))) {
    const what = m[1] === "show" ? "the goal" : "the goal, or the fact after at,";
    // Lean wraps a long expression over several indented lines; quote it on one.
    const target = flat(m[3]);
    const example = /∈ \{\S+ \|/.test(target) ? " For a membership such as x ∈ {n | n > 2}, that is x > 2." : "";
    return `${m[1]} restates ${what} as something that means the same by definition, and “${flat(m[2])}” is not “${target}” by definition. Write exactly what it says with its definitions unfolded, and nothing more.${example} A claim that follows from it but says something else has to be proved.`;
  }
  if ((m = /^Tactic `rfl` failed: The left-hand side\n\s*(.+)\nis not definitionally equal to the right-hand side\n\s*(.+)/.exec(message))) {
    return `Lean cannot work “${m[1].trim()}” and “${m[2].trim()}” out to the same thing. rfl only finishes an equation whose two sides compute to something identical.`;
  }
  if (/^Tactic `rfl` failed: Expected the goal to be a binary relation/.test(first)) {
    return "rfl finishes a goal of the form A = B. This goal is not an equation.";
  }
  if ((m = /^Tactic `rewrite` failed: Did not find an occurrence of the pattern\n\s*(.+)\nin the target expression\n\s*(.+)/.exec(message))) {
    const any = /\?[A-Za-z]/.test(m[1]) ? " (A name with a question mark, like ?k, stands for anything at all.)" : "";
    // Lean's sentence is the same when the pattern is there but under a
    // binder, where `rw` cannot reach: "no f ?x in ∀ x, … f x …" would be false.
    const binder = /^\s*(∀|∃)/.exec(m[2]);
    if (binder) {
      const [word, first] = binder[1] === "∀" ? ["for all", "take that thing first with intro"] : ["there exists", "give that thing first with use"];
      return `rw found no “${m[1].trim()}” it can replace in the goal “${m[2].trim()}”.${any} It cannot replace anything that mentions the thing a “${word}” introduces. If what you want to replace is in there, ${first}, and then rewrite.`;
    }
    return `There is no “${m[1].trim()}” in the goal “${m[2].trim()}” to replace.${any} rw replaces the left side of the equation by its right side, and rw ← the right side by the left.`;
  }
  if ((m = /^Invalid rewrite argument: Expected an equality or iff proof or definition name, but `([^`]+)` is a proof of\n\s*(.+)/.exec(message))) {
    return `${m[1]} says “${m[2].trim()}”, which is not an equation. rw needs a fact of the form a = b.`;
  }
  // omega passes over a set membership wherever it is. With nothing else it
  // can read, Lean says "No usable constraints"; otherwise it shows a
  // counterexample that does not mention the membership. Lean's message never
  // shows it; so both sentences end on it, after what Levels 2-3 need, when
  // the statement or the goals in view have a set given by its property (or
  // nothing is known of them).
  if (/^omega could not prove the goal:\nNo usable constraints found/.test(message)) {
    return "omega sees no arithmetic to work with here. It works with whole numbers: adding, comparing, and multiplying by a particular number. Words like Even, Odd or “divides” have to be taken apart with obtain, and the goal given its number with use, first." + (context === undefined || MEMBERSHIP.test(context) ? SET_ADVICE : "");
  }
  if (/^omega could not prove the goal/.test(first)) {
    return "omega could not get the goal from the facts on the board. It knows adding, comparing and multiplying by a particular number. It does not multiply two letters, and it does not look inside a function." + (context === undefined || MEMBERSHIP.test(context) ? SET_ADVICE : "");
  }
  if ((m = /^Tactic `decide` proved that the proposition\n\s*(.+)\nis false/.exec(message))) {
    return `decide checked it, and “${m[1].trim()}” is false.`;
  }
  if (/^Expected type must not contain free variables/.test(first)) {
    return "decide checks a claim about particular numbers by working it out. This goal has a letter in it, which stands for every number at once, so there is nothing to work out.";
  }
  if (/^Tactic `decide` failed to reduce/.test(first) && /Real\.|Classical\.choice/.test(message)) {
    return "decide checks a claim by computing, and a real number cannot be computed with: it may have infinitely many digits. For arithmetic with particular real numbers, use norm_num.";
  }
  if (/^The `ring` tactic failed to close the goal/.test(first)) {
    return "ring could not prove this. It proves an equation that holds by the rules of algebra alone, whatever the letters stand for. Either the two sides are not equal for every value of the letters, or the equation depends on a fact on the board, which ring does not read: rewrite with that fact first. If a letter is being divided by, clear the fractions with field_simp first.";
  }
  if (/^`?ring_nf`? made no progress/.test(first)) {
    return "ring found nothing to do: it could not prove this, and could not even tidy either side. It proves an equation that holds by the rules of algebra alone, whatever the letters stand for, and this goal is not one of those.";
  }
  if (/^linarith failed to find a contradiction/.test(first)) {
    // To prove A ≤ B, linarith assumes the opposite (Lean shows it as a fact
    // named `a✝`) and looks for a contradiction. With no such fact, the goal
    // was not a comparison and only the facts on the board were tried.
    if (!/^a✝ : /m.test(message)) {
      return "linarith found no comparison to prove in this goal, and the facts on the board do not contradict each other. It proves a goal that compares two expressions, with =, ≤ or <. An “and”, a “there exists” or a “for all” has to be taken apart first, with constructor, use or intro.";
    }
    // `nlinarith` fails with the same message.
    return "The facts on the board, each multiplied by a particular number and added up, do not give the goal. To linarith a product of two letters, such as ab or x², is a single unknown quantity with no connection to the letters in it, and so are |x| and f(x). Check that every fact you need is on the board. nlinarith also tries multiplying pairs of facts together; where that is not enough either, the product or the square that matters has to be stated as a fact of its own.";
  }
  if (/^not a positivity goal/.test(first)) {
    return "positivity proves goals of the form 0 < A, 0 ≤ A or A ≠ 0. This goal does not have that form.";
  }
  if (/^failed to prove positivity/.test(first)) {
    return "positivity could not see this from the way the expression is built. It knows that squares and absolute values are not negative, and that sums and products of positive things are positive, and it looks on the board for a fact saying a letter is positive. It cannot do subtraction: as far as it can tell, x − 1 might be negative. linarith is the move for that.";
  }
  if (/^`?gcongr`? did not make progress/.test(first)) {
    return "gcongr compares two sides that are built the same way, part by part, and here it found no parts it can compare. Either the two sides do not have the same form, or they are built with something it has no rule for, such as a function that is not known to be increasing.";
  }
  if ((m = /^invalid 'calc' step, failed to synthesize `Trans` instance\n\s*Trans (\S+) (\S+)/.exec(message))) {
    const sign: Record<string, string> = { "LE.le": "≤", "LT.lt": "<", "GE.ge": "≥", "GT.gt": ">", Eq: "=", Ne: "≠" };
    const [a, b] = [sign[m[1]], sign[m[2]]];
    const which = a && b ? `a “${a}” link and then a “${b}” link` : "two links";
    return `This chain has ${which}, and Lean knows no way to join those into one statement. Every link of a chain has to point the same way: =, ≤ and < go together, and so do =, ≥ and >. A link that points the other way can be turned round: b ≥ c says the same as c ≤ b.`;
  }
  if ((m = /^'calc' expression has type\n\s*(.+)\nbut is expected to have type\n\s*(.+)/.exec(message))) {
    return `This chain proves “${m[1].trim()}”, but the goal is “${m[2].trim()}”. A chain proves what its links add up to: the first thing compared with the last, with < if any link is strict.`;
  }
  if (/^`?field_simp`? made no progress/.test(first)) {
    return "field_simp found no fraction it could clear. Either there is none, or it does not know that what is divided by is not zero.";
  }
  if ((m = /^`push (Not|Bool\.not)` made no progress/.exec(first))) {
    return m[1] === "Not" ? "push Not found no “not” to move: there is none, or it is already as far in as it goes." : "Write push Not, with a capital N. With a small n, not is the function on true and false, and there is none of that here.";
  }
  // Level 6's moves (Lean v4.36.0). fun_prop names what it could not prove;
  // continuity is aesop underneath, and its failure names aesop, not continuity.
  if ((m = /^`fun_prop` was unable to prove `([\s\S]+?)`(?:\n|$)/.exec(message))) {
    const need = /Failed to prove necessary assumption `([^`]+)`/.exec(message);
    return need
      ? `fun_prop could not prove “${m[1].trim()}”. One piece needs “${need[1]}”, which is not true everywhere or not known: the function may fail to be continuous somewhere.`
      : `fun_prop could not prove “${m[1].trim()}”. It takes the formula apart and looks up each piece, and one piece is not known to have the property.`;
  }
  if ((m = /^Tactic `aesop` failed, failed to prove the goal after exhaustive search\.\nInitial goal:\n\s*⊢ (Continuous [\s\S]*?)\n(?:Remaining goals after safe rules:\n[\s\S]*?⊢ (.+))?/.exec(message))) {
    return m[2]
      ? `The search (continuity, or aesop) found no proof that “${m[1].trim()}”. It got as far as “${m[2].trim()}”, a piece it does not know to be continuous: is the function continuous everywhere?`
      : `The search (continuity, or aesop) found no proof that “${m[1].trim()}”. Is the function continuous everywhere?`;
  }
  if (/^`?simp`? made no progress/.test(first)) {
    const where = workedOn(place?.text ?? "");
    if (Object.hasOwn(CASTS, move)) {
      const [from, to] = CASTS[move];
      return `${move} restates a claim about ${from} as one about ${to}, and found nothing to restate in ${where}. Its numbers may be ${to} already, or of a larger kind, or it may not compare numbers at all.`;
    }
    return `simp found nothing in its library of facts that makes ${where} simpler.`;
  }
  // Level 7's moves (Lean v4.36.0).
  if (/^`?simp_all`? made no progress/.test(first)) {
    return "simp_all found nothing to simplify, in the facts or in the goal: no fact rewrites another, and its library of facts has nothing here either.";
  }
  if (/^Tactic `split` failed: Could not split an `if` or `match` expression in the goal/.test(first)) {
    return "split takes apart an if or a match in the goal, one goal for each branch, and found none it can split. If it sits inside a definition, unfold the definition first. An if under a ∀ cannot be split until its variable is introduced (intro it first), and one inside a fun cannot be split at all.";
  }
  if ((m = /^Tactic `split` failed: Could not split an `if` or `match` expression in the type `[\s\S]*` of `([^`]+)`/.exec(message))) {
    return `split at ${m[1]} takes apart an if or a match in ${m[1]}, and found none it can split there.`;
  }
  if ((m = /^Tactic `unfold` failed to unfold `([^`]+)` in\n([\s\S]*)/.exec(message))) {
    const name = m[1].split(".").pop()!;
    return new RegExp(`(^|[^\\w.'])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w'])`, "u").test(m[2])
      ? `${m[1]} is there, but unfold could not open it: it has no definition Lean can unfold. A partial def, a theorem or a constructor has none.`
      : `unfold replaces a name by its definition, and ${m[1]} does not appear where you asked (the goal, or the fact after at). Check the name, and whether it is still there.`;
  }
  // Level 8's (Lean v4.36.0). `apply?` that finishes nothing usually reports no error: see leavesGoals below.
  if (/^Tactic `aesop` failed, made no progress/.test(first)) {
    return "aesop found nothing to do: none of its rules fits the goal or the facts as they stand. That does not show the goal is false. Take a step yourself (intro, a case split, induction, a library fact) and call it again on what is left.";
  }
  if (/^Tactic `induction` failed: major premise type is not an inductive type/.test(first)) {
    return "Induction is done on a natural number or on a list. What was picked is neither.";
  }
  if (message === NO_NUMBER) {
    return "Induction is done on a natural number or on a list, and there is neither among the objects of this goal.";
  }
  if (message === NO_PARTS || message === NO_PARTS_EQUATION) {
    const rest = message === NO_PARTS_EQUATION ? " An equation is used with rw instead: it replaces one side with the other." : "";
    return `obtain takes a fact apart when it is an “and”, an “or”, an “if and only if” or a “there exists”. This fact is none of those, so it has no parts to take apart.${rest}`;
  }
  if (message === NOT_AN_EXISTS) {
    return "use gives the thing for a “there exists” goal, and this goal is not asking for a thing. If you have already given one and it was the wrong one, Undo takes it back.";
  }
  if (message === UNCHANGED) {
    return "Lean accepted it, but it left the facts and the goal exactly as they were.";
  }
  // choose without `using` takes its fact from in front of the goal, with intro.
  const using = /\susing\s/.test(place?.text ?? "");
  const NAME_IT = "To say which fact to use, end the line with using and its name, as in choose g hg using h.";
  if (/^expected a term of the shape `∀ xs, ∃ a, p xs a`/.test(first)) {
    const form = "choose works on a fact of the form “for every x there is a y such that …”. It takes a name for the function that gives the y, and one for what is true of it.";
    return place && !using ? `${form} With no using, it took the first thing the goal introduces, and either that is not of this form or there are more names than it has parts. ${NAME_IT}` : `${form} The fact after using is not of this form, or Lean could not read it, or there are more names than it has parts.`;
  }
  if (/^Tactic `introN?` failed: There are no additional binders/.test(first)) {
    // With one name, choose only introduces it, whatever using says.
    if (move === "choose" && using) return "choose needs at least two names before using: one for the function, and one for what is true of it, as in choose g hg using h.";
    if (move === "choose") return `${NAME_IT} With no using, choose looks for a fact in front of the goal, and this goal is not an “if… then” or a “for all”.`;
    if (/\bfilter_upwards\s*(?:\[[^\]]*\])?\s*with\s(?:(?!\b(?:using|by)\b)[^\n;])*$/.test(place?.before ?? "")) return "There is nothing left for this name. After with, filter_upwards takes one name for the thing, and then one for each fact in the brackets.";
    return "There is nothing to assume here: intro only works when the goal is an “if… then”, a “not” or a “for all”.";
  }
  if (/^Tactic `constructor` failed/.test(first) || message === NOT_SPLITTABLE) {
    return "constructor splits a goal of the form “A and B” or “A if and only if B” into its two parts. This goal is not one of those.";
  }
  if ((m = /^Tactic `(left|right)` failed/.exec(first))) {
    return `${m[1]} chooses a side of a goal of the form “A or B”. This goal is not an “or”.`;
  }
  if ((m = /^Tactic `rcases` failed: `(\S+) : ([\s\S]+)` is not an inductive datatype/.exec(message))) {
    // Lean sometimes prints the fact unfolded past recognition, over several lines.
    const says = m[2].includes("\n") || m[2].length > 80 ? "is not a fact with parts to take apart" : `says “${m[2]}”, which has no parts to take apart`;
    return `${m[1]} ${says}. obtain works on an “and”, an “or”, an “if and only if” or a “there exists”.`;
  }
  if (/^Tactic `contradiction` failed/.test(first)) {
    return "Lean cannot see two facts here that flatly contradict each other, such as A and not A.";
  }
  if (/^numerals are data in Lean, but the expected type is a proposition/.test(first)) {
    return "A number was given where Lean expected a proof of a statement. use gives the thing for a “there exists” goal, and this goal is not asking for a thing. If you have already given one and it was the wrong one, Undo takes it back.";
  }
  if ((m = /^Unknown identifier `([^`]+)`/.exec(first))) {
    return `There is no fact or object called ${m[1]} here. Check the names on the cards.`;
  }
  if (/^No goals to be solved/i.test(first)) {
    return "The proof was already finished before this line. Delete it.";
  }
  if (/^`exact\?` could not close the goal/.test(first)) {
    return "exact? searched Lean's library and the facts on the board, and found no single step that finishes this goal as it stands. Take a step yourself first (intro, constructor, a rewrite) and search again, or the goal may not follow from what is on the board.";
  }
  const left = whatIsLeft(message);
  if (left) return left;
  if (/^unsolved goals/.test(first)) {
    return "Every line is fine so far, but there is still something left to show.";
  }
  if (/^unexpected token '#print'/.test(first) || /^unexpected token '\)'; expected/.test(first)) {
    return "This line is not finished: a bracket is still open, or something is missing at the end.";
  }
  if (/^unknown tactic/i.test(first) || /^unexpected token/.test(first)) {
    return "Lean could not read this line. Check the spelling of the move, and that there is one move per line.";
  }
  return null;
}

/**
 * What Lean proposes in a "Try this" note: one line, as `exact?` writes it,
 *
 *     Try this:
 *       [apply] exact Nat.le_trans h1 h2
 *
 * or a script of several, as `aesop?` does, further in and here set back to
 * the margin:
 *
 *     Try this:
 *
 *       [apply]   cases h with
 *         | inl h_1 => simp_all only [true_or]
 *         | inr h_2 => simp_all only [or_true]
 *
 * Null when the message is not such a note. Remarks after the script (what
 * is left, in `--` lines, or a paragraph of its own) are not part of it.
 */
export function suggestion(message: string): string | null {
  // `ring` that did not finish says "Try this: ring_nf", which is a remark
  // about the line already written and not a line to use.
  if (/The `ring` tactic failed/.test(message)) return null;
  const m = /^Try this:\s*(?:\[apply\]( *))?(\S[\s\S]*)/.exec(message);
  if (!m) return null;
  const lines = m[2].split("\n");
  const end = lines.findIndex((l, i) => i > 0 && /^\s*(?:--|$)/.test(l));
  // The script's own margin: the note's two spaces, or as far in as its first line was pushed.
  const margin = Math.max(2, (m[1] ?? "").length - 1);
  return lines
    .slice(0, end < 0 ? undefined : end)
    .map((l, i) => (i === 0 ? l : l.slice(Math.min(margin, l.search(/\S/)))).trimEnd())
    .join("\n");
}

/**
 * Does what a note proposes leave goals to prove? `apply?` that finds no
 * finished line proposes hundreds of these, some of no use at all:
 *
 *     Try this:
 *       [apply] refine Nat.lt_add_right 1 ?_
 *       -- Remaining subgoals:
 *       -- ⊢ a < b
 *
 * `rw?` writes what is left as `-- b + c = c + b`, or `-- no goals`.
 * An `apply?` that ends so has assumed the goal, as with `sorry`.
 */
export function leavesGoals(message: string): boolean {
  return /^\s*-- (?!no goals\s*$)/m.test(message);
}

/** Does a proposed script stop short of the end? `aesop?` that does not
 *  finish writes `sorry` in it for each goal it could not prove. Unlike
 *  `apply?` it assumes nothing: those goals are still there to prove. */
export function stopsShort(script: string): boolean {
  return /(?<![\p{L}\p{N}_.'])sorry(?![\p{L}\p{N}_.'])/u.test(script);
}

/** What a search in a proof found, for the page to show. */
export interface Found {
  /** The lines to write in place of the search, spaced as they are to be. */
  script: string;
  /** The line of the body the search is on. */
  line: number;
  /** `apply?` or `rw?` found only steps that leave goals to prove. */
  partial: boolean;
  /** `aesop?` did not finish: `sorry` is in the script. */
  short: boolean;
  /** The search ran on several goals (after `<;>`) and found different steps for them, so `script` is only one goal's. */
  differs: boolean;
}

/** What the searches of a proof found: the first that finishes its goals, or else the first that does not. */
export function searchFound(body: string, diagnostics: readonly BodyDiagnostic[]): Found | null {
  const notes = diagnostics.flatMap((d) => {
    const script = d.severity === "info" ? suggestion(d.message) : null;
    const place = placeOf(body, d);
    return script === null || d.line === null || !place ? [] : [{ script, line: d.line, place, partial: leavesGoals(d.message), short: stopsShort(script) }];
  });
  const found = notes.map(({ place, ...n }) => {
    // Searches write one note for each goal, but rw? may list several for one, and so does an apply? that finishes none.
    const differs = !/^rw\?/.test(place.text) && notes.some((o) => o.place.before === place.before && o.script !== n.script && !(/^apply\?/.test(place.text) && n.partial && o.partial));
    // Several steps that share a line with something else (`intro x; aesop?`) are one step only in brackets.
    const after = body.slice(place.before.length + place.text.length).split("\n")[0];
    const shared = n.script.includes("\n") && (/(?:;|<;>)\s*$/.test(place.before.replace(/--[^\n]*/g, "")) || /\S/.test(after));
    return { ...n, differs, script: shared ? `(${n.script.replaceAll("\n", "\n ")})` : n.script };
  });
  // `aesop?` that got nowhere proposes a bare `sorry`; its error says all there is to say.
  const worth = found.filter((f) => f.differs || f.script !== "sorry");
  return worth.find((f) => !f.partial && !f.short && !f.differs) ?? worth[0] ?? null;
}
