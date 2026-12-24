import Lean.Elab.Command

/-!
# `lii-ran: aesop`: a tactic Lean ran that the learner did not ask for

Some library definitions fill an argument the learner leaves out by running a
tactic: `SimpleGraph.symm` runs `aesop_graph`, a category's laws `cat_disch`.
So a proof can have `aesop` do its work where the exercise forbids it, with no
word in the text to show it. Nor does the finished proof: `aesop` leaves the
same `simp` lemmas behind as a `simp` that is allowed. (`omega` does leave
theorems of its own: `ranUnnamed` in `web/shared/proof.ts`.)

What shows it is Lean's own record of the tactics it ran (the info trees an
editor reads). This linter runs after every command, once the whole proof is
elaborated, and for the theorem `lii_exercise` only it looks there for an
`aesop` that closed its goal inside a `by` nobody wrote: one Lean made, inside
the proof and not in the statement. It reports `lii-ran: aesop` or
`lii-ran: none` at the theorem's name. The server requires the report.

An `aesop` that a tactic the learner did write runs (`positivity`, for
`0 < s.card`) is not one: that tactic is allowed or forbidden by its own name.
-/

namespace LeanIntoIt.Ran
open Lean Elab Command

/-- Did this step close every goal it was given? -/
def closed (t : TacticInfo) : Bool :=
  t.goalsBefore.all fun g => t.mctxAfter.eAssignment.contains g || t.mctxAfter.dAssignment.contains g

/-- Is it a `by` that Lean made, not one in the text? -/
def madeByLean (stx : Syntax) : Bool :=
  stx.isOfKind ``Lean.Parser.Term.byTactic &&
    match stx.getHeadInfo with
    | .original .. => false
    | .synthetic (canonical := c) .. => !c
    | .none => true

/-- Whether `aesop` closed a goal inside such a `by` in the proof. `inProof`: inside a tactic already;
`unasked`: inside a `by` Lean made. -/
partial def ranAesop (inProof unasked : Bool) : InfoTree → Bool
  | .context _ t => ranAesop inProof unasked t
  | .hole _ => false
  | .node (.ofTacticInfo t) ts =>
    let unasked := unasked || (inProof && madeByLean t.stx)
    (unasked && (`Aesop.Frontend.Parser).isPrefixOf t.stx.getKind && closed t) || ts.any (ranAesop true unasked)
  | .node _ ts => ts.any (ranAesop inProof unasked)

def ran : Linter where
  name := `LeanIntoIt.Ran.ran
  run stx := do
    let some id := stx.find? (·.isOfKind ``Lean.Parser.Command.declId) | return
    unless id[0].getId == `lii_exercise do return
    let found := (← getInfoTrees).any (ranAesop false false)
    logInfoAt id[0] m!"lii-ran: {if found then "aesop" else "none"}"

initialize addLinter ran

end LeanIntoIt.Ran
