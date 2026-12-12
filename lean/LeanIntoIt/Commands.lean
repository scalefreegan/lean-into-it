import Lean.Parser.Module
import Lean.Elab.Command

/-!
# `#lii_commands "…"`: the commands Lean would read in a text, without running any

After a parse error, Lean's front end starts a new command at the next place
one parses, however deep inside a proof's brackets that is, and elaborates
it, even though the proof has failed: an `elab … : command => …` written
in a learner's body runs as this user, and no list of words can say every
place that happens (`1elab`, `xelab` …). So before a body is checked the
server asks this command about the file from the theorem on, as a string,
placed after the exercise's own definitions so their namespaces and
notation are in force, as they are for the theorem. It reads the
text with Lean's own loop (`Lean.Parser.parseCommand`, recovery included,
in the current environment) and elaborates none of it. It reports
`lii-commands: ` and, for each command, `line:column:kind:ok` (or `:error`
when that command did not parse cleanly), one per line. The server
(`web/server/check.ts`) refuses a body in which a command starts, and only
then hands the file itself to Lean.
-/

namespace LeanIntoIt.Commands
open Lean Elab Command Parser

elab "#lii_commands " s:str : command => do
  let text := s.getString
  let inputCtx := mkInputContext text "<lii_commands>"
  let pmctx : ParserModuleContext :=
    { env := ← getEnv, options := ← getOptions, currNamespace := ← getCurrNamespace, openDecls := ← getOpenDecls }
  let mut st : ModuleParserState := {}
  let mut out : Array String := #[]
  let mut done := false
  -- Each round consumes at least one character, so the text's length bounds the loop.
  for _ in [0:text.length + 1] do
    let (stx, st', msgs) := parseCommand inputCtx pmctx st {}
    st := st'
    if stx.isOfKind ``Parser.Command.eoi then
      done := true
      break
    let p := inputCtx.fileMap.toPosition (stx.getPos?.getD st.pos)
    out := out.push s!"{p.line}:{p.column}:{stx.getKind}:{if msgs.hasErrors then "error" else "ok"}"
  -- A report that stopped short could leave a command out: none at all, then.
  unless done do throwError "lii-commands: the text did not end"
  logInfo m!"lii-commands:\n{"\n".intercalate out.toList}"

end LeanIntoIt.Commands
