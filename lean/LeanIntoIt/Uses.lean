import Lean.Elab.Command
import Lean.Linter.Deprecated

/-!
# `#lii_uses thm`: the library theorems a proof refers to

A forbid list read from the learner's text misses a lemma reached another
way: through `have h := …` and a rewrite, under a deprecated alias, or by a
name nobody thought to list. This reports what the elaborated proof term
actually refers to, so the server can judge by that (`web/shared/proof.ts`,
`usesOf` and `judge`).

It walks the value of `thm` and of every constant the proof itself added on
the way (`thm.proof_1`, `thm.match_1`, a `simp` aux lemma): those are the
constants of this file that have no source range, or a range that does not
end before `thm` starts. The lesson's own `given` (its definitions, and any
theorem proved there) ends before `thm` and is neither followed nor
reported. Every other constant the walk meets that is a theorem is reported
by its full name; a deprecated alias is reported with the name it stands
for after it, so both are judged.

A case split on a type class (`PartialOrder.casesOn`, `.rec`, `.recOn` …)
is reported too, though it is no theorem: splitting the library's instance
hands the proof a law stored in it (antisymmetry, in effect `le_antisymm`)
without naming one. Splitting `And`, `Or` or `Exists`, as `rcases` does, is
not reported: they are not classes and hold no library result. Nor are
`Nonempty`, `Decidable` and `Inhabited`, which are classes but hold no law,
so an `obtain ⟨x⟩` from a `Nonempty` is not refused.

Only direct references count: what a library theorem rests on inside is
its own business. One way round remains: a class projection that lands
in any `Sort` is a definition, not a theorem, so `Trans.trans` (written,
or under `calc`) carries the instance's transitivity (`le_trans`)
unreported, as a coercion (`Coe.coe`, `DFunLike.coe`) can carry a lemma;
an exercise that must not have it forbids `calc` and `Trans` by name.

It reports `lii-uses: a, b, c` (or `lii-uses: none`) as information. The server requires that report, on the line it asked for it,
whenever it judges by it.
-/

namespace LeanIntoIt.Uses
open Lean Elab Command

/-- Does the local constant `n` belong to the proof of `thm` (and so get followed)? -/
def ownedBy (env : Environment) (thmStart : Position) (n : Name) : Bool :=
  match declRangeExt.find? env n with
  | none => true
  | some r => !(r.range.endPos.line < thmStart.line ||
                 (r.range.endPos.line == thmStart.line && r.range.endPos.column <= thmStart.column))

/-- Is `c` a recursor, or `casesOn`/`recOn`/`brecOn`, of a type class? -/
def splitsClass (env : Environment) (c : Name) : Bool :=
  let isRec := match env.find? c with
    | some (.recInfo _) => true
    | _ => isAuxRecursor env c
  isRec && isClass env c.getPrefix && ![``Nonempty, ``Decidable, ``Inhabited].contains c.getPrefix

elab "#lii_uses " id:ident : command => do
  let env ← getEnv
  let thm := id.getId
  let some thmRange := declRangeExt.find? env thm
    | logError m!"lii-uses: no theorem {thm} to report on"; return
  let isLocal (n : Name) : Bool := env.constants.map₂.contains n
  let mut seen : NameSet := {}
  let mut todo : Array Name := #[thm]
  let mut found : Array Name := #[]
  while h : todo.size > 0 do
    let n := todo[todo.size - 1]
    todo := todo.pop
    let some ci := env.find? n | continue
    let some v := ci.value? (allowOpaque := true) | continue
    for c in v.getUsedConstants do
      if seen.contains c then continue
      seen := seen.insert c
      if isLocal c then
        if ownedBy env thmRange.range.pos c then todo := todo.push c
      else if splitsClass env c then
        found := found.push c
      else if let some (.thmInfo _) := env.find? c then
        found := found.push c
        if let some entry := Linter.deprecatedAttr.getParam? env c then
          if let some new := entry.newName? then found := found.push new
  let names := (found.map toString).qsort (· < ·)
  logInfo m!"lii-uses: {if names.isEmpty then "none" else ", ".intercalate names.toList}"

end LeanIntoIt.Uses
