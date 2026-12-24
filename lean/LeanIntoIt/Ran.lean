import Lean.Elab.Command

/-!
# `lii-ran: aesop`: whether `aesop` ran in a proof, named there or not

Some library definitions fill an argument the learner leaves out by running a
tactic: `SimpleGraph.symm` runs `aesop_graph`, a category's laws `cat_disch`.
So a proof can have `aesop` do its work where the exercise forbids it, with no
word in the text to show it. Nor does the finished proof: `aesop` leaves the
same `simp` lemmas behind as a `simp` that is allowed. (`omega` does leave
theorems of its own: `ranUnnamed` in `web/shared/proof.ts`.)

What shows it is Lean's own record of the tactics it ran (the info trees an
editor reads). This linter runs after every command, once the whole proof is
elaborated, and for the theorem `lii_exercise` only it looks there for an
`aesop` that closed its goal, wherever in the proof and whatever ran it
(`infer_param` runs a default too), but not in the statement. It reports
`lii-ran: aesop` or `lii-ran: none` at the theorem's name. The server requires
the report.

An `aesop` that `positivity` runs (for `0 < s.card`, from `s.Nonempty`) does
not count, whether the proof names `positivity` or Lean runs that one unasked:
it is a small step of a tactic with a name of its own.

Lean keeps no record of what runs in front of `says`, or as the tactic a `simp`
is given for its side conditions (`disch := …`). The server refuses those words
where `aesop` is forbidden (`STAND_INS`).
-/

namespace LeanIntoIt.Ran
open Lean Elab Command

/-- Did this step close every goal it was given? -/
def closed (t : TacticInfo) : Bool :=
  t.goalsBefore.all fun g => t.mctxAfter.eAssignment.contains g || t.mctxAfter.dAssignment.contains g

/-- Is it a `by` that Lean made for an argument left out, not one in the text? -/
def madeByLean (stx : Syntax) : Bool :=
  stx.isOfKind ``Lean.Parser.Term.byTactic &&
    match stx.getHeadInfo with
    | .original .. => false
    | .synthetic (canonical := c) .. => !c
    | .none => true

/-- Whether `aesop` closed a goal in the proof. `inProof`: inside the `by` that is in the text. A
`by` Lean made that is inside none is in the statement: the exercise's, not the learner's. -/
partial def ranAesop (inProof : Bool) : InfoTree → Bool
  | .context _ t => ranAesop inProof t
  | .hole _ => false
  | .node (.ofTacticInfo t) ts =>
    if t.stx.isOfKind `Mathlib.Tactic.Positivity.positivity || (!inProof && madeByLean t.stx) then false
    else (inProof && (`Aesop.Frontend.Parser).isPrefixOf t.stx.getKind && closed t) || ts.any (ranAesop true)
  | .node _ ts => ts.any (ranAesop inProof)

def ran : Linter where
  name := `LeanIntoIt.Ran.ran
  run stx := do
    let some id := stx.find? (·.isOfKind ``Lean.Parser.Command.declId) | return
    unless id[0].getId == `lii_exercise do return
    let found := (← getInfoTrees).any (ranAesop false)
    logInfoAt id[0] m!"lii-ran: {if found then "aesop" else "none"}"

initialize addLinter ran

end LeanIntoIt.Ran
