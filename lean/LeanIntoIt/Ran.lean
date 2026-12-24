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

`positivity` calls `aesop`'s search directly, with no step of its own in the
record (for `0 < s.card`, from `s.Nonempty`), so that does not count, whether
the proof names `positivity` or Lean runs it unasked. An `aesop` in an attempt
the proof then gave up (`first`, `try`) does: the record keeps it.

Lean keeps no record of what runs in front of `says`, or as the tactic a `simp`
is given for its side conditions (`disch := …`). The server refuses those words
where `aesop` is forbidden (`STAND_INS`).
-/

namespace LeanIntoIt.Ran
open Lean Elab Command

/-- Did this step close every goal it was given? -/
def closed (t : TacticInfo) : Bool :=
  t.goalsBefore.all fun g => t.mctxAfter.eAssignment.contains g || t.mctxAfter.dAssignment.contains g

/-- Whether `aesop` closed a goal in the proof, which starts at `start`: `inProof`, inside a tactic
of it already. A tactic in the statement is the exercise's, not the learner's. -/
partial def ranAesop (start : String.Pos.Raw) (inProof : Bool) : InfoTree → Bool
  | .context _ t => ranAesop start inProof t
  | .hole _ => false
  | .node (.ofTacticInfo t) ts =>
    let inProof := inProof || t.stx.getPos?.any (start ≤ ·)
    (inProof && (`Aesop.Frontend.Parser).isPrefixOf t.stx.getKind && closed t) || ts.any (ranAesop start inProof)
  | .node _ ts => ts.any (ranAesop start inProof)

def ran : Linter where
  name := `LeanIntoIt.Ran.ran
  run stx := do
    let some id := stx.find? (·.isOfKind ``Lean.Parser.Command.declId) | return
    unless id[0].getId == `lii_exercise do return
    let some start := (stx.find? (·.isOfKind ``Lean.Parser.Command.declValSimple)).bind (·.getPos?) | return
    let found := (← getInfoTrees).any (ranAesop start false)
    logInfoAt id[0] m!"lii-ran: {if found then "aesop" else "none"}"

initialize addLinter ran

end LeanIntoIt.Ran
