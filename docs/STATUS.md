# Status: what is done and what remains

The requirements are in [`PRD.md`](PRD.md). This file is the record of which
of them exist. Work is tracked with beads (prefix `lii`); every row under
Remaining is one bead.

To keep it current: `bd ready` lists what can be started now, `bd show <id>`
gives a bead's full brief, and the PR that closes a bead moves its row from
Remaining to Done in this file. `.beads/issues.jsonl` is the exported copy of
the beads that git tracks.

Last updated 2026-12-17.

## Done

Landed in the first PR, the foundation slice:

- Repo scaffold in the Fret Not layout: React 19, Vite 8, TypeScript strict,
  Tailwind 4, oxlint, `node --test`, port 38800, AGPL-3.0-only.
- Lean project in `lean/` (Lean 4 v4.36.0, Mathlib v4.36.0) and
  `npm run lean:setup` to fetch the toolchain and the Mathlib build cache.
- A warm Lean checker: the server keeps one `lake serve` process running and
  checks proofs through it behind `/api/check`.
- Content loader for `content/curriculum.yaml` and `content/lessons/<track>/*.md`.
- Level 0 written in full (`lii-dvy.1`): "Evidence is not proof", "Facts and
  a goal", "What Lean checks"; thirteen exercises, all by clicking.
- Level 1 written (`lii-dvy.2`): "If… then", "And", "Or", "Not, and
  contradiction", "If and only if", "For all", "There exists" on the logic
  track and "Reading a goal, and proofs as things" on the Lean track; 45
  exercises. Then "Truth tables and proofs" (`lii-dvy.8`), three more: tables
  beside proofs, a True-or-false claim to prove, one to refute with a
  counterexample, and a Fill-the-gap.
- Level 2 written (`lii-dvy.3`): "Counting from zero", "Equal things can be
  swapped", "Addition, defined", "Induction", "Adding up", "Even, odd,
  divides", "Leaning on more than one" on the math track and "Theorems have
  names" on the Lean track; 41 exercises, on Mathlib's own natural numbers.
  "Leaning on more than one" is typed only: the board has no strong
  induction. The dominoes widget is under Dominoes in "Induction" (`lii-dvy.9`).
- First verified programs written (`lii-dvy.4`), in Level 2 on the programs
  track: "A first function", "Saying what it should do", "Induction on a
  list", "A test is not a proof", "The whole of rev"; 23 exercises about
  `len`, `app`, `total`, `rev` and a buggy `badRev`. A lesson or an exercise
  can carry Lean definitions of its own (`given`), placed before the
  theorem; an exercise's `given` also carries the lemmas proved before it.
  "The whole of rev" (`lii-dvy.10`) proves `app` associative, the two
  statements that specify reverse (one element, the reverse of a join),
  reversing twice as a consequence, and that any function meeting the two
  is `rev`. The program stepper came later (below); Level 7's lessons
  use it.
- Level 3 written (`lii-dvy.5`): "The real numbers", "Identities",
  "Solving equations", "Inequalities", "Chains", "Absolute value and
  distance", "Functions, increasing and bounded", and on the Lean track
  "Which numbers?"; 45 exercises. Board moves `ring`, `linarith`,
  `nlinarith`, `positivity`, `field_simp` and `gcongr`; `have`, `calc`
  with inequalities and `rw … at` are typed. A `ring` that does not finish
  is reported as a refused move (Lean only remarks on it). The graphs and number lines came later (see below). Levels 4 and 5 were written later (below); Levels 6 to 8 were written after them.
- The registry (`lii-53v.1`): `web/shared/registry.ts` is the one list of
  widgets and exercise kinds, with the parameters each takes. The loader
  checks every exercise and every ` ```widget ` block in a lesson against
  it and refuses the lesson, naming the file, the block and the reason.
  `#/gallery` draws every widget from its example parameters and lists
  what each widget and exercise kind takes. Two widgets so far, both
  built from what the proof board already had: `proof-state` (a state as
  cards, used in "Reading a goal, and proofs as things") and `move-list`.
  "Prove it" is the registered kind `prove`, with the board and the editor
  as its two modes.
- Fill the gap (`lii-6xv.1`): the exercise kind `fill`, a proof with one
  step marked `<gap>`. The learner types the step or, where the exercise
  gives `options`, chooses it; Lean checks the proof with it in place, and
  no answer is stored to compare with. Beside the proof is what the
  missing step has to show. Two are in the lessons: a choice in "Chains",
  a typed one in "Absolute value and distance".
- True or false (`lii-6xv.3`): the exercise kind `truefalse`. The learner
  says whether a claim holds, then proves it or gives a counterexample (a
  value per variable); Lean checks a counterexample by proving the claim's
  negation, which the server writes from the statement. Picking the side
  the reference answer does not back is answered at once with the
  exercise's `why`. No lesson uses it yet. The flawed-step form is
  `lii-6xv.4`.
- Predict and read (`lii-6xv.2`): three kinds for reading Lean. `predict`
  shows a state and a move and offers states to choose from; Lean runs the
  move and decides. `read` (choose the sentence a Lean statement says) and
  `match` (pair sentences with Lean) are marked against the author's answer,
  the one exception to "Lean decides" (decided 2026-11-19); Lean checks
  that their Lean is readable. No lesson uses them yet.
- Ladder fading (`lii-8wq.1`): how a proof is entered fades from clicking
  to typing on four rungs (`web/shared/ladder.ts`): the board with the
  exercise's own moves, the board with every move learned so far, the
  editor with those moves behind "Show moves" (a click writes its line at
  the caret), the editor alone. Each level has a default (`ladder` in
  curriculum.yaml: Levels 0-1 rung 1, Level 2 rung 2, Level 3 rung 3,
  Levels 4-8 rung 4); an exercise may set its own. A board exercise takes
  its level's rung, so Level 3's are now typed with their moves to hand; a
  typed one takes at least 3, so Level 1's typed exercises are at 3, not
  1-2. The learner can step down a rung for one exercise and back up; each
  attempt records its rung (`attempts.input_rung`, migration 0006), and
  mastery charges a refused board check to its last move only when it was
  made on the board.
- Structured goals (`lii-1ou.3`): the goals a check returns come from
  Lean's RPC (`Lean.Widget.getInteractiveGoals`, one session per document,
  its references released after each reply) and not from splitting the
  printed text: each hypothesis is one card with its own names, type and
  value, however Lean prints it, with flags for an instance and a name Lean
  made up (`n✝`), and the type and target as tagged text with each
  subexpression's position. Lean's diff marks come too: what the last step
  added (`inserted`, which now lights the board's new cards), what it
  changed in a type or target, and what it took away (`gone` on the goals
  it made, read from the goals just before it). The printed goals stay as
  the fallback (`web/shared/interactive.ts`).
- Live proof map (`lii-8wq.2`): under the proof board and the typed editor,
  a diagram of the proof so far (`web/shared/proofmap.ts`, drawn by
  `web/src/widgets/ProofMap.tsx`). Facts down the left; the goals, and a
  move node for each line of Lean, in lanes to the right: an arrow from the
  goal the line works on and from each fact it names, and arrows to the
  goals and facts it makes. A move that splits a goal (`constructor`,
  `apply` with two premises) starts a lane per new goal; open goals are
  amber, finished ones green. Built from Lean's structured goals at the
  start and end of every line (`/api/check` with `map`; a line Lean refuses
  is left out), so it follows edits and deletions; Lean's goal ids say
  which goals a line made. Steps over several lines are drawn whole: the
  cases inside `induction n with` and the rest of the proof after
  `have h : P := by` are made by the line that opened the block, and
  `all_goals` works on every goal it closes. Rows go down in proof order and
  lanes are only added, so a line added at the end moves nothing already
  drawn. Clicking a node picks
  its line (on the board the line is marked, in the editor it is
  selected); a line picked on the board, or the editor's caret line, rings
  its nodes. A part proved on its own line (`have h : P := by linarith`)
  keeps the rest of the proof, which Lean shows under a new goal, and a fact
  whose type a line changed (`obtain ⟨k, rfl⟩ := hp`) is drawn as made by it.
- Proof-craft lessons (`lii-dvy.7`): six short lessons on how
  mathematicians work, each round one worked problem, marked "Proof craft"
  on the Path and their page (the lesson field `craft: true`): work
  backwards and what to do when stuck (`logic-1-work-backwards`), look for
  a counterexample first (`logic-1-counterexample-first`), small cases then
  a guess then a proof (`math-2-small-cases`), strengthen the induction
  hypothesis (`programs-2-strengthen`), split into cases (`math-3-cases`),
  and what "clearly" and "similarly" hide, with a lemma stated once and
  used three times, set beside its Lean (`math-3-clearly`). The bead's
  third point, the mathematician's wording beside the Lean in every other
  lesson, was met before it: every exercise has its `says`. The
  `informal-formal` widget now says, of a line that ends inside a nested
  `by`, that it finishes its own part, not that no goals are left.
- Limit explorers (`lii-53v.2`): four widgets on the arithmetic of
  `web/shared/limits.ts`. `epsilon-delta` (sliders for ε and δ; the box
  turns green when every x in the strip but a has f(x) in the band, decided
  by sampling; "Largest δ" finds it, or says none works),
  `secant-tangent` (h to 0 from either side, the slope beside the
  tangent's), `riemann-sum` (n rectangles, left, right or midpoint, beside
  the area) and `sequence-limit` (an ε band and the first N from which
  every term drawn stays inside). Each says it is a picture, not a proof.
  In the Lab under Limits; Level 5's lessons use `sequence-limit`, and Level 6's use `secant-tangent` and `riemann-sum`.
- The content-check tests' Lean has the app's 20 s limit (`lii-z19`): with
  6 s an ordinary check timed out when the full suite loaded the machine.
- Informal beside formal (`lii-53v.3`): the widget `informal-formal` sets a
  proof in sentences beside the Lean of one of the lesson's exercises (its
  reference solution, so Lean has accepted it). Each sentence names the
  lines that say it (`"2-3: …"`, many-to-many); selecting either side
  lights the other, and selecting a line asks Lean for the state after it
  (a check without `record`, so not an attempt). A line no sentence covers
  is marked unsaid. The loader refuses an exercise that is not the
  lesson's or not a proof, and a line past the solution. In its own lesson
  it waits until the exercise is solved. First used
  under "Putting them together" in "If… then".
- Truth tables and induction dominoes (`lii-53v.5`, `lii-dvy.9`): two more
  widgets. `truth-table` draws every row of a formula in and, or, not,
  implies and iff (its own parser, `web/shared/truthtable.ts`, never
  `eval`), with a column for each part, and can ask the learner to fill in
  the last column. `induction-dominoes` pushes a row of dominoes; taking
  away the base case or the step stops the chain, and `gap` breaks the
  step at one n. In the lessons: the table of p → q in "If… then", the
  dominoes under Dominoes in "Induction", and both in a Lab explorer.
- A file with no imports no longer pays for Lean's core library under the
  proof's time limit (`lii-a7b`): when a document is new or its imports
  change, even to none, the load is a step of its own under the long
  limit. This was what made "loading a library never counts against a
  proof's time" fail now and then (a fresh worker on the core library takes
  about 2 s here).
- Spot the flaw (`lii-6xv.4`): the kind `flaw`, an argument in words with
  one wrong step to find, marked against the author's answer; the
  explanation shows once the step is found. No lesson uses it yet.
- Pictures for Level 3 (`lii-dvy.11`): three more widgets. `plot` graphs
  functions of x from a small expression parser of its own
  (`web/shared/expr.ts`, never `eval`), with a point to move along the
  curves and a view that drags and zooms. `number-line` marks points,
  intervals and a distance, and can carry a movable x with a sentence
  saying where it is. `square-of-sum` is the square of side a + b in four
  pieces. They are in "The real numbers", "Identities", "Inequalities",
  "Absolute value and distance" and "Functions, increasing and bounded".
  This is the plotter and number-line part of `lii-53v.2` and `lii-53v.5`;
  the limit explorers, truth table and dominoes are done (below).
- Board moves: `rfl`, `norm_num`, `intro`, `exact`, `apply`, `constructor`,
  `obtain` (writes the pattern and names for the fact's shape), `left`,
  `right`, `exfalso`, `contradiction`, `by_contra`, `use` (the witness is
  typed), `decide`, `rw` and `rw ←` (click an equation), `simp`, `omega`,
  `induction` (click the number or the list; writes `induction' n with n ih`
  or `induction' xs with x xs ih`). `obtain`
  and `use` also work on `Even`, `Odd` and `∣`. A move that Lean accepts but that changes nothing is refused as
  such, and `constructor` is only sent to Lean for an and or an iff, `use` only for a
  there-exists.
- Path page (home): levels, lessons and what has been completed.
- Lesson page.
- Proof board: hypothesis and goal cards, clickable moves, "Lean written so far".
- Typed editor with a live goal panel.
- Playground: a free editor and goal panel, nothing scored.
- "Prove it" exercises graded by Lean; an error or a `sorry` fails. An
  exercise can switch off tactics that would skip the lesson (`forbid`).
- A passing proof must rest only on the three standard axioms (Lean's own
  report, read after every check), and a proof body that runs a program,
  changes Lean's settings or tries to write commands of its own is refused
  with the reason (`lii-1ou.1`).
- A move Lean refuses is explained in plain words, with Lean's own message
  one click away (covers the refusals the written lessons can produce; any
  other message is shown as Lean wrote it).
- Symbol shortcuts in the editor (`\to` then a space gives `→`).
- Attempts and exercise and lesson completion stored in Postgres
  (`lean_into_it`, one implicit learner, no login) and shown on the Path.
- The API refuses any request that is not same-origin from this machine.
- Lean that cannot wedge the app (`lii-1ou.2`). A check gets 20 seconds;
  one that runs past it is given up on with a sentence saying so, and only
  its document is closed, so the rest of Lean stays warm (copies of the same
  check waiting behind it are refused with it). Loading a library is a step
  of its own with two minutes, whenever a document is new or its import
  lines change, wherever in the file they sit. A file that crashes its Lean
  worker is reported and not run again. If Lean itself dies it is started
  again, reloads what it had open, and the check it held is retried; if it
  dies twice in a row it stays stopped, the app says so and offers a
  Restart button. `GET /api/lean` reports starting, ready, restarting or
  down and the toolchain; `POST /api/lean/restart` restarts it. The app
  shows "Lean is starting" while Mathlib loads.
- A superseded check is skipped, and a worker has a memory limit
  (`lii-1ou.6`). A check whose browser request was given up on before its
  turn came (the editor asks again as the learner types on) is not sent to
  Lean at all (`wantedWhile` in `web/server/lean/lsp.ts`, tied to the reply
  by `/api/check`, `/api/playground` and `/api/gallery`), so a pile of
  stale checks no longer holds up the one wanted on the shared document;
  nothing is recorded for it. A press of Check is never skipped: it is an
  attempt even if the page went away before its verdict. One already
  running is left to finish or run out of time, since Lean cannot always
  stop a step mid-way. Every Lean
  worker runs with Lean's `-M 8192` (8 GB as Lean counts it; Mathlib alone
  takes over 4 GB, so there even 2 + 2 = 4 dies, and 6 GB checks proofs);
  a check that wants more dies at once, the learner is told it ran out of
  memory (Lean's stderr says so, naming no file, so only a memory death in
  the 2 s before the crash counts; the crash reply does not say), and its
  document is reopened. Not measured: whether the shared exercise
  document's worker grows over a long session towards the limit; if it
  did, a check would be refused and the document reopened, which heals it.
- A calc chain that is not strict enough is told so (`lii-oip`). A chain
  that proves a ≤ c where the goal is a < c is not refused by Lean: it adds
  a last link from c to itself and leaves "case calc.step ⊢ c < c", which
  nothing can prove. `chainNotStrict` in `web/shared/explain.ts` names it
  ("This chain gets to c, but none of its links is strict, so it proves
  less than the goal’s “<”…"; inside a bullet too), and the typed editor's "Not finished" notice says it, as it says
  what only False left means (`whatIsLeft`). A chain that stops short
  ("⊢ b < c", a link still to write) gets nothing particular. Held to
  Lean's real message in `web/server/lean.test.ts`.
- obtain on any fact (`lii-8wq.6`). The board's obtain writes a pattern
  for “there is exactly one” (`obtain ⟨x, hx, huniq⟩`), for membership in
  a Set's ∩ and ∪ (an “and” and an “or” about the two sets), and for
  False (`obtain ⟨⟩`, which ends the goal), besides and, or, iff, exists,
  Even, Odd and ∣. ∩ and ∪ only where every set in them is known to be a
  Set (a Finset's or a List's are not an “and” or an “or” by definition),
  and only when the membership is the fact itself, not inside an
  implication or a “for all”. The replay of every board solution now also
  asks whether the board would refuse its obtain lines. On any other fact the board does not send it
  (`obtainMisfit` in `web/shared/moves.ts`) and says why; on an equation it
  points to rw. Before, it wrote ⟨h1, h2⟩: Lean refused that in words
  about its internals, or quietly substituted an equation away, or split
  a ≤ between natural numbers into Lean's own cases. Each new pattern is
  played against the real Lean in `web/server/lean.test.ts`.
- `docs/DATA.md` (`lii-2zf.3`): what is stored where (the database table
  by table, `data/`, `.env.local`, the settings the server reads), the one
  learner, setup and migrations, the worktree rule, and backup and restore
  with `pg_dump` and `pg_restore`. Its setup, migrate, backup, restore and
  rename-swap steps were tried on scratch databases: the restored copy
  had its rows, all 8 migrations recorded, and the Tutor role's schema access and five grants (and still no access to the chat).
- Field notes, the Tutor's research maps (`lii-2zo.4`): `#/notes`. Ask
  about a result in the news and a research turn maps it. That turn is
  the headless Claude with WebSearch and WebFetch in place of the file
  tools (fetched pages can say anything, so it can read no file to send
  out), in an empty folder, barred from fetching this machine, taking the
  Tutor's one-turn slot. It runs on the server, so leaving the page does
  not stop it; Stop does. The server holds its JSON to the rules
  (`web/shared/research.ts`): every claim cites a source with an http(s)
  link or is moved to "could not confirm"; "claimed" and "formally
  verified" are separate, and a verified item names a real system; with
  nothing verified the note is a fixed sentence, never the Tutor's;
  concepts link to the lesson that teaches them or say "outlined, not yet
  written"; a map with no sources is refused. Each source link is opened
  once (never one on this machine or a private network, redirects checked
  hop by hop), and an item whose every source did not open moves to
  "could not confirm". Each connection is pinned to the address checked,
  so a name that turns into a local one is caught too; a host on this
  machine or a private network is never opened and backs nothing; the link
  stage has a minute in all. Maps are saved in `research_maps` (migration
  0008) with the date, listed, reopened and deleted. Offline, nothing
  starts and the page says the feature needs the internet. Tried in the
  real app with a stand-in `claude` (no real research turn was run):
  made, saved, listed, reopened, deleted; a run went on while another
  page was open, and Stop ended one with nothing saved; a dead link was
  marked and a local one not opened. The link check was also run against
  the real network (a public page, `localhost`, 127.0.0.1, ::1, a public
  name pointing at 127.0.0.1, a name that does not exist).
- Database backups (`lii-zjf.5`): `npm run db:backup` writes a
  `pg_dump -Fc` of the database into `backups/` (gitignored, 0600 files),
  named by UTC time, keeping the newest 14; a failed dump leaves no file
  that looks good. `npm run db:backup:plist -- <path>` writes a daily
  launchd job for you to load. Ported from Lingo Dojo; restore steps in
  `docs/DATA.md`. Tried on a scratch database: two backups written, a
  restore into a new database had its row and all 9 migrations, 19
  backups pruned to 14 with a foreign file left alone, the plist passed
  `plutil -lint`.
- Only the app reaches its API (`lii-2zo.7`): `wrap()` now also asks
  that a request come from the app's own page (`fromApp`,
  `web/server/origin.ts`). Where the browser says where a request came
  from (Sec-Fetch-Site) it must say same-origin, whatever the request
  carries; where nothing says, it must carry `X-Lean-Into-It: 1`, which
  the app's `api()` and the Tutor's Lean helper send. So a client that
  cannot choose its headers (a web fetch the Tutor makes from a page that
  told it to, an `<img>` or a link on another site) no longer reads the
  history or progress. The marker is not a secret: a program here that
  sends it on purpose still gets in. A typed `/api` address is refused
  too (the browser says `none`); nothing in the app opens one. Tried
  in the real app: the pages, a Playground check and the settings load;
  curl with no marker is refused, with it answered, and with it from a
  page the browser calls another site refused.
- The memory limit holds when the Mac is short of memory (`lii-au3`): Lean's
  `-M` compares resident size, which macOS shrinks by compressing pages (a
  check was seen at a footprint of 9.9 GB, 6.7 GB resident at most, and not
  stopped). `web/server/lean/memory.ts` also looks at the footprint of the
  worker running a check, from its first second on, and closes its document
  past the limit. macOS only; it samples, so a burst shorter than about a
  second can pass it, and a look that takes over ten seconds is missed (the
  20-second limit still ends the check).
- Two widgets for Level 4: `set-diagram` (`lii-53v.6`), the regions of two
  or three sets that a formula names, compared with a second formula or
  shaded by the learner; and `function-arrows` (`lii-53v.7`), a function
  between small sets whose arrows the learner re-aims, or the image or
  preimage of a set. Both in the Gallery and in the Lab's "Sets and arrows".
  Tried in the real app, light and dark.
- A level's plan in `curriculum.yaml` orders its lessons across tracks
  (`lii-dvy.12.13`), so "Sets are predicates" (track `lean`) comes second,
  before "Union, intersection, complement", and Cantor's argument comes last. A lesson the plan does not list is placed by its track's
  `order`s, and the loader refuses a plan whose lessons' `order`s do not
  rise with it. Levels 0–3 have no plan and keep their order.
- Level 4's first lesson, "What a set is" (`lii-dvy.12.1`), six exercises, and
  its second, "Sets are predicates" (`lii-dvy.12.2`), eight: membership by
  definition, `show`, `change` and `rintro`. Its third, "Union, intersection,
  complement" (`lii-dvy.12.3`), nine: ∩, ∪ and ᶜ as and, or and not, proved
  with Level 1's moves, and a set-diagram the learner shades. Listen mode
  says Aᶜ as "A complement" and A \ B as "A minus B". Its fourth, "Proving
  two sets equal" (`lii-dvy.12.4`), nine: `ext` turns A = B into
  x ∈ A ↔ x ∈ B, each direction an inclusion chased with a member; De
  Morgan's law for a union and intersection over union as equations, and
  the proof beside its textbook words. Its fifth, "Images and
  preimages" (`lii-dvy.12.5`), ten: f(A) as a "there exists" (proved with
  `⟨x, hx, rfl⟩`, used with `rintro y ⟨x, hx, rfl⟩`), f⁻¹(B) as f x ∈ B; the
  preimage keeps ∩ and ᶜ by definition, the image keeps ∪ and ⊆ but not ∩
  (a counterexample with m / 2), in function-arrows diagrams. Every proof
  exercise has `theorems: [Set.ext]`. Its sixth, "Injective, surjective,
  bijective" (`lii-dvy.12.6`), eleven, on particular functions: halving is
  not injective (a counterexample), n + 1 and 2n are (`intro a b h`, then
  `have` to say h plainly, since `omega` does not look inside a `fun`), n + 1
  is onto ℤ but not ℕ, 2n misses 1, n + 3 is a bijection of ℤ
  (`constructor`); function-arrows diagrams and a plot. Its proofs use
  `omega`. Their `theorems` lists are patterns (`"Nat.*"`, `"Int.*"`, and
  the workings of `omega` and `ring`): the arithmetic is allowed, any result
  carried in a structure (`OrderIso`, `Function.Embedding`, `StrictMono`)
  refused; a forbid pattern, `"*jective*"`, backs it up. A `theorems` or
  `forbid` entry with a `*` is a pattern over the theorems Lean reports the
  proof uses, and a definition's own equation (what `unfold` uses) is never
  refused.
  Its seventh, "Composition and inverses" (`lii-dvy.12.7`), five: what
  g ∘ f does (a reading), injections and surjections compose (proved for any
  types, the informal-formal widget beside the injective one, and
  `Function.Injective.comp` refused by `"*jective*"`), `funext` turns f = g
  into f x = g x, and n − 3 is a two-sided inverse of n + 3 on ℤ (`funext`,
  then `show`, then `omega`); function-arrows diagrams of a bijection
  reversed and of a function that cannot be.
  Its eighth, "Equivalence relations" (`lii-dvy.12.8`), eight, on "leaves the
  same remainder on division by 3" (`SameRem`, the lesson's `given`): the
  three properties matched with their Lean (and a fourth sentence, "any two
  are related", that none of them says), each proved (`unfold … at *`, then
  `rfl` or `omega`), ≤ not symmetric (a counterexample), all three as Mathlib's
  `Equivalence` with `refine ⟨?_, ?_, ?_⟩`, related numbers have the same
  class (`ext`, `show`), and the "symmetric and transitive gives reflexive"
  argument as a spot-the-flaw; a set-diagram of two classes that share
  nothing. `"*ModEq*"` refuses Mathlib's `Nat.ModEq` lemmas, the same
  relation under another name.
  Its ninth and last, "Cantor's diagonal argument" (`lii-dvy.12.9`, on the
  logic track), six: reading `¬ Function.Surjective f` for f : α → Set α,
  that no P is equivalent to ¬P (the contradiction the proof ends in), that
  x ↦ {x} is injective (`change … at h`, then `rw`), that f a is never the
  diagonal set {x | x ∉ f x} (`Set.ext_iff`), Cantor's theorem itself with
  the informal-formal widget beside it, and a spot-the-flaw that tries the
  argument with only an injection. `"*cantor*"` refuses
  `Function.cantor_surjective`, and every proof has `theorems: [Set.ext_iff]`:
  an empty `theorems` list set no limit at all, and is now refused (`lii-dvy.12.15`).
  While it was being written the level was an outline, so nothing could open
  it (`lii-dvy.12.11`). It opened with
  its moves (`lii-dvy.12.10`): `show`, `change`, `rintro`, `ext`, `funext`
  and `refine`, each with a sentence and a Lab example Lean accepts. `show`
  and `change` joined the list because "Sets are predicates" teaches them
  and later lessons lean on them; the planned `simp only` was dropped, as no
  lesson needed it. Level 4 is now a written level like Levels 0–3: it opens
  when 70% of Level 3's concepts are mastered (or with "Open anyway"), its
  proofs count towards mastery and review, and its moves are on the Moves
  page.
- Plain words for Level 4's refusals (`lii-dvy.12.12`): a `show` or
  `change` that restates as something not the same by definition is told
  so, with what it may write (a membership's unfolded form, x > 2 for
  x ∈ {n | n > 2}); Lean says "target" for `change … at h` too, so that
  sentence names the goal or the fact; the membership example is given only
  when what is restated is a set-builder membership, a wrapped expression
  is quoted on one line, and Lean's wording with several goals is read too.
  Both omega sentences end by saying a set membership has to be written as
  its property first (omega passes over one wherever it is, and Lean's
  message never names it), after what Levels 2-3 need. Held to Lean's real
  messages on Level 4 exercises in
  `web/server/lean.test.ts`.
- Omega's membership advice only where there is a membership
  (`lii-dvy.12.16`): the board, a typed proof, a fill-in and a true-or-false
  hand `explain` the exercise's statement and the goals they have (the
  board's before the move, a fill-in's at the gap, a typed proof's at the
  caret, which after a refused last line are none; `around`,
  `web/shared/explain.ts`), and both omega sentences end on the set advice
  only when that text has a set given by its property ({n | …}, with or
  without ∈, or setOf), so a statement A ⊆ B about such sets is enough;
  given nothing, they still end on it. Level 2's Even and Level 4's
  functions no longer hear about sets, held to Lean's real messages in
  `web/server/lean.test.ts`.
- Program stepper (`lii-53v.4`), widget `program-stepper`: a small Lean
  program run a step at a time, each call a node of a tree, entered and
  then given its result, with the case it matched lit in the program and
  what it has become so far; back, forward, start, end and the arrow keys.
  With `property`, a statement checked at every call, both sides' values
  shown and a failure marked; with `proof`, the induction beside the tree,
  the selected call's case lit, a base case a leaf and a step case a node
  whose induction hypotheses link to the calls below it (two for a tree).
  The trace comes from a small evaluator (`web/shared/stepper.ts`), not
  from Lean's `#eval`: it steps with no round trip and runs no Lean in the
  learner's document. It reads `def`s by cases or by one body on ℕ, Bool,
  lists and the program's own inductive types (structural recursion, Lean's
  ℕ arithmetic, first matching case), holds every argument and result to
  the declared types, and refuses anything else (a `theorem` or `lemma`
  written in `program` among them: it would reach Lean unread, so the
  proof belongs in `proof`, held to the same `#eval`/IO/`native_decide`
  refusals an exercise body is, proof.ts `escapesIn`). Lean decides what it
  can: `npm run check:content` and `web/server/contentcheck.test.ts` have
  Lean accept every drawn call's value (`rfl`), the property or its
  negation at every call (`decide`), the proof with no `sorry`, and that
  proof's axioms with nothing beyond the three of ordinary mathematics
  (`#print axioms`). Lean does not check the tree's own printed text: the
  property's sides with their numbers filled in, the "Running … gives …"
  header, a call `follow` leaves undrawn though it feeds a drawn one's
  argument, or which call an induction hypothesis is shown linked to
  (`proofCaseAt`, a heuristic match, not Lean's own correspondence) — those
  are `web/shared/stepper.test.ts`'s job, against the evaluator, not Lean's.
  Five Gallery examples: len, append with its length proof, reverse
  following rev and app, an accumulator whose plain statement fails below
  the top, and a tree's mirror. Where `follow` leaves the top call's own
  function undrawn the tree is several trees, each drawn once its call is
  entered. Loops (`lii-0lv.3.3`, below) are nodes of their own kind.
- The owner's own tailnet (`lii-pnz`): with `LEAN_PUBLIC_HOST` set, Vite's
  `allowedHosts` and `localHost()` also accept that Tailscale name; unset,
  only localhost, as before. Under that name a request must come from an
  https page the browser calls same-origin (DNS rebinding), Vite's
  open-in-editor route is refused, the Tutor's Lean tool calls back on
  loopback, and Field notes may not fetch it. It does not authenticate: a
  program on any device that can reach the address can run Lean as the owner
  (PRD, security).
- Levels 4–8 as a plan (`lii-dvy.6`): each outlined level in
  `content/curriculum.yaml` lists its concepts with what each builds on
  (37 in all, resting on Levels 0–3's), its moves (checked as real
  tactics against the app's Lean and Mathlib), its planned lessons (38,
  each with the id it will have, track, concepts and widgets) and the
  widgets still to build (set diagram, function arrows, program stepper,
  blueprint graph; all now built). The loader checks that every concept, track and
  widget a plan names exists, that no concept rests on itself or on a
  later one, that a concept declared for a level is not taught before
  it, that a plan has no stray fields, and that a written planned
  lesson sits where it was planned; a level loses `status: outline` only
  once every move it has has a sentence and a Lab example. The Path lists an
  outlined level's lessons to write and its concepts; `check:content --
  --gaps` lists them too. An outline's moves are a plan only: the Moves
  page, the Lab and mastery count a written level's. The Tutor's writing
  brief says how to write a planned lesson, and that it stays unreachable
  until the level is opened, which needs app code. Counting moves now takes
  the longest first, so `simp only` is not also counted as `simp`. A test keeps
  `docs/PRD.md`'s outlined levels (titles and moves) the same as the file's.
- A board move that gets nowhere is kept as a stumble (`lii-zjf.6`). Lean
  takes `norm_num` on a goal it cannot touch without an error, so the
  server used to keep nothing. Now `checkBody` compares Lean's goals before
  the last line with those after it and says `unchanged` in the reply; a
  board move (`record: "rejected"`) with it is an attempt row, not solved,
  with the board's own sentence as its error, for the history the Tutor
  and mastery read. The board's "gets you no further here" now comes from
  the same comparison, so what is said and what is kept cannot differ.
- Goal cards show a function applied to an argument as the result
  (`lii-8wq.7`). Taking apart “there is exactly one” left
  `huniq : ∀ (y : ℕ), (fun n ↦ n + 1 = 3) y → y = n`; it now reads
  `∀ (y : ℕ), y + 1 = 3 → y = n`. Every exercise's theorem is checked
  under `set_option pp.beta true in`, on the theorem's own line so no line
  number moves (`DISPLAY` in `web/shared/proof.ts`). Display only: what
  is proved is the same. Held in `web/server/lean.test.ts`.
- An adversarial pass on grading (`lii-1ou.5`): about 34 proof bodies
  tried against a false statement, through the app and through Lean with
  the pre-checks off. None was graded solved. Where Lean alone would
  accept an unsound result (a program that adds a theorem the kernel never
  checked), the word list stops it. A `{` inside a string is now refused:
  in an interpolated string it opens code the checks would have read as
  text. `native :=` is refused as `+native` is, and characters outside
  Unicode's basic plane (𝓝, 𝔽) no longer shift the lexer's lines.
- `npm run check:content` (`lii-2zf.2`): the structure check the app does,
  then every reference solution and every wrong option judged by the real
  Lean exactly as a learner's answer is, and every ```lean block that is
  whole declarations compiled after the lesson's `given` (a definition
  shown must match the one given). A library fact quoted by name is looked
  up by its name; its quoted statement is not checked, nor are fragments
  (proof states, tactic lines, outlines) or `#eval` results in the prose.
  Reports the file, the exercise or line, and Lean's message; exits 1 on any
  problem. `--no-lean`, `--lean`, `--lesson <id>`, and `--gaps` for what the
  curriculum promises and does not yet have.
- Mastery per concept and per move (`lii-zjf.1`): `web/shared/progress.ts`
  works it out from the attempt rows (Fret Not's model: the last 12
  answers, newest weighing most, mastered at 80% over at least 4). Every
  check is an answer for its exercise's concept, a repeat of the one before
  it excepted; an accepted proof counts for each move in it, and a refused
  board move against that move. A refused typed proof counts against its
  concept only. "Mastered" is recomputed, not kept; once a concept enters
  review it stays mastered (below), and an opened level is recorded.
  Nothing but the attempts is stored, so the score cannot drift from them.
  The Path shows a bar per lesson tried; `#/moves` lists every move the
  levels teach with its score. An assisted check (the Tutor gave the line)
  counts as seen only.
- Spaced review (`lii-zjf.2`): the same replay of the attempt rows. A
  mastered concept enters box 1, due the next calendar day; a review
  passed moves it up a box (1, 3, 7, 14, 30, 60, 120 days), a miss drops
  two boxes and brings it back tomorrow, an assisted check keeps the box
  and brings it back tomorrow. An exercise solved with the Tutor's line is
  in the next day's session until it is solved unaided.
  In review it stays mastered. `#/review` offers each due concept's least
  recently checked exercise, at most 8, and the Review tab shows how many.
  Moves are scored and kept mastered the same way but not scheduled: an
  exercise can be solved without the move it was offered for. Checks now
  say whether they are attempts: re-checking a stored solution as an
  exercise opens is not, so opening a lesson never passes a review. A live
  or board solve is kept once a day, a submitted one always (the replay
  counts a repeat of the row before it once), so a solve on a later day is
  on record as the review. More than 8 due: the next batch is offered when
  one is done. Variants (`lii-zjf.8`): every concept has 4 to 8 exercises,
  and a review offers one never checked before any already seen, so the
  same proof comes round again only after the others have.
- Tutor drawer (`lii-2zo.1`): "Ask the Tutor" on every page opens a
  drawer that sends each question with the page, the exercise last
  touched, its proof so far, Lean's goals and its last error (the lesson
  and exercise are looked up on the server, not taken from the page). It
  is a headless `claude -p` on the Claude Code login (`scripts/claude.mjs`,
  after Fret Not's), read-only: Read, Glob and Grep, no settings files,
  and no MCP server but its own history tools (below); one turn at a time. On an exercise, the hint
  ladder: a nudge, the name of the move, the line, each its own request
  and only in order, per local day. Lean checks rung 3's line first, after
  the part of the proof it accepts (it must raise no error, change the
  goals or finish, and on the board be a line an offered move writes); one
  retry, and a line Lean refuses is never shown. Hints given are recorded
  in `hints`, apart from the chat, so clearing the chat takes nothing back;
  every check of the exercise that day carries the day's rung
  (`attempts.rung`), and rung 3 makes them `assisted`. The chat is kept in
  Postgres (`chat_messages`, the newest 400 rows). Migration `0001_tutor`.
  Not enforced: an ordinary question is asked not to hand over the line,
  but only the prompt holds the Tutor to that. Not yet: streaming (the
  reply arrives whole), a choice of model.
- Level unlocks (`lii-zjf.3`): a level opens when 70% of the concepts the
  level before it tests are mastered (`levelStatuses` in
  `web/shared/progress.ts`, after Fret Not's). A level whose lessons test
  nothing asks nothing; the next looks back past it. Outline levels never
  open. A level opened stays open, and opens the written levels before it:
  the server records it in `level_opens` when earned, and "Open anyway" on
  the Path (or on a locked lesson) records it too. A level with checks on
  record is open, so work done before levels could lock stays reachable.
  The Path shows each level locked (lessons listed, not linked, with what
  it needs), open, or done (every exercise solved); "Continue" skips
  locked levels, and Review never serves an exercise in one. Migration `0002_level_opens` (with room for placement,
  `lii-zjf.4`). Not enforced on the server: a check of an exercise in a
  locked level is graded like any other, and opens its level.
- Levels fold on the Path (`lii-091`): a level's heading opens and closes
  it. Until the learner says otherwise, only the level with the next
  lesson in it is open; a closed one keeps its number, title, state and
  count of lessons done. Levels are one to a row; an open one has its
  lessons in two columns where there is room. What is opened and closed is kept in the browser (`localStorage`),
  and one control opens or closes them all.
- Placement check (`lii-zjf.4`, `#/placement`, `web/shared/placement.ts`):
  offered on the Path at first run (nothing tried, no placement), and
  linked there always, so it can be skipped and taken again. Up to 6
  questions per level, one concept each, by its quickest exercise (a fill
  before a board proof before a typed one, one not solved before first),
  one at a time. Lean judges each answer and it is recorded like any
  other; "I don't know this yet", or a solve with the Tutor's line, is a
  miss. A level is settled as soon as 75% is reached or out of reach. The
  first level not passed opens (`level_opens`, `placement`) with those
  below it, and every concept the passed levels test is credited
  (`concept_credits`): mastered, in review box 2 (with four right answers
  in its recent ones, so one miss lowers the score, not empties it), due 7
  to 13 days on, one day after another. Retaking keeps the first credits.
  "Continue" passes over a lesson the placement credited until it is tried. By level, not by track: the
  levels follow the tracks closely enough. Migration `0003_placement`.
- Typed proofs show the cases still open (`lii-8wq.5`): where no goal is
  left at the end of the body but Lean has not accepted it (a bullet proof
  whose other case was never started), the panel reads them from Lean's
  "unsolved goals" error and shows them under "Still open"; the Tutor is
  told them too. `lii_exercise` reaches the learner only in the refusal
  that explains it, so the `example` headers stay.
- Every move the written levels list has its common refusal in plain words
  (`lii-8wq.4`). The last two gaps: `exact?` finding nothing, and a proof
  left with ⊢ False (after `exfalso`, `by_contra`, or `norm_num` on a false
  claim), which a typed proof's "Not finished" notice now explains.
- A passing proof is checked by the kernel a second time (`lii-1ou.4`):
  `#lii_replay` under the axiom report renames every constant the file
  added and replays them through `Lean.Kernel.Environment.replay`, so a
  theorem a metaprogram added without the kernel's check is refused even
  with the word list bypassed; so is a file with anything already named
  where the copies go. About 1–4 ms for a typical proof, more where the
  kernel's own check is heavy (it is done twice: 75 ms measured for a
  `decide`-heavy proof). It runs in the same Lean process, so it is a
  second layer under the word list, not a replacement for it.
- The Lean editor is CodeMirror 6 (`lii-8wq.3`), in typed exercises and
  the Playground, behind the same props: Lean's colours, backslash symbol
  names, Tab as two spaces, completion of tactic names and of the names in
  the current goal, a wavy underline under the exact span Lean pointed at
  (`BodyDiagnostic.range`, in the body's own columns) and Lean's message
  on hover. What it knows without asking Lean is pure and tested
  (`web/shared/leaneditor.ts`).
- The Lab (`lii-kqz.1`, `#/lab`): the open side of the app, with nothing
  scored. A move reference, level by level from `curriculum.yaml`: each
  move with what it does and an example that opens as a small Lean file to
  run and change, with the goal at the cursor and Lean's messages beside it
  (the same panel as the Playground, `web/src/proof/LeanPad.tsx`, checked
  by `/api/playground`, so nothing is recorded). Three explorers from the
  widgets there are: functions (plot), the number line, and the square of a
  sum; and a link to the Playground. What is on offer is data in
  `web/shared/lab.ts`; tests hold it to the curriculum (every move has an
  example), to the registry, and to Lean (every example is accepted). The
  Tutor is told the page and the example open. The program stepper
  (`lii-53v.4`) is in the Gallery, not among the Lab's explorers.
- Famous Proofs gallery (`lii-kqz.2`, `#/lab/famous`): five classic proofs
  from `content/gallery.yaml` (the square root of 2 is irrational, there are
  infinitely many primes, Cantor's diagonal argument, the odd numbers add up
  to squares, the pigeonhole principle). Each has who proved it and why it
  matters, how its Lean statement says the theorem, Mathlib's name for it
  (linked to Mathlib's documentation), and the level whose moves are enough
  to follow it, linked to that level on the Path (`#/level/<id>` unfolds it
  and scrolls to it). The proof is in words beside the Lean, sentence to
  lines as in the `informal-formal` widget (`PairedView`), with the proof
  map under both: hovering or selecting a sentence rings its nodes, and
  clicking a node selects its line and shows Lean's state after it. Lean is
  asked through `/api/gallery`, which takes only the entry's id, reads the
  statement and proof from the file, and records nothing. The loader checks
  each entry's shape; `npm test` and `npm run check:content` check every
  proof against the real Lean, and `npm test` that its map reaches the last
  line with every goal done.
- A light/dark switch in the header (`lii-f8d`): Light, Auto and Dark, all in
  view, words beside the icons where there is room. Auto, the default, is as
  the device is set, as before. The choice is kept in the browser
  (`web/src/theme.ts`).
- The header fits a phone (`lii-h1d`): below 1024 px (768 until the
  light/dark switch came) the sections (Path, Review, Moves, Lab, Playground)
  take a row of their own under the name, the switch and the Listen button,
  and scroll within it if they must, so no page scrolls sideways from the
  header at 390 px. From 1024 px up it is one row, or 1408 px with the
  Tutor open beside it.
- Time per attempt (`lii-zjf.7`): every attempt row keeps `elapsed_ms`,
  the working time on the exercise before that check: how long it had been
  on screen (some of it in the middle 80% of the window) with the tab
  showing, on this visit to the page (`web/shared/clock.ts`;
  `web/src/workclock.ts` watches the element `useTouch` is spread on).
  Not from the page opening, since a lesson shows all its exercises at
  once, nor from the first click, since for a one-click answer that click
  is the answer. Reading it counts; so does sitting idle with it on screen;
  two exercises on screen together both count. Each visit starts again, so
  a solve's time is that visit's, not the total. The browser sends it with
  each check that is an attempt; the server keeps whole ms from 0 to a day,
  and null otherwise (past a day the browser sends none), and older rows
  have null. The Tutor's history tool shows it as `secondsWorked`. Nothing
  grades by it.
- Listen mode (`lii-1gs.1`), ported from Fret Not: a Listen button in the
  header opens the switch, the voice and the quality; with it on and a
  voice chosen, play controls sit at the foot of the page (back, −5 s,
  play/pause, +5 s, skip, stop, speed). Play reads the open lesson, its title
  and summary first (`lii-v5n`) and then block by block, with the word sounding marked; it reads an exercise's title and
  claim and then waits there, as it does at a widget, until Play or Skip.
  Nothing starts by itself. A Tutor reply is read as it arrives (Back and
  Skip then act on the reply, and the lesson keeps its place). Fenced
  code is shown and not read. The text goes to ElevenLabs
  (`web/server/tts.ts`, behind `wrap()`) the first time it is heard; the
  audio and word timings are then kept under `data/tts-cache/`, so a second
  listen makes no call. The key is `ELEVENLABS_API_KEY` in the gitignored
  `.env.local`, read on the server and sent only in a header; with no key
  the panel says how to add one and nothing else changes. Voice, quality
  and the switch are columns on the learner (migration `0004_listen`: run
  `npm run db:setup` once after pulling, or the dev server stops at its
  boot check); the speed is the browser's. The alignment, speakable-text
  and transport logic is pure and tested (`web/shared/tts/`); the server
  tests stand in for ElevenLabs. Not yet checked against the real
  ElevenLabs from this repo.
- Spoken forms for Listen mode (`lii-1gs.2`): a `code` span is said from the
  form its author wrote, `` `code`{say: …} ``, or failing that from the
  tables in `web/shared/tts/say.ts` (names by their pieces, tactic lines,
  simple formulas, `n : ℕ` as "n, a natural number"), and is marked as one
  unit however many words are said for it. Symbols in running text and in
  exercise claims are said as words (a², ≤, ×). A fenced block is still
  not read; with `say: …` on its opening line that summary is said while
  the block is marked. Every ` ```lean ` block in the lessons has a
  summary, and the eleven spans the tables were not sure of have written
  forms. `check:content --gaps` lists spans with no form that the tables
  are not sure of, and symbols no table has; both lists are empty now.
  `docs/CONTENT.md` "Spoken forms" has the syntax. How the forms sound in
  a real voice has not been heard: nothing was sent to ElevenLabs.
- The Tutor reads the learner's history (`lii-2zo.5`), and cannot change
  it: three tools, `recent_attempts` (checks newest first, with the proof
  sent, Lean's error and the hint rung), `trouble` (failed checks by
  concept and by move, with the commonest errors) and `progress` (mastery,
  what is due, which levels are open, worked out as the Path does). They
  are a stdio MCP server (`scripts/history-mcp.mjs`, after Lingo Dojo's
  bank server) that each Tutor run starts with the learner fixed in its
  environment. It reads as the Postgres role `lean_tutor_ro` (migration
  `0005_tutor_reader`: SELECT on `attempts`, `solved_exercises`, `hints`,
  `level_opens` and `concept_credits`, nothing else, no login), inside a
  read-only transaction; the tests show every write through it failing, on
  PGlite. A role of that name with more than those grants is refused, by
  the migration and again before each read. The queries are the `reader…`
  functions of `scripts/db/progress.ts`. The role belongs to the whole Postgres server, so a scratch
  database names its own with `LEAN_INTO_IT_READER_ROLE`
  (`lean_tutor_ro_scratch`). The drawer says the Tutor can read the
  attempts. Checked against a real Postgres 17 over stdio; not yet tried
  in a real Tutor turn (that spends a `claude` call), so whether the CLI
  hands the tools to the run under `--restricted` is unproven.
- The Tutor is a proof partner in the Playground (`lii-2zo.3`). A turn
  asked from the Playground is given one more tool, `lean_check`
  (`scripts/lean-mcp.mjs`): it posts scratch Lean to `/api/tutor/lean`
  with a token made for that turn, and gets back Lean's messages by line,
  whether Lean accepted the text, whether a `sorry` is left, and the goals
  after a line it names. The scratch text is checked by a Lean of its
  own, never the learner's file. It is searched first and
  refused unread unless it is plainly statements, proofs and look-ups
  (`web/shared/partner.ts`): a line in the first column must start one of
  a short list of commands, and nowhere may the text name what makes Lean
  run code of the file's own (`#eval`, `IO`, `macro`, `elab`, `simproc`,
  attributes off a list of four, `plausible`, `config :=`, `import` …) or
  an `axiom`. The filter reads words and is the outer layer only; under
  it the Tutor's Lean is sandboxed (next entry). Of the `#` commands only
  `#check`, `#check_failure`, `#print`, `#reduce` and
  `#synth` run. The server then asks Lean again about each Lean block in
  the reply and writes Lean's verdict under it ("checked, no errors",
  "the statement is accepted; the proof is left open", "a sketch, not
  accepted as written", "part of a proof, not checked"), so the label is
  Lean's and not the Tutor's (a line the Tutor wrote that looks like a
  label is taken out). A Lean block that the filter would let through has
  an "Insert into the Playground" button, which adds it at the end of the
  file; nothing reaches the file otherwise. Tested against the real Lean: a statement of
  "the sum of two even numbers is even" elaborates, `Nat.add_zero` is
  looked up and accepted in use, a step returns the goals it leaves. Not
  done: lemma search on the internet (Loogle, LeanSearch), left out
  because it would give a run that can read the attempt history a way to
  send text out. Not yet tried in a real Tutor turn.
- The Tutor's Lean is sandboxed (`lii-2zo.6`). Text the Tutor's model
  wrote (its `lean_check` scratch files and the Lean blocks of a Playground
  reply) is checked by a second Lean process, `lean --server` started
  under macOS's `sandbox-exec` (`web/server/lean/sandbox.ts`,
  `tutorLean()` in `lsp.ts`), not by the `lake serve` that checks the
  learner's own work. Its profile is an allow-list: everything is denied
  unless a line names it. It may read the system's libraries, the
  toolchain and `lean/`, and nothing else (not the home folder, the
  repository, `.env` files, Homebrew's data, `/Applications`); write
  nothing; run only `lean` itself (not `lake`, not a compiler); use no
  network and no Mach service. It runs in `/var/empty`. Tested with the
  real Lean and harmless probes, each refused with "operation not
  permitted" and each allowed when the same file is given to the
  learner's Lean: reading a repository file, listing the home folder,
  asking about a folder in it, listing `/Applications`, reading
  `/etc/hosts`, writing a file, starting `/bin/echo` and `lake`; `ring`
  and `norm_num` still prove. Without `sandbox-exec` (not macOS) the
  Tutor's Lean does not run at all, rather than run unsandboxed. The
  Restart button restarts it too. Not probed from Lean: the network (the
  profile denies it; the reviewer saw `nc` to 127.0.0.1 refused under the
  same network rule). Not covered: the rung-3 hint line, still checked on
  the learner's Lean inside an exercise's brackets; and a block the
  learner chooses to Insert, which goes to their own Playground and so to
  their own Lean (only the word filter stands before that button).
- The Tutor writes lessons and exercises (`lii-2zo.2`). An ordinary
  question to the Tutor (never a hint) may ask for new exercises or a
  lesson. When `content/` is exactly the last commit, that turn runs in a
  git worktree of its own outside the repository (`web/server/turn.ts`,
  taken from Fret Not), with Edit and Write granted only under that copy's
  `content/`, and with the sandboxed `lean_check` tool to try its Lean
  first. What it leaves is judged before anything is committed
  (`web/server/author.ts`): the loader must accept it; no lesson, exercise
  or concept id may have gone; no file but `curriculum.yaml` and
  `lessons/<track>/<name>.md` may have been written; and Lean, the
  sandboxed one, is given every exercise the turn wrote or changed with
  its reference solution exactly as a learner's answer would be checked
  (a fill-the-gap choice that is not the solution must be refused), and
  the Lean snippets of a lesson it touched. What is refused goes back to
  the Tutor for one repair turn. A valid result is committed as
  `agent: <summary>` and fast-forwarded into the branch with plumbing
  (no hooks, no signing, never `git worktree prune`); the chat says
  `Committed <hash>` and the pages show the new lessons without a reload.
  Anything else is thrown away with the copy, and the chat says what
  failed. With uncommitted work in `content/` (or a detached HEAD, a
  merge in progress, a symbolic link) the turn is read-only, in the
  repository, and a note says why and what to do. Before Lean sees a
  lesson the Tutor touched, the word filter reads its Lean: no `#eval`,
  `IO`, macros or anything else `lean_check` refuses may be added (uses
  are counted, so not one more than a person had written there), and a
  file it changed must load afterwards, since
  once a lesson lands, opening it gives its Lean to the learner's own
  Lean, which is not sandboxed. That filter is not a sandbox; the commit
  is the record, and it is the owner's to read. Tested with a stand-in
  agent: in throwaway repositories (never this one: in a test, however it
  is started, a turn may only write into a repository the test names),
  and against
  the real Lean with a good exercise and one whose solution fails. Not
  tried: a real Tutor turn that writes (it would commit to this
  repository). Not built: progress while it works (a writing turn can
  take ten minutes or more behind one waiting request; Stop works); a
  server killed mid-turn leaves its worktree in the temp folder until the
  next start or turn sweeps it.
- A forbidden name forbids its family (`lii-3vy`): `forbiddenIn`
  (`web/shared/proof.ts`) also refuses the names that are a forbidden one
  followed by digits, `_…` or primes (names in any script: `le_div_iff₀`),
  and `_root_.` no longer hides a dotted name. An entry `+name` lets one
  family member through where it is a fair way to do the exercise (the
  triangle inequality allows `abs_sub_le_iff` beside a forbidden
  `abs_sub_le`). The loader refuses a `+` entry that lets through nothing
  forbidden, and a forbid list that refuses a fact its own statement names.
  The Tutor is told the rule. So `simp` forbids `simp_all` and
  `simp_intro`, `aesop` forbids `aesop_graph`, `and_not_self` forbids
  `and_not_self_iff`, `inf_compl_eq_bot` forbids `inf_compl_eq_bot'`. The
  refusal names what was written (`simp_intro is switched off here`). Before,
  only the whole word was refused, and the reviews of "Union, intersection,
  complement" found such names every round. Checked against every exercise's
  forbid list: no reference solution or offered move is in a forbidden
  name's family that the exercise did not already forbid, except `field_simp`
  under `field` in "A rule by name" (a + b = b + a), a way round it; a
  review found `abs_sub_le_iff` under `abs_sub_le`, now let through. Still by the words written: an alias
  with another name and a lemma reached through two others pass, and a fact
  named after a forbidden word is refused (`lii-dq3`). The moves offered
  beside a proof (`learnedMoves`) drop any the same rule refuses, so an
  exercise forbidding `simp` no longer offers `simp only` or `simp_all`.
- Forbid lists judged by Lean (`lii-dq3`): after the axiom report and the
  replay, `#lii_uses` (`lean/LeanIntoIt/Uses.lean`) reports the library
  theorems the finished proof term refers to, following what the proof
  added on the way but not the lesson's `given`, and naming the target of
  a deprecated alias. Solved needs that report, on its own line, when the
  whole proof is the learner's. A forbid list is held to those names too
  (exactly, not by family, and not the logic notation produces), and an
  exercise's new `theorems` lists the only ones its proof may use beside
  `ALWAYS_ALLOWED` (`And.left`, `Iff.mp`, `congrArg` …). "Proving two sets
  equal" uses `theorems: [Set.ext]`, which refuses the ways round its
  review found (`superset_antisymm`, `Set.inter_left_comm`, `Set.sep_or`,
  a rewrite with any of them after `ext` …), checked through the real
  check path. A case split on a type class (`PartialOrder.casesOn`) is
  reported too: taking the library's instance apart uses a law stored in
  it without naming a theorem. Splitting `Nonempty`, `Decidable` or `Inhabited` is not
  reported: they hold no law. Still unreported: a class projection that is
  a definition, as `Trans.trans` is (written, or under `calc`), carries the
  instance's transitivity, and a coercion can carry a lemma; "Proving two
  sets equal" forbids `calc` and `Trans`. Not judged where the app writes part of the proof (a fill,
  a counterexample). A fact named after a forbidden word is still refused
  by the text check.
- Tests: 644, including every reference solution checked by the real Lean,
  the grading refusals (`sorry`, a wrong move, a switched-off tactic, an
  error dressed up as a linter remark, an added axiom, a command smuggled
  into a proof, Lean stopped before its axiom report), the origin guard on
  every mounted route, and the Lean client's stop, restart, eviction and
  timeout paths.
- A Dock app (`lii-nnr.1`): `./macos/build-app.sh` builds and installs
  `/Applications/Lean Into It.app` from `macos/` (the pattern is Fret
  Not's). Clicking it starts the dev server if it is down, waits for the
  page (not for Lean), and focuses the Chrome tab already on the app or
  opens one; Quit stops the server only if the app started it, and the warm
  Lean with it. The server runs as the child of a nested helper app with a
  compiled executable, which is what lets macOS grant it the Documents
  folder; the runner puts elan's and Homebrew's directories on `PATH` so
  Lean is found. `macos/README.md` has the build, the two permission
  prompts and what to do after a rebuild.
- Docs: PRD, this file, `CONTENT.md` (the lesson format as built, with how
  the Lean file is assembled and one complete lesson that the tests load
  and give to Lean), `CONTENT-REFERENCE.md` (generated by `npm run
  gen:reference` from the registry and the move table: every widget,
  exercise kind and move with checked examples; a test fails when it is
  stale; `lii-2zf.1`), the hero-image prompt, README
  with six screenshots (retaken with the CodeMirror editor and the levels'
  progress; the Tutor's added; `lii-2zf.4`; the proof map's with it,
  `lii-8wq.2`), `CLAUDE.md`.

Level 5, lesson by lesson (the level was an outline, and so closed, until
`lii-0lv.1.9` opened it, below):

- "Sequences and their graphs" (`lii-0lv.1.1`, `math-5-sequences`): a
  sequence as a function `ℕ → ℝ`, with three in the lesson's `given`:
  1/(n + 1), (−1)ⁿ and n². Nine exercises: a term's value, a `match` of
  five sentences with their Lean, proofs that 1/(n + 1) is positive,
  decreasing (`gcongr`) and bounded above (`div_le_one_of_le₀`), that
  (−1)ⁿ repeats every two places, two `truefalse` refuted by a
  counterexample ((−1)ⁿ is not increasing; n² does not stay under 100),
  and a `read` of "from some term on". Widgets: `plot` and
  `sequence-limit` (twice). No limit is defined: it ends on the dots of
  1/(n + 1) sinking toward 0, where "Epsilon and N" begins. `(n : ℝ)` and
  `↑n` are named, and no cast tactic is used.
- "Epsilon and N" (`lii-0lv.1.2`, `math-5-epsilon-n`): the definition of a
  limit as the level's own `TendsTo` (in the lesson's `given`, the text the
  epic `lii-0lv.1` fixes for every Level 5 lesson), read as three
  quantifiers and as a game between a challenger and a prover. Nine
  exercises: three `read` (the definition, the same quantifiers with N
  first, and failing to tend to L), two proofs that use and meet the
  definition, a `fill` that finds the N for ε = 1/10 on 1/(n + 1), a
  `predict` on `intro ε hε`, the proof that a sequence constantly L tends
  to L, and a `flaw` whose N is chosen before ε. Widgets: `number-line`
  and `sequence-limit`. The fill's scaffold uses `rify` for the cast from
  ℕ to ℝ without teaching it: how casts are handled is still
  `lii-0lv.1.3`'s to decide.
- "Proving a limit" (`lii-0lv.1.3`, `math-5-limit-proofs`): the scratch
  work for N, backwards from 1/(n + 1) < ε, then the proof forwards.
  Eight exercises: four tools each proved alone (`div_lt_comm₀` to turn
  a fraction over, `exists_nat_gt` for a natural number above 1/ε,
  `rify at hn`, and `abs_of_pos (by positivity)`), a `predict` on the
  `obtain` that names N, the whole proof that 1/(n + 1) tends to 0, a
  `fill` choosing N for 2/(n + 1), and a sequence constant from some
  place on. Widgets: `sequence-limit`, and `informal-formal` beside the
  whole proof. It settles the epic's decision on casts: `rify at h` is
  the one move taught for passing from ℕ to ℝ, and the later lessons
  keep to it. With it: the editor types `₀` (`\0` then a space,
  `web/shared/abbrev.ts`), which the library names of this level end in
  and which could not be typed before; and the scaffold of "Epsilon and
  N"'s `find-n` now turns its fraction over with `div_lt_comm₀`, the
  fact this lesson teaches.
- "Only one limit" (`lii-0lv.1.4`, `math-5-uniqueness`): a sequence has
  at most one limit, proved in three steps that are each an exercise
  first: a number smaller in size than every positive ε is 0, a point
  within ε/2 of L and of M puts them within ε of each other (the
  triangle inequality), and two limits are closer than any ε. It teaches
  `specialize`, on a small example and then on a limit with ε/2 chosen
  by the learner, and `max N K` with `le_max_left` and `le_max_right`.
  Eight exercises: two `predict` (on `specialize h 2` and on
  `specialize hL (ε / 2) (by linarith)`), five proofs, and a `flaw`
  that takes n = N where the larger of N and K is needed. Widgets:
  `number-line` for the detour, and `informal-formal` beside the proof
  that two limits are closer than any ε. The route is through the lemma
  about 0; the proof by contradiction with ε = |L − M|/2 is said in
  prose. The last two exercises have the earlier results in their own
  `given`, so no exercise can be closed by naming itself.
- "Sums and products of limits" (`lii-0lv.1.5`, `math-5-sums-products`):
  the limit of a sum by the ε/2 argument, typed in full, and the limit
  of a product reached through a bound. Eight exercises: `n ≥ max N K`
  taken back to `n ≥ N` (`le_of_max_le_left`), the sum law, a `flaw`
  that divides by |c| in the constant multiple (c may be 0), a
  convergent sequence bounded from some place on (ε = 1), a `fill` for
  the term taken away and added back in |xy − LM|, a `fill` for the ε
  asked of the second sequence in the product law (the closing
  arithmetic is a theorem in that exercise's `given`), a `predict` on
  `choose g hg using h`, and a proof that uses `choose` to make a place
  N(k) for every band 1/(k + 1). Widgets: three `sequence-limit`, two
  sequences and their sum. The constant multiple is not proved in Lean,
  and the product law is a fill, not typed.
- "The squeeze theorem" (`lii-0lv.1.6`, `math-5-squeeze`): seven
  exercises. `abs_lt` on a fact (predict) and on three places at once
  (`between`); the theorem from the definition, asking both outer
  sequences for ε and giving `max N K`; a flaw (outer limits that
  differ); two uses with no ε and no N, sin n / (n + 1) and
  (−1)ⁿ / (n + 1), each `apply squeeze …` then `gcongr` and a bound
  from the library or the exercise's `given` (`squeeze`, `one_over`,
  `neg_one_over` carried there with their proofs); and the theorem
  with its bounds holding only from a place M on. Widget: `plot`, sin
  x / x between 1/x and −1/x.
- "Bounded and monotone" (`lii-0lv.1.7`, `math-5-monotone`): seven
  exercises. One step to many by induction (`many-steps`); a read of
  "at most every upper bound"; `push Not at h`, first taught here
  (predict; Mathlib's `push_neg` is deprecated and warns); L − ε is
  not a bound, by contradiction (`not-a-bound`); an increasing sequence tends to its least upper
  bound, the bound given as two plain hypotheses (`converges`); a flaw
  (the same proof without "increasing"); and a limit that exists
  without being named, from `least_upper_bound`, which the exercise's
  `given` proves from `Real.exists_isLUB`. Completeness is stated with
  that name, and why the rationals lack it (the decimals of √2).
  Widgets: two `sequence-limit`, n/(n + 1) and (1 + 1/n)ⁿ.
- "Limits in Mathlib" (`lii-0lv.1.8`, `lean-5-tendsto`): eight
  exercises. `Metric.tendsto_atTop` opens the library's spelling
  (predict); the bridge `TendsTo a L ↔ Filter.Tendsto a Filter.atTop
  (nhds L)`, by that rewrite and `rfl`; three of the level's results in
  a line each over the bridge (`tendsto_one_div_add_atTop_nhds_zero_nat`,
  `tendsto_nhds_unique`, `tendsto_of_tendsto_of_tendsto_of_le_of_le`),
  each held by `theorems` to its library name and the instances it
  reports; a match of the level's sentences with the library's
  statements; `Filter.eventually_atTop` (predict); and `filter_upwards`
  combining two eventual facts. Widgets: two `proof-state`, a squeeze
  state before and after the bridge.
- Level 5 opened (`lii-0lv.1.9`): `content/curriculum.yaml` drops its
  `status: outline`, so it opens when enough of Level 4 is mastered, its
  proofs count towards mastery and review, and placement covers it. Its
  moves are `rify`, `specialize`, `choose`, `push` and `filter_upwards`,
  each with a sentence and a Lab example Lean accepts (`web/shared/lab.ts`),
  and each coloured and offered by the editor. `rify` joins because
  "Proving a limit" teaches it ("Epsilon and N" already shows it inside a
  fill) and "The squeeze theorem" uses it; `push` (as
  `push Not at h`) because "Bounded and monotone" teaches it in place of
  `push_neg`, which the pinned Mathlib deprecates. PRD, README and
  CONTENT.md say Levels 0 to 5 are written. Tests that used Level 5 as
  their outline now use Level 6 (`function-limits`), and the loader's
  "move with no Lab example" test a name the Lab will never have.
  Plain words for two of the new moves' commonest failures: `push Not`
  with nothing to push (or `push not`, small n), and `filter_upwards` on
  a goal that is not an "eventually". A `rify` with nothing to do and a
  `choose` without `using` are reported under other tactics' names
  (`lii-0lv.1.10`).
- "Epsilon and delta" (`lii-0lv.2.1`, `math-6-epsilon-delta`), the first
  Level 6 lesson (the level stayed an outline until `lii-0lv.2.9`, below): the
  lesson's own `LimAt` in `given` (the text is recorded on the epic
  `lii-0lv.2`), and h(x) = (x² − 1)/(x − 1) for a function with a hole.
  Eight exercises: a match of four statements about h, one of them ε-N;
  `use ε / 3` leaves "δ > 0 and the rest" (predict); 3x + 1 at 2 with
  δ = ε/3; a constant function; Lean's value of h at 1 is 0 (true or
  false); the limit at the hole, with `abs_pos`; a flaw where δ is chosen
  from x; and x² at a, where the learner fills the second condition of
  `min 1 (ε / (2 * |a| + 1))`. Widgets: two `epsilon-delta`, x² at 2 and
  the hole, each captioned as sampling.
- "Continuity" (`lii-0lv.2.2`, `math-6-continuity`): the lesson's own
  `ContAt` (recorded on the epic), beside `LimAt`. Six exercises:
  continuity gives the limit; 2x + 5 is continuous; the sum law, with
  `min δ₁ δ₂`; the composition law as a fill (what f is asked for: η);
  a predict on asking a continuous step for ε = 1/2; and the step function
  is not continuous at 0, the first proof that a definition fails. The
  product law is in prose. `step` is given with its values as theorems
  (`if_pos` is deprecated in this Mathlib). Widgets: a `plot` of x²/4 and
  the step, and `epsilon-delta` on the step at 0.
- "The derivative" (`lii-0lv.2.3`, `math-6-derivative`): the lesson's own
  `DerivAt`, a `LimAt` of the difference quotient. Seven exercises: the
  secant slope of x² is 2a + h (truefalse); a predict on the goal once x is
  taken; the derivative of x² at a is 2a; a constant has derivative 0; a
  line m x + b has derivative m; differentiable implies continuous, as a
  fill (the second job's δ, ε/(|f'| + 1)); and |x| has no derivative at 0, a fill on the ε (1).
  `show` restates the goal with the definition's `fun` applied, which `rw`
  needs. Two `secant-tangent` widgets, x² at 1 and |x| at 0. Decided and
  recorded on the epic: later lessons reach Mathlib's `HasDerivAt` through
  a bridge `derivAt_iff : DerivAt f f' a ↔ HasDerivAt f f' a`, carried in
  their `given` (compiled; not in this lesson, where it would open a
  library route). Every proof forbids the Level 6 list plus `"*eriv*"`
  and `"*slope*"`; the library route through `HasDerivAt` was refused in
  the judge.
- "The rules, proved" (`lii-0lv.2.4`, `math-6-rules`): the limit laws for
  functions (`lim_add`, `lim_mul`, `lim_const`, `lim_congr`, and
  `lim_at_self`, a function with a derivative tends to its value) carried
  in the lesson's `given` with their proofs. Six exercises: a predict on
  what `lim_congr` leaves; the sum rule, the constant-multiple rule and the
  product rule proved from the laws (`informal-formal` on the product
  rule); the chain rule's naive proof as a flaw (it divides by g x − g a),
  with the rule itself left to Mathlib's `HasDerivAt.comp`; and
  x · x + 3x by the rules alone (its own `given` carries them as
  `rule_*`; `intro` forbidden). `secant-tangent` on x · x + 3x at 1.
- "The mean value theorem" (`lii-0lv.2.5`, `math-6-mean-value`): the
  theorem taken from Mathlib (`exists_hasDerivAt_eq_slope`, shown in a
  checked snippet with each hypothesis explained), and said plainly why:
  its proof needs the extreme value theorem. The lesson's `given` carries
  the bridge `derivAt_iff` and `mean_value`, the theorem restated with
  `DerivAt` on the closed interval. Five exercises: reading `Set.Ioo`
  against `Set.Icc` (read); a predict on what `mean_value` hands over;
  derivative zero gives a constant; positive derivative gives increasing
  (`informal-formal`); and 1/x on [−1, 1] as a flaw. Both proofs forbid
  `derivAt_iff` and the library's monotonicity routes, refused in the
  judge. Two `plot`s: x² with its chord and parallel tangent, and |x| on
  [−1, 1].
- "Riemann sums and the integral" (`lii-0lv.2.6`, `math-6-integral`):
  `leftSum` and `rightSum` on 0 to 1 in the lesson's `given`, with Level
  5's `TendsTo`. Eight exercises: the left sum of x with four rectangles
  (truefalse); Gauss's sum among the reals (`push_cast` met); a predict on
  taking the common factors out with `Finset.sum_mul` and `Finset.sum_div`
  read backwards; the closed form (n − 1)/(2n); the left sums tend to 1/2
  by the definition; left sum at most right sum for a monotone f
  (`Finset.sum_le_sum`); the function 1 on the rationals and 0 elsewhere as
  a flaw; and Mathlib's `∫ x in 0..1, x = 1/2` by `integral_id` (with
  `norm_num` and `simp` forbidden, refused in the judge when nested).
  `riemann-sum` widget with f x = x.
- "The fundamental theorem" (`lii-0lv.2.7`, `math-6-fundamental-theorem`):
  both halves taken from Mathlib and named:
  `intervalIntegral.integral_eq_sub_of_hasDerivAt` (its two conditions,
  `Set.uIcc` and `IntervalIntegrable`, explained) and, for continuous f,
  `Continuous.integral_hasStrictDerivAt` (a checked snippet). The textbook
  argument through the mean value theorem and a telescoping sum is in the
  prose. The derivatives of x³/3, x²/2 and −cos are given, since Mathlib's
  derivative lemmas come in `lean-6-calculus-api`. Eight exercises: reading
  `Set.uIcc` (read); continuous so integrable; a predict on the rewrite;
  the integrals of x² from 0 to 1, of x from 0 to 1 (the last lesson's 1/2
  again) and of sin from 0 to π; 1 divided by x² from −1 to 1 as a flaw;
  and reading the second half (read). `norm_num`, `simp` and the library's
  closed forms (`integral_pow`, `integral_zpow`, `integral_rpow`,
  `integral_id`, `integral_sin`; `integral_cpow` and `integral_comp*` are forbidden too) are refused in the judge, and so is
  `intervalIntegrable_pow` on the integrability exercise (pattern
  `*intervalIntegrable_*`). `riemann-sum` for x² and `secant-tangent` for
  x³/3.
- "Calculus in Mathlib" (`lii-0lv.2.8`, `lean-6-calculus-api`): `HasDerivAt`
  (a statement) against `deriv` (a number, 0 where there is no derivative):
  `deriv |x|` at 0 is 0 (truefalse; `deriv_abs_zero` and `deriv_abs` forbidden) and |x| has no derivative there
  (typed). A predict opens `HasDerivAt` with
  `hasDerivAt_iff_tendsto_slope`, read against the level's `DerivAt`; a
  checked snippet opens `ContinuousAt` with `Metric.continuousAt_iff`. The
  product and chain rules from `HasDerivAt.mul` and `.comp`, with
  `congr_deriv (by ring)` (`convert` and `HasDerivAt.sin` refused in the
  judge). `fun_prop` and `continuity`, one exercise each, each forbidding
  the other (a hand-built continuity proof is accepted, as honest).
  Mathlib's integral as Lebesgue's, from measure, agreeing with Riemann's
  on continuous functions; `norm_num` computes ∫ x² from 0 to 2. A match
  pairs four of the level's results with Mathlib's statements. One
  `proof-state` widget.
- Level 6 opened (`lii-0lv.2.9`): `content/curriculum.yaml` drops its
  `status: outline`, so it opens when enough of Level 5 is mastered, its
  proofs count towards mastery and review, and placement covers it. Its
  moves are `fun_prop` and `continuity`, as planned, each with a sentence
  and a Lab example Lean accepts (`web/shared/lab.ts`), each coloured and
  offered by the editor, and each with a watch line saying what to change
  so it fails. No other tactic joins: `push_cast` is taught in "Riemann
  sums and the integral" but no later lesson uses it, and `by_cases` only
  stands in a fill's shown proof. (`unfold`, which lessons have used since
  Level 4, is still listed as Level 7's move.) PRD, README and CONTENT.md
  say Levels 0 to 6 are written. Tests that used Level 6 as their outline
  now use Level 7 (`sorted-permutation`). Plain words for both moves'
  failure on a function that is not continuous everywhere: `fun_prop`
  names what it needed and could not prove, and `continuity`, whose error
  names `aesop`, is said as the search it is, with the piece it was left
  with.
- Library routes shut in Level 5 and 6 (`lii-0lv.2.10`): in "Epsilon and
  delta" a learner could prove the Tendsto form with Mathlib and turn it
  back into `LimAt` (the constant exercise was accepted that way in the
  judge). Its three proofs now forbid `fun_prop`, `continuity`,
  `"*ontinuous*"` (which also catches the instances the library's limit
  lemmas need), `"*Metric*"`, `"*dist_*"`, `"*edist*"`, `"*nndist*"`,
  `"*tendsto*"`, `"*Tendsto*"`, `"*nhds*"` and `"*opolog*"`. That last
  one is in "Continuity" too: a route with no limit or continuity name in it
  (an order isomorphism of ℝ is a homeomorphism, so open sets do the work)
  was accepted on both lessons, and is refused by the topology instances it
  needs (`instOrderTopologyReal`, `HasSolidNorm.orderClosedTopology`). In
  5-04 and 5-05, `"*dist*"` refused honest algebra such as
  `mul_sub_left_distrib`; it is now `"*dist_*"`, `"*edist*"`, `"*nndist*"`.
  Every reference solution of the three lessons passes in the judge.
- A fill exercise no longer shows its answer beside the proof (`lii-u2i`).
  For a gap inside a move with no move within it (`use <gap>`,
  `obtain ⟨N, hN⟩ := exists_nat_gt (<gap>)`) Lean's state at the gap is the
  one the move leaves, and with the reference fill in place the "At the
  gap" panel showed the answer: `find-n` in "Epsilon and N" showed 10 and
  `which-n` in "Proving a limit" showed 2 / ε; `choose-split` and
  `either-way` showed the cases their fills make. Now the reference
  fill is never in what the state is read from. `gapPlaces`
  (`web/server/check.ts`) lists where a step might start, nearest
  first: the gap, after each `by`, `=>`, `<;>` and `;` before it on its
  line, the start of its line, the start of each line above set in no
  further (eight at most; none where a bracket open at the place closes
  before the gap). `gapGoals` gives Lean the proof with a marking step
  (`obtain lii_here : True := trivial`) written at a place and, in the
  gap, a `sorry` behind a small proof of `lii_here = lii_here`. If the
  mark is among the facts just after the marking step, a step starts
  there; if Lean has the goal `lii_here = lii_here` inside the gap, the
  gap is in that step or after it in the same block (a proof inside a
  term that closed before the gap, as in `exact ⟨by simp, <gap>⟩`, is a
  step the gap is not in). The first place that passes both gives the
  state shown, for the empty gap and beside every fill. Inside a term
  the marking step does not run, so the state a move leaves (the next
  goal, or the fill's effect) is never shown. One elaboration per place
  tried on an exercise's first view (one more when a place fails the
  second test), remembered after. A fill refused without Lean (brackets, not
  one of the choices) still does not ask Lean. Where no place will do
  the panel says there is nothing to show; when Lean cannot answer an
  empty gap, the check fails as any check does, and is tried again on
  the next. A test holds the nine fill exercises of the lessons to the
  states read off their proofs. Eight independent reviews shaped this (the eighth approved it);
  the first three versions compared states and each showed a wrong
  goal in some layout. What it rests on: where Lean does not read the
  gap (a name, as in `intro <gap>` or `h.<gap>`; `rw [<gap>]`) the
  second test cannot be asked, and in its place a place inside a
  bracket is passed over when a comma lies between it and the gap,
  which a term-mode `match` arm would get past; a place passed over
  can give way to an earlier step of the same block, whose state lacks
  what the steps between added; a move whose later line is set in no
  further than its first, with a step of the same block between them
  in the layout, could get that step's state; `conv` steps
  are not found (the mark is not a `conv` step) and the step around
  them is used; a proof that Lean cannot finish in time with `sorry`
  in the gap fails the check of its empty gap, shows no state beside a
  fill, and costs the time limit on each view.

- Program stepper, recursion on something that shrinks (`lii-0lv.3.1`): a
  `def` by one body may end with `termination_by` and `decreasing_by`, and
  its body may use `let x := …` and `if h : … then … else …`; each call's
  node then shows the measure's value (`hi - lo = 3`), so it is seen going
  down. The finding the bead asked for: Lean will not unfold a definition
  by well-founded recursion by `rfl`, and `decide +kernel` does, resting
  on the same axioms (`propext`, `Quot.sound`; checked on Lean 4 v4.36.0),
  so a program with a `termination_by` has every drawn value, and the
  measure at every call, confirmed by `first | rfl | decide +kernel`
  (`stepperLean`; `rfl` first, so a structural function beside it on a
  type with no `DecidableEq` is still checked); `native_decide` stays
  refused. The `decreasing_by` tactics reach Lean as written and outside
  any brackets, where an indented command is a command, so they must be
  among a few known lines (`omega`, `all_goals omega`, `simp_wf`,
  `decreasing_tactic`, …), not merely pass `escapesIn`. The review found
  more of `program` reaching Lean unread (some on main before): a branch
  no call takes, a case no call matches, or the measure could carry a
  command (`run_cmd …`), and so could a `deriving` line or an attribute.
  Now every name in the program and the property is resolved when it is
  read (parameters, pattern and `let` names, the program's functions and
  constructors, each with its number of arguments), `deriving` takes
  class names only, attributes are `@[simp]` and `@[reducible]` only, and
  a constructor's field types are held to the stepper's types. A third
  review found the stepper and Lean could still read the text apart: a
  `/--/` comment (an open doc comment to Lean), the property's binders
  (written raw), and a Lean keyword as a bound name. So a program or
  property may not contain a block comment; a bound name is a plain
  identifier; the property's types are the stepper's; and the Tutor's word
  filter now reads the property too. A fourth review found tokens that
  begin with a word and run into a symbol (`eval%5`, `ofNat(n)`, one token
  to Lean, a name and a symbol to the stepper), a number run into a name
  (`0x1`), and the proof's statement written from the raw property. Now
  `web/shared/leanwords.ts` holds the tokens of the pinned Lean with
  Mathlib that begin as a name would (871, generated by Lean code kept
  in the same file, which `contentcheck.test.ts` runs and compares with
  the list both ways), and wherever the stepper reads a name, Lean's own
  rule is applied: a token at least as long starting there is refused,
  unless it is one of the few keywords the stepper parses. A number may
  not run into a name, `termination_by structural` is refused, and the
  proof's statement is the property as the stepper read it. A fifth review
  found the same rule missing at the stepper's own symbols outside ASCII
  (`a ≤i a` is Mathlib's `≤i` to Lean; Lean refused the check, so nothing
  was certified), and it is now applied there too. A sixth review found
  the same at ASCII symbols (`![1]` is a Mathlib vector to Lean, `!` and a
  list to the stepper, and Lean accepted a program whose untaken branch
  meant something else) and names with characters Lean does not allow in
  one (`xᶜ`, `fλ`). `leanwords.ts` now holds every token (1154), the lexer
  refuses one longer than the symbol it reads at the same place, and names
  use Lean's own characters (`isIdFirst`, `isIdRest`), which a second test
  checks against Lean over every code point to U+1FFFF. A seventh review
  found `<--`: the stepper took a comment, Lean the token `<-`, and a
  `#eval` hidden after it ran (Lean then reported an error). A `--` that a
  Lean token runs into is now refused, as are an argument written without
  a space (`g(n)`, `xs[0]`, `(x).a`, each read otherwise by Lean) and
  whitespace other than spaces and line breaks. The same `<--` in the
  Tutor's word filter is `lii-0lv.3.14`. An eighth review found Lean
  erroring where the stepper read otherwise, though nothing ran: `def'`
  taken as `def`, Lean's keywords as names (`deriving Repr, theorem`), and
  tabs and lone carriage returns in lines the lexer does not read. The
  first word is now read whole, a declared or derived name may not be a
  Lean keyword, and the raw text may hold only spaces and line breaks. A
  ninth review found no way in; it found `\r\n` refused in a definition of
  several lines (now read as a line break, as Lean does), a few of Lean's
  keywords still taken as variable names (`termination_by`, `Type`; now
  refused as Lean refuses them), and `@[simp]` taken on an `inductive`
  (now only on a `def`). A Gallery example
  (a binary search on a sorted list, by index with a `get` of its own) is
  checked by `contentcheck.test.ts`, with a `decreasing_by` that does not
  prove the decrease refused by Lean. A `termination_by` function needs
  `DecidableEq` on what it returns (ℕ, Bool and lists have it; a program's own
  inductive needs `deriving DecidableEq`).
- No command from inside a proof (`lii-ayu`): after a parse error Lean's
  front end starts a command wherever one parses, however deep inside a
  proof's brackets, even glued to the text before it (`1elab …`, `xelab …`:
  after a failed parse it moves on a character at a time), and runs it
  though the proof fails. So `elab "x" : command => do …` in an exercise
  body, a Tutor's rung-3 line, or a stepper's `proof` ran as this user (an
  `axiom` in a stepper's proof was even accepted with no error, as that
  proof had no brackets). No list of words can say where that happens, so
  Lean is asked first: `#lii_commands` (`lean/LeanIntoIt/Commands.lean`,
  now in HEADER's imports) reads the whole file, given to it as a string,
  with Lean's own `parseCommand` loop, recovery included, and runs none of
  it. `check.ts` refuses a body in which a command starts, and a stepper's
  Lean must parse cleanly (`contentcheck.ts`), before the file itself goes
  to Lean. A body with only a typo still reaches Lean, with its goals. One
  more round to Lean per check (the same document, the library loaded). The
  stepper's proof is also written inside brackets now. The reading is made
  where the theorem is, after the exercise's own definitions, so an `open`
  or notation there is in force for it as it is for Lean (the PR's second
  review: with `open Real`, `rename_i π` hid a quotation's `elab` from a
  reading made before them), a report that stops short counts as none, and
  a syntax quotation in a body is refused. The third review: the reading
  is made at the theorem's own line (a line of the given cannot stand in
  for it) and must start at a command we wrote, and a source whose reading
  was clean is not read again (a bounded set in `check.ts`), so a re-check
  of the same proof costs what it did. A new proof still pays one more
  round, and Lean's reuse of a proof's earlier steps from one check to the
  next is lost, since the reading sits between them (not measured). The
  fourth review: the first-command rule holds for an exercise's reading
  only (a stepper's program may open with a comment). A clean reading is
  remembered only while no Lean worker has been opened since (the fifth
  review: after a crash, a timeout or a restart, perhaps on a rebuilt
  library, the reading is asked again; `LeanServer.opens`). Not covered: a
  lesson's Lean snippets, author content checked as before.
- Nothing hides in a comment (`lii-0lv.3.14`, `lii-0lv.3.13`): `lex`
  (`web/shared/proof.ts`) guesses where a comment or a string starts from
  the character before it, where Lean takes the longest of its tokens, and
  the word checks read only what it left as code. Lean read code where it
  saw a comment in `<--` (the arrow `<-`), `/--/` (a doc comment's body
  starts after `/--`), and, its review found, `<<<--`, `//-`, `\/-`,
  `⟨'"'`, `!'"'`, `x.r"\"`, `⁻¹'"'` and more: each hid a `run_tac` or
  `run_cmd` from `escapesIn` (proof bodies) or `scratchProblems` (the
  Tutor's Lean), and Lean ran each. Decided 2026-12-12: fail closed. Both
  checks search the whole text, comments included, so a misread comment
  hides nothing; `lex` is left for brackets, strings and string braces. The
  cost: a comment that names a refused word (`-- not #eval`) is refused
  with it, and in the Tutor's Lean prose inside a block comment is
  indented. Two other comment readers decide nothing Lean runs and are
  unchanged (`withoutComments` in `contentcheck.ts`, `headerOf` in
  `lsp.ts`). A second review found an older hole beside it: every word
  pattern took a digit, `'` or `.` before a word for part of a name, where
  Lean reads `1run_tac` as `1` then `run_tac` (a body `iterate 1run_tac
  (IO.FS.writeFile …)` wrote a file and was judged solved). A word now
  counts after anything but a letter or `_`. The bracket check, which read
  `lex`'s blanked text, also counts the whole text (a `)` after `<--` is
  live to Lean), so a `)` in a proof's string is refused. Refusals say
  that comments count. A third review: a hex number ends in a letter
  (`0xarun_tac` is `0xa` then `run_tac`; Lean wrote a file), so a word
  after `0x…` counts too; and a `(` in a literal could pay for a hidden
  `)`, so a `(` is counted only outside strings and comments while every
  `)` is (a `-- ` note's own are dropped). Over-refused now: a `)` in a
  string, and a numbered list in a block comment (`/- 1) … -/`). A fourth
  review: `0x_arun_tac` (a hex number with `_`) and `→oby_elab` (Mathlib
  has 126 symbol tokens ending in a letter: `→o`, `⊤_`, `[ZMOD` …) each
  ran IO from a body. No list of what may stand before a word has held,
  so a refused word now counts at the end of any name (`hIO`,
  `alternative :=` are refused; nothing in `content/` was). And `lex`
  missed `⟨'('` as a character literal, so its `(` paid for a live `)`:
  the `(` side of the count now blanks every character literal and raw
  string whatever precedes it. A fifth review: after the Mathlib tokens `]'` and
  `⁻¹'` Lean reads `"` as a string's start where `lex` saw `'"'`, so a `(`
  in that string paid for a live `)` (Lean ran an `elab`; `#lii_commands`
  still refused it). A `(` now counts only where a second, wary reading
  (no character literals, `--` a comment only after a space) has it as
  code too. The cost of refusing words at the end of any name falls
  mostly on the Tutor's Lean: `IsPiSystem`, `stoppedProcess`,
  `alternative`, `List.take_prefix`, `annotation` are refused there. A
  sixth review: Lean reads past the character after `/-` unchecked, so
  `/--/` stays open and `/-/-` nests once, where `lex` scanned from the
  second character; a body closed the theorem's bracket and appended a
  `where`, passing `#lii_commands` too, and was solved. `lex` now reads
  a block comment from its third character (the first commit's fix for
  `lii-0lv.3.13`, needed after all). A seventh review: after the tokens
  `//` and `\/`, the `/-` `lex` sees is not Lean's, whose opener may be
  the next `/-`, inside what a scan from the third character skips
  (`{x // -/-/ ( -/ …}`), so the wary reading scans from the second; a
  `(` counts only where both call it code. An eighth review found four more
  (`⟨'"', " ( "⟩`, `\/---/ (`, `\/-…"-/ ("`, `~r"\"("`): each reading of
  where a string, character or comment starts is a guess at Lean's
  tokenizer, and eight reviews each found it wrong. So the bracket check
  stopped guessing: a proof body may not hold a string, a `/- -/`
  comment or `'('`, except in a note (a `--` at a line's start or after
  a space, which with no string or block comment before it is a comment
  to Lean); a `(` after any `--` on its line is not counted, every `)`
  is. None of the 962 solutions, gap proofs and options in `content/`
  uses one. `lii-2mh` (a Lean-side check) remains the sound fix. A ninth
  review: `html%{…}` (core), `jsx%{…}` and the scoped `<b>…</b>` of
  ProofWidgets read raw text, where `(` and `--` are characters; they
  are refused (`html%`, `jsx%`, `ProofWidgets`), and a note starts only
  after a space (a tab is an error to Lean), not JavaScript's `\s`. A
  tenth review: the forbid list (`forbiddenIn`) still skipped what `lex`
  took for a comment, so `first | rw [<--a] | omega` used a forbidden
  `omega` and was solved; it now skips only the notes (`withoutNotes`).
- The brackets, by Lean (`lii-2mh`): a body that closed the bracket the
  server writes after `by` could add to the theorem (`where …`,
  `<;> …`) without starting a command, so `#lii_commands` missed it, and
  only `escapesIn`'s count stood in the way, which ten reviews of
  `lii-0lv.3.14` found guessing Lean's tokenizer wrong. `#lii_commands`
  now also reports, from Lean's parse, where that bracket closed and where
  the theorem ended; the server (`leftBrackets`, `commandRefusal`)
  refuses a body unless the bracket closes at the server's own `)` with
  nothing after it, or is left open by a parse error inside the body
  (Lean reports that error). Checked with `escapesIn` switched off: the
  reviews' `where` body and `) <;> (skip` were refused by Lean's report
  alone. `escapesIn`'s count stays as the first, quick refusal.
- What runs code without saying so (`lii-nc7`): a survey of Lean, Mathlib
  and the packages for what evaluates a term the proof writes, or reads a
  file, under no refused word. Qq's `by_elabq` and `run_tacq` and
  Mathlib's `eval%` wrote a file from a learner's proof body that passed
  every check, and the theorem was accepted; `config :=` (also `⟨…⟩` and
  `.mk`, compiled by linarith and aesop), `trace`, `include_str`,
  `pi_lower_bound`/`pi_upper_bound`, `from_lrat`, `success_if_fail_with_msg`,
  `plausible` and the `bv_` family ran code too. All are refused in proof
  bodies (`escapesIn`) and in the Tutor's Lean (`scratchProblems`); the
  `run_`/`by_elab`/`bv_` words now also as the start of a longer name;
  `trace`, `inclusion` and `native` stay names only after a name and a
  `.` (`Matrix.trace`, `Set.inclusion`): a `.` alone is Lean's focusing
  dot, and `.trace x` ran, and a name starts with a letter or `_`
  (`iterate 0x2.trace` is a number, the dot and `trace`, and ran). Core's `idbg`, which in the server opens a
  listener on this machine and waits, is refused too. And Insert (`insertable`) offers only
  a block that stands alone and passes every scratch rule, the first-column
  one included: tactic lines appended at the end of the learner's file, in
  the first column, were where Lean's recovery could read commands out of
  them, under the learner's unsandboxed Lean.
- How Level 7 proves a loop (`lii-0lv.3.2`, a decision): no
  verification-condition tool. In the pinned Lean `mvcgen` works under
  `import Mathlib` but shows the learner a deprecation warning (the whole
  `Std.Do` proof mode is deprecated), and `vcgen` works with the `Std.WP`
  bridge but shows an "experimental" warning on every check. A `for` loop
  over a list (`List.range n`, not `[0:n]`, which is `Std.Legacy.Range`
  here) becomes a fold with plain `simp`, and its invariant, stated for any
  starting value, is an induction like Level 2's. An `if` in the body needs
  `← apply_ite`, an early return an induction over `forIn`; `while` and
  `repeat` are out of reach, so Level 7's loops are `for` over a list. A worked exercise (the sum loop,
  `2 * sumTo n = n * (n - 1)`) is solved through the app's real check in
  `web/server/lean.test.ts`; the reasons and what the loop stepper must
  show are on the bead's design.
- The program stepper steps through a loop (`lii-0lv.3.3`), in the form
  `lii-0lv.3.2` decided Level 7 writes: `def f (n : ℕ) : ℕ := Id.run do`,
  `let mut` state, one `for x in <list> do` (a list argument or
  `List.range n`) whose body changes the state one line at a time
  (`x := …`, or a one-line `if … then x := … else y := …`), and a
  `return`. It is read line by line, every line of it, and anything else
  is refused with its reason: `while`, `break`, a `return` inside the loop,
  a nested loop, a second loop, a change to something not `let mut`, a
  variable whose value changes type (Lean would type `let mut s := 0` as a
  Bool given `s := true`, Mathlib's `0`, while the stepper drew a number),
  or more than 40 passes; and, from the PR's review, a dotted loop name
  (Lean reads `def Foo.f`'s body inside `Foo`, where `c` may be `Foo.c`,
  while the stepper and its auxiliary loop read it at the top: the drawn
  states were wrong and still passed), anything but `Id.run do` after the
  `:=`, a call that runs the loop twice, a comparison of two types (`s =
  true` makes `s := 0` a Bool to Lean, anywhere in a program), an
  invariant whose types are not the state's, and names starting `lii_`
  or `_lii_` (the Lean the stepper writes uses them). `for _ in` is read. The loop's call is a node of kind "loop" and
  each pass one of kind "pass", walked as calls are; the widget shows the
  program with the step's lines lit, a table of the state after each pass
  so far (a row picked shows it), and, for one variable and one change,
  the fold the loop is. With the new `invariant` parameter (its variables
  the arguments, the passes done k, then the state; its own parameter
  because they are not the function's arguments alone), a statement
  checked before the first pass and after every pass, marked where it
  fails, with whether that pass kept it. Lean confirms all of it in
  check:content (`stepperLean`): the call's value; every state, as an
  auxiliary copy of the loop (written out from what was parsed, not from
  the program's text) run over the list's first k elements; the fold at
  every state; the invariant, or its negation, at every state. The
  evaluator's word alone: the sentences under the table (which variables
  a pass changed, whether a pass "kept" the invariant), and that the
  auxiliary loop is the program's own loop, which the program's final
  value, checked by Lean, ties to it: the states are Lean's only as far
  as the stepper reads the program as Lean does, which is why every way
  found of reading it differently is refused. And the copies are held to
  the program's types: each keeps the program's `return` at its declared
  type, its type is checked exactly (Lean coerces a Bool to ℕ in a
  comparison, not one function type to another), and a second copy gives
  the elements the loop was given, and no more (the list's first n + 1
  are the n drawn). A variable that stays `[]`, whose values never show
  its type, is held to the type the invariant gives it; with no invariant
  its type is left to Lean, which cannot change a drawn `[]`. Lists of
  lists are written as Lean writes the type. That closes the second review's cases
  (Lean typing a variable as a Bool from a branch never taken or from the
  `return`, Mathlib's `2 : Bool` then matching a drawn 2; a dotted name
  whose first part is a local, which Lean reads as field notation, is
  refused). No induction `proof` beside a loop
  (refused, with the reason: prove the invariant in an exercise), and a
  loop is stepped through on its own, not among drawn calls. A sixth
  Gallery example: the sum loop with its invariant. Checked in the
  Gallery at desktop width and 390 px, with no console errors.
- "What a specification leaves out" (`lii-0lv.3.4`,
  `programs-7-specifications`), the first Level 7 lesson (the level stayed
  an outline until `lii-0lv.3.12`, below). `Sorted` is the lesson's own
  three-case definition (the next lesson uses Mathlib's). `emptySort`,
  which returns `[]`, is proved sorted for every input, and an
  `informal-formal` sets that two-line proof beside its sentence.
  `usort`, an insertion sort that keeps one copy of each number, is run
  on a list, its answer proved sorted, and one list (`[1, 1]`) tells it
  apart from `isort`. A true-or-false ("every function whose output is
  always sorted gives [n] back") is refuted with `witness: proof`: the
  learner names the wrong function. Then the length repair rules out
  `emptySort`; a `read` on a specification that `usort` meets (sorted,
  and `x ∈ usort xs ↔ x ∈ xs`); a `flaw` in an argument that same
  elements make a sort. The permutation is named, and defined next
  lesson. 8 exercises; check:content: 8 solutions, 3 snippets, no
  problems, no Listen gaps. Seen in the real app with Level 7 opened in
  the browser only (the page's replies rewritten, no attempt or level
  open written): every section and widget renders, and each exercise
  was solved by hand (Lean accepted every proof and the counterexample),
  at 1280 px and 390 px with no console errors.
- "Sorted, and the same elements" (`lii-0lv.3.5`,
  `programs-7-sorted-permutation`). The level's definitions are its own
  (decided here, recorded on the epic `lii-0lv.3`): `sorted : List ℕ →
  Bool` by three cases, `count n`, and `same xs ys := ∀ n, count n xs =
  count n ys`. With Mathlib's `List.Pairwise`/`List.Perm`, the next
  lesson's two facts about insertion are each one library lemma; with
  these, each is a short induction (both tried in Lean), and the stepper
  runs `sorted` and `count`. Mathlib's names (`List.SortedLE`,
  `List.Perm`, `List.perm_iff_count`) are given in the prose. Two
  program steppers (`sorted [1, 3, 2, 4]`, stopping at the first pair out
  of order; `count 2 [2, 1, 2]`); sorted and not sorted by `decide`; two
  lists with the same elements by `split_ifs <;> omega`, and `[1, 1]`
  against `[1]` (the copy `usort` dropped); a one-element list is sorted,
  the tail of a sorted list is sorted; `same` reflexive, symmetric and
  transitive (with `simp` forbidden, which does each in one line); a
  true-or-false (two sorted lists need not have the same elements); a
  `match` of the two halves for `isort`. The last lesson's line that this
  one would use Mathlib's definition now says it names Mathlib's.
  11 exercises; check:content: 11 solutions, 3 snippets, 2 program
  steppers, no problems, no Listen gaps. Seen in the real app as the
  last lesson was (Level 7 opened in the browser only, nothing written):
  every section and both steppers render, each exercise solved by hand,
  1280 px and 390 px, no console errors.
- "Insertion sort, proved" (`lii-0lv.3.6`, `programs-7-insertion-sort`).
  `ins` and `isort` on the last lesson's `sorted`, `count` and `same`.
  Level 7's three moves are taught here in typed proofs: **unfold** (a
  `predict` on what it leaves: the `if` stays), **split** (insertion in
  front, with `simp`, `norm_num`, `split_ifs` and the library's lemmas
  about `if` forbidden, which each do it in one line; `exact ite_eq_left
  h` stays open, since `split` itself uses that lemma), and **simp_all** (in the helper, where it simplifies the
  goal and the sorted fact together). Insert keeps every element
  (`count n (ins a xs) = count n (a :: xs)`, induction, split, then
  `split_ifs <;> omega`), with an `informal-formal` beside it. A
  true-or-false shows that `ins` keeps only a sorted list sorted (0 into
  2, 1). Insert keeps a sorted list sorted goes through a lemma found by
  need, as in Level 2: with the element before carried in the statement
  (`b ≤ a → sorted (b :: xs) → sorted (b :: ins a xs)`), after which
  `ins_sorted` takes no induction. Then the sort: sorted, and the same
  elements, each an induction on one fact about `ins` (given to those
  exercises with its proof). Two program steppers: `isort [3, 1, 2]`
  following `isort` and `ins`, and `ins 3 [1, 2, 4]` with the property
  that insertion adds one element (through a `len` of its own; the stepper
  does not run `List.length`) and its proof beside the tree. Mathlib's
  `List.insertionSort`, `List.sortedLE_insertionSort` and
  `List.perm_insertionSort` are named in the prose. 9 exercises;
  check:content: 9 solutions, 2 snippets, 2 program steppers, no
  problems, no Listen gaps. Seen in the real app as the last lesson was
  (Level 7 opened in the browser only, nothing written): every section,
  both steppers and the informal-formal render, each exercise solved by
  hand, 1280 px and 390 px, no console errors.
- "Why it stops" (`lii-0lv.3.7`, `programs-7-termination`). Why Lean
  asks (`bad n = bad n + 1` would prove 0 = 1; its real refusal shown in
  a text fence), structural recursion, then `halvings` (how often n halves
  before it is below 2) with `termination_by n` and `decreasing_by omega`,
  and a program stepper showing the measure at each call (13, 6, 3, 1).
  The obligations as plain inequalities by **omega**: `n / 2 < n` under the
  guard, a true-or-false that it fails without one (0), and binary
  search's `hi - (mid + 1) < hi - lo` ahead of the next lesson. A
  definition by `termination_by` is not computed by `rfl` or `decide`
  (tried): **simp** with its name, and **rw** for one step (unfold
  would rewrite both sides). `2 ^ halvings n ≤ n` by strong induction. The
  3n + 1 problem: Lean's real message for `steps` in a text fence, a
  `partial def` that runs and proves nothing (`rfl`, `decide`, `unfold`
  and `simp` all fail on `collatz 1 = 0`, tried), and the fuel pattern,
  with a stepper on `stepsF 10 6` and a true-or-false that too little fuel
  gives a wrong count (3). 8 exercises; check:content: 8 solutions, 3
  snippets, 2 program steppers, no problems, no Listen gaps. Seen in the
  real app as the last lessons were (Level 7 opened in the browser only,
  nothing written): every section and both steppers render, each
  exercise solved by hand, 1280 px and 390 px, no console errors.
- "Binary search" (`lii-0lv.3.8`, `programs-7-binary-search`). `bsearch`
  on a function from positions to values (`termination_by hi - lo`), and
  a program stepper on a list (`search [1, 3, 5, …, 15] 11 0 8`, the two
  ends at each call); **simp** runs it (plain `rfl` and `decide` do not,
  tried). The specification said exactly (the first position from lo on
  at least t, or hi when there is none before hi), the invariant on a
  `number-line` (lo = 5, hi = 6), and a `read` on the "large enough" half
  alone, which a search returning hi would meet.
  The off-by-one (going right to mid, not mid + 1): Lean's real refusal in
  a text fence, and a true-or-false that its obligation is false (0, 1).
  The proofs use the induction Lean makes for the function
  (**fun_induction**, one case per branch): the result is at least lo, at
  most hi, and large enough if before hi, each typed; everything before
  it is too small (with the values never going down) as a `fill` with
  options, Lean refusing the three wrong ones. 7 exercises; check:content:
  7 solutions, 1 snippet, 1 program stepper, no problems, no Listen gaps.
  Seen in the real app as the last lessons were (Level 7 opened in the
  browser only, nothing written): every section and both widgets render,
  each exercise solved by hand, 1280 px and 390 px, no console errors.
- "Trees and structural induction" (`lii-0lv.3.9`, `programs-7-trees`).
  `BTree` (leaf, or a node with a value and two subtrees) in the given,
  with `size`, `leaves`, `mirror`, and `vals` (the values left to right,
  through Level 2's `app`; `rev` too). Two examples by `rfl`; a `read` on
  the tree's induction principle (two hypotheses for a node, set against
  misreadings, one of them that nodes over two leaves are enough) in place of the brief's `predict`, since
  `induction t` alone prints inaccessible names (`a✝²`, `a_ih✝¹`); a
  program stepper on `mirror` of a three-node tree with `size (mirror t) =
  size t` and its proof beside it. Proved by induction with `ihl` and
  `ihr`: mirroring keeps the size, mirroring twice gives the tree back,
  one more leaf than nodes, and mirroring reverses the values (Level 2's
  `rev_app` and `app_assoc` given with their proofs). A true-or-false
  that a tree need not be its own mirror. A one-line `induction t <;>
  simp_all …` closes the four inductions (tried) and is left open: it is
  still the induction, using both hypotheses. 8 exercises; check:content:
  8 solutions, 5 snippets, 1 program stepper, no problems, no Listen
  gaps. Seen in the real app as the last lessons were (Level 7 opened in
  the browser only, nothing written): every section and the stepper
  render, each exercise solved by hand, 1280 px and 390 px, no console
  errors.
- "Loops and invariants" (`lii-0lv.3.10`, `programs-7-loops`), as
  `lii-0lv.3.2` decided: no verification-condition tool, the loop a fold
  and its invariant an induction. `sumTo` (a `let mut` total over
  `List.range n`) with a program stepper checking the invariant 2s =
  k(k − 1) before the first pass and after each; the loop made a fold by
  `simp [sumTo]`, and shown equal to the recursive `sumRec`. The three
  obligations as exercises: one pass keeps the invariant (arithmetic,
  splitting k for ℕ's subtraction), the induction on the passes with that
  step given, and the specification from the fold and the invariant; an
  `informal-formal` on the induction. A true-or-false (2s = k² holds at
  the start and is lost at the first pass) and a `flaw` (s ≥ 0 is kept by
  every pass and proves nothing). A second loop, `fibLoop`, two variables
  changed at once by `(a, b) := (b, a + b)`: the invariant a = fib k is
  true but not provable from itself (Lean's goal shown, in a text block),
  and the stronger (a, b) = (fib k, fib (k + 1)) is proved. The stepper
  is not shown on `fibLoop`: it reads one variable changed per line, not
  a pair. A one-line `induction k <;> simp_all […]` closes the Fibonacci
  invariant (tried) and is left open, as in the earlier lessons. 10
  exercises; check:content: 10 solutions, 4 snippets, 1 program stepper,
  no problems, no Listen gaps. The warning on this lesson in
  `content/curriculum.yaml` now records the decision.
- "What verified means" (`lii-0lv.3.11`, `programs-7-what-verified-means`),
  the last Level 7 lesson. What the level's proofs bought: these
  definitions meet these specifications, in Lean's model. A `read` on the
  insertion sort's theorem (set against misreadings about dropped
  repeats, running time, and a compiled program). Three places the
  promise stops, each with exercises: the specification (back to the
  first lesson's `emptySort`); the model, checked by Lean (`n < n + 1` on
  ℕ by `omega`; `(255 : UInt8) + 1 = 0` by `decide`; a true-or-false that
  `x < x + 1` fails on `UInt8` at 255; one that `a - b + b = a` fails on
  ℕ at 0, 1; the 8-bit addition stated by `UInt8.toNat_add`); and what
  runs (a `flaw`: a C rewrite on 64-bit numbers does not inherit the
  theorem). A paragraph on CompCert and seL4, each fact taken from its
  authors' own pages (compcert.org's page on motivations, sel4.systems'
  FAQ and its page on the proof's assumptions), read on 2026-12-16 and linked
  since `lii-g7l`. It points forward to Level 8's
  `logic-8-trust` for the kernel and the axioms. 7 exercises;
  check:content: 7 solutions, 3 wrong options, no problems, no Listen
  gaps.

- Level 7 opened (`lii-0lv.3.12`): `content/curriculum.yaml` drops its
  `status: outline`, so it opens when enough of Level 6 is mastered, its
  proofs count towards mastery and review, and placement covers it. Its
  moves are `unfold`, `split`, `simp_all` as planned, and `split_ifs`,
  which "Sorted, and the same elements" teaches and "Insertion sort,
  proved" uses again (from the PR's review). Each has a sentence and a Lab
  example Lean accepts (`web/shared/lab.ts`); the editor offers and
  colours them, and `fun_induction` too. That one is not a level move:
  "Binary search" teaches it and no later lesson uses it; the loops
  lesson needed no tactic of its own (`lii-0lv.3.2`'s decision). Opening
  the level loosens no earlier exercise: a board's moves are those of its
  own level and the ones before, and Level 7's proofs are typed. PRD,
  README and CONTENT.md say Levels 0 to 7 are written and no longer say
  no lesson uses the program stepper; the PRD's Level 7 paragraph says
  what was written (loops by a fold and an induction). Tests that used
  Level 7 as their outline now use Level 8 (`blueprints`); when Level 8
  opens they need a fixture. Plain words for each move's commonest
  failure, from the pinned Lean's messages: `simp_all` with nothing to
  simplify; `split` with no `if` it can split (inside a definition:
  unfold it; under a `∀`: intro first; in a `fun`: not at all), and
  `split at h`; `unfold` of a name not there, and of one that is there
  with no definition to open (a `partial def` such as "Why it stops"'s
  `collatz`). check:content `--gaps` lists no Level 7 concept without an
  exercise and no Level 7 move without a use. Seen in the real app: the
  Path shows Level 7 written and locked behind Level 6, the Moves page and
  the Lab list the new moves, and each Lab example runs with no error; all
  48 typed Level 7 proofs were solved again in the opened level through the
  app (attempts not recorded), and the reading exercises each in their own
  lesson's PR. Placement asks Level 7 its quickest exercises (one-line
  `decide`, `rfl`, `omega` or `simp`, and a fill), none slow to type.
- Widget `blueprint-graph` (`lii-0lv.4.1`), for Level 8's "Blueprints": a
  long proof cut into lemmas, each with arrows to the lemmas and
  definitions it uses, drawn in layers so every arrow points down (the
  theorem at the top, arrows that skip a layer routed through its gaps),
  with few crossings. Each node is proved (green), ready (everything it
  uses is proved, so it can be started now; picked out and listed under
  the graph) or stated (dashed); definitions are settled and never proved.
  The first version does all three ways of growing: a node may name one
  of the lesson's `prove` exercises and turns proved only when that is
  solved (the solved map Lean's verdicts fill); the author may give nodes
  as proved; and the learner may mark a ready node proved to explore the
  order (never one tied to an exercise), and clear the marks. A mark is
  drawn and named as marked, not proved (green outline, no fill; the
  summary counts marks apart and turns green only when nothing is
  marked), and stands only while everything under it is settled, so
  unmarking a lemma takes down the marks above it. Selecting a
  node (click or keyboard) shows what it states (or its exercise's
  `says`), why it is in its state, what it uses and is used by, and what
  a proved node still rests on. Refused with a message the author can
  act on: a circle (named node by node), an arrow to an unknown node, a
  duplicate id, a second node nothing uses (one theorem only, so it is
  alone at the top), a definition nothing uses, a definition resting on a lemma, a node both given and
  tied to an exercise, more than 12 nodes or 4 to a layer, a label over
  16 characters; in a lesson, an exercise that is not the lesson's or not
  a proof. Pure logic in `web/shared/blueprint.ts` with tests; two Gallery
  examples (Euclid's proof, and "Loops and invariants" as a blueprint
  tied to its exercises). Removed from Level 8's `new_widgets`, so no
  level lists a widget still to build. Seen in the real app's Gallery at
  1280 px and 390 px (no page overflow), by keyboard, with no console
  errors; the tied example's nodes turned green with solved exercises
  supplied in the browser only (nothing written).

- "Blueprints" (`lii-0lv.4.3`, `lean-8-blueprints`), the first Level 8
  lesson written (the level stayed an outline until `lii-0lv.4.7`, below). A long proof cut into definitions and lemmas with what each
  uses. Euclid's "no largest prime" is cut into a definition, a lemma
  Mathlib already has (given as proved), and four typed proofs: a number
  dividing a and a + 1 is 1; every k from 1 to n divides n!; a prime
  factor of n! + 1 is bigger than n (from the two before, carried in its
  `given`; `dvd_factorial` forbidden); and the theorem, assembled from
  the lemmas by name. Mathlib proves that one under many names, so it has
  a `theorems` allow-list (`Nat.factorial_pos` and what `omega` reports):
  with a forbid pattern over every theorem with "rime" in its name:
  nine library routes to it were tried and are refused (one through ℤ,
  found in review), while the arithmetic may be done by `omega` or
  `linarith`.
  `blueprint-graph` is used twice: a lettered graph to read, with marks,
  and Euclid's blueprint, each node turning green as its exercise is
  solved. Two `flaw`
  exercises on the lettered graph, each saying the graph in its own
  words so it stands alone in Review (which node is ready; what the
  theorem rests on all the way down) and a `read` of the theorem with its lemmas
  as hypotheses. A stated node is shown as a statement with a `sorry`
  under it, in a `text` fence; that Lean warns, and that the axiom
  report of anything above it lists `sorryAx`, was checked in the pinned
  Lean. A section on real blueprints (Patrick Massot's tool and its key;
  sphere eversion; the Liquid Tensor Experiment; the Polynomial
  Freiman–Ruzsa project), each fact quoted from the project's own pages,
  read on 2026-12-21 and linked since `lii-g7l`. 7 exercises; check:content: 7 solutions, 2 wrong options,
  1 snippet, 3 library names, no problems, no Listen gaps. Seen in the
  real app with Level 8 opened in the browser only (the page's replies
  rewritten, and checks sent without `record`, so no attempt or level
  open was written): every section and both widgets render, and
  each exercise was solved by hand (Lean accepted the four proofs and
  refused `omega`, a `sorry`, and the shortcuts tried), at 1280 px
  and 390 px with no page overflow and no console errors.

- "How Mathlib is built" (`lii-0lv.4.2`, `lean-8-mathlib`), the first
  lesson of Level 8 in order. Names
  (conclusion, then "of" and the hypotheses in order), generality (reading
  the brackets of `le_antisymm`, then using it on sets), where files live,
  the searches (`exact?`, `apply?`, `rw?`, `#check`; the documentation,
  Loogle and LeanSearch outside), and how a lemma gets in. 7 exercises: a
  `match` of five names to statements, two proofs held by `theorems` to
  the one lemma to find, two to look up with a search, a `read` of
  `le_antisymm`, a `flaw` on proposing a lemma. Every outside address was
  opened, and the naming, contributing and review guides read, on
  2026-12-22; they are links since `lii-g7l`.

- "Reading a statement you cannot yet prove" (`lii-0lv.4.4`,
  `lean-8-reading-statements`): a statement is its hypotheses, its
  conclusion and its definitions. Mathlib's `FermatLastTheorem` followed
  down its three definitions and shown by `rfl` to be the full statement;
  `informal-formal` on a proof whose sentences say what each hypothesis is
  for; then five ways a statement says something other than its title, each
  with an exercise Lean settles: hypotheses that cannot all hold (the learner
  proves Fermat's Last Theorem from an even prime above 2), division on ℕ
  (a `truefalse`), one N for every ε, a "prime" that admits 1, and a
  `twin_primes` whose second prime can always be 2. A `flaw` and a `read`
  set a title against a statement. How two real projects help their readers
  check the statement is quoted from their own pages, read on 2026-12-22.
  9 exercises.

- "Automation and AI provers" (`lii-0lv.4.5`, `lean-8-automation`):
  deciding against searching (`omega`, by its own documentation "not yet a
  full decision procedure", is said to be in between), `apply?` over the
  library, `aesop` by rules, and an AI prover as something that proposes
  while Lean checks, with the Tutor's checked last hint as the example. No
  AI system or result is named. The learner proves an equation of sets with
  `aesop`, sees it stop on a true inclusion (`proof-state` before and
  after) that one `intro` puts within its reach, and proves by induction a
  goal neither `aesop` nor `exact?` finds. A `flaw` on what a tactic's failure shows, and a
  `fill` with four proposed proofs, one an invented theorem name, of which
  Lean accepts one. 6 exercises.

- "What a formal proof establishes" (`lii-0lv.4.6`, `logic-8-trust`), the
  last lesson in the course's order, so every planned lesson is written.
  The kernel; the three standard axioms in plain words, with
  `#print axioms`; what this app asks of a proof beyond that (`judge` in
  `web/shared/proof.ts`, and the replay); and where a mistake can still
  hide: an added axiom, a definition, the statement, the compiler
  (`native_decide`), the kernel itself. The learner uses `propext`, proves
  2 + 2 = 5 from one false fact (a hypothesis; the `axiom` spelling is
  shown in a `text` fence), proves every set "bounded" by a definition with
  its quantifiers the wrong way round, and sees the app refuse
  `native_decide`. A `flaw` on four axiom reports and a `read` of a theorem
  whose hypothesis is Goldbach's conjecture. Sources read on 2026-12-22.
  6 exercises.

- Level 8 opened (`lii-0lv.4.7`), so Levels 0 to 8 are written and no level
  is an outline: it opens when enough of Level 7 is mastered. Its moves are
  `apply?` and `aesop`, as planned, each with a sentence and a Lab example
  Lean accepts. The `status: outline` feature stays for a level added
  later; the tests that used Level 8 as their outline now make one. Plain
  words for `aesop` making no progress. An `apply?` that finishes nothing
  proposes hundreds of lines and reports no error, and a typed proof said
  "Lean suggests" of the first, whatever it was: it now prefers a line that
  finishes the goal, and says so when there is none. `--gaps` no longer
  lists a search (`exact?`, `apply?`) as a move without a use: a finished
  solution holds the line it found instead. One gap remains, from Level 1:
  no exercise tests `proofs-as-terms` (`lii-52b`). PRD, README and
  CONTENT.md say Levels 0 to 8 are written. Seen in the real app: the Path
  shows Level 8 written and locked behind Level 7, the Moves page and the
  Lab list both moves, and each Lab example runs with no error. Every Level
  8 exercise was solved again in its lesson (the lock lifted in the browser
  only; attempts not recorded). Placement asks Level 8 five questions, each
  with a one-line answer.

- Switching `omega` off now switches off what does its work under another
  name (`lii-5wv`): `lia`, `cutsat`, `fin_omega`, `valid`, and helpers Lean
  keeps for termination and array bounds. Switching `grind` off takes
  `membership`, `closedness`, `compactness`, `sym`, `grobner` and `vcgen`
  with it, and `∎`, which is `try?`, is off wherever anything is. The rule
  is in `forbiddenIn`, so the 27 exercises that forbid `omega`, and any
  written later, need not list them; the Tutor is told the names that go
  with each.

- Every concept a lesson teaches now has an exercise (`lii-52b`). In
  "Reading a goal, and proofs as things" the seven exercises that write a
  term counted for `goal-state`; they count for `proofs-as-terms` now, and
  four new ones ask what Lean prints after a move: a new fact, two goals,
  the first of two goals closed, and none left.
  `check:content -- --gaps` lists no concept without an exercise.

- "Which numbers?" says `x / 0` is 0 in the four kinds it lists (ℕ, ℤ, ℚ
  and ℝ), no longer "in every kind of number" (`lii-ta5`): in Mathlib's
  `ENNReal`, `1 / 0` is ⊤. It also says that unmarked numerals with a
  decimal point among them are `Float`, not natural numbers, and that only
  some theorems about division ask for a fact ruling out 0.

- Four more ways round a forbid list are closed (`lii-by2`). Switching
  `simp` off takes `decreasing_with` and Lean's other termination and bounds
  helpers with it; switching `ring` off takes `module`, `group`, `algebra`,
  `field`, `abel` and the like. `omega` is also refused where Lean ran it
  unasked (to check the index in `xs[i]`, to fill in a library function's
  argument, or to see that a `let rec` ends), read off the theorems the
  finished proof refers to, and so is `lia` where `grind` is off too
  (`ranUnnamed`). Accepted on purpose: `simp` and `trivial` run that way,
  which nothing in the finished proof tells apart from what is allowed.

- `aesop` is refused where Lean ran it unasked, if the exercise forbids it
  (`lii-h63`): some library definitions fill in an argument a proof leaves out
  that way (`SimpleGraph`, a category's laws), which gave a proof of `Q ∧ P`
  with no forbidden word in it. The finished proof does not show it, so a
  linter reads Lean's record of the tactics it ran (`lean/LeanIntoIt/Ran.lean`)
  and the server requires its report. Lean keeps no record of what runs before
  `says` or as a `simp`'s `disch := …`, so those are switched off with `aesop`.
  A list may let one of those words through (`+disch`) and the check for an
  unasked `aesop` stays on (`lii-czz`).
  Accepted on purpose: `aesop` inside a `positivity`, named or run by Lean.
  An `aesop` in an attempt the proof gave up (`first`, `try`) still counts.

- Switching `aesop` off now switches off the Mathlib tactics that run it
  with rules of their own (`lii-dur`): `bound`, `cat_disch`, `continuity`,
  `measurability`, `cfc_tac`, `cfc_zero_tac`, `cfc_cont_tac`, `finiteness`,
  `arith_mult` and `restrict_tac`. Of the proof exercises that forbid
  `aesop`, 93 left `bound` allowed, and it solved 18 of those by itself.
  `hint`, which tries every tactic it knows, is off wherever anything is,
  like `try?`: it solved 14 of the 16 proof exercises that forbade `aesop`
  and not `hint`. The Tutor is told that these searches are off too. The
  exercise that teaches `continuity` lets it through by name.

- `push_neg`, which the pinned Mathlib deprecates, is gone from the Famous
  Proof that used it ("There are infinitely many primes"), where Lean
  warned about it (`lii-198`); a test holds every Famous Proof to no
  deprecated name. "Now type one" and "P or not P" in "Not" forbade `push_neg`
  but not `push`, and `push Not` did most of the first by itself. Forbidding
  either now forbids both, and `pull`, `by_contra!`, `by_cases!`,
  `contrapose!` and `wlog!`, which run `push` or undo it (`by_contra!`
  alone did most of "P or not P").

- Level 1's typed proofs can no longer be done by one common automatic
  tactic (`lii-fh4`). Their lists forbade `tauto` and `simp` but not `lia` or
  `norm_num`: one or the other, alone, solved eight of the nine in the logic
  lessons, the true-or-false one in "Truth tables", and all seven in "Reading
  a goal, and proofs as things". The lists now forbid `omega` (and so `lia`),
  `norm_num`, `simpa` and `solve_by_elim`, and those of the last lesson the
  casting tactics, which run `simp` too, and a few more. "There exists" is as it was:
  `norm_num` is part of its proof, and no tactic tried solved it alone. The
  two in "Not, and contradiction" also limit the library theorems used, since
  many (`or_imp`, `dec_em`) are the answer under another name.

- "Reading a goal, and proofs as things" accepts `h.right`, `And.right h`
  and `And.intro hP hQ` (`lii-dj1`), the proofs it teaches under their other
  names: they were refused because its list forbids the tactics `right`,
  `left` and `intro`. After a dot that belongs to a term the three words are
  let through; after a bullet, which runs the tactic (`skip;.intro h`), they
  are still refused.
- The proof map no longer ticks a line that left its goal assumed
  (`lii-0lv.4.8`): an `apply?` that found no finished line, or a `sorry`.
  Lean shows no goal after either and warns only about the whole statement,
  so the server marks the line (`assumedLines`, `web/server/check.ts`), and
  its goal, those of the steps it is written inside, and those above them
  stay unfinished. In the Playground and the Lab the green "No goals at this
  line" is kept for a file with no error and no warning of a `sorry`.
- The proof map no longer ticks a proof Lean refused (`lii-2zt`): an error on
  a later line of a step, or on a case's own line (`| inr b => exact foo`),
  was left out of the map. Refused lines are now sent marked (`proofMapOf`,
  `web/server/check.ts`): the statement stays unfinished, and so does the
  goal of the step the error is inside of. A goal left after a
  `have … := by` whose own line failed is drawn, open.
- The proof map draws three kinds of proof it left open or misplaced: a `calc`
  whose steps are all on the lines under it (`lii-3i3`), with the goals its
  `:= by` steps open; the blocks of `case inl a =>` and `next a =>`, whose goal
  Lean gives a new id when the line names something in it (`lii-vfa`); and a
  second `|` case after one over several lines, which was drawn under the first
  (`lii-ej3`). A `calc` that fails inside a `try` or a `first` draws nothing, and
  the goals Lean says are left when the proof ends are sent with the map, so
  an error Lean puts on the statement keeps that unfinished too.
- No lesson scrolls sideways on a phone (`lii-ud1`), at 390 or 320 px. What
  widened four of them was a long Lean name or file path in the prose, which
  now breaks. A match exercise's drop-down fits its card, and the statement
  chosen is written out in full under it, since a closed one cuts it short.
- The word Listen mode is saying shows in a key-idea box too (`lii-19o`): it is
  marked in the solid accent, where it was the colour of the box.
- The Ask the Tutor button sits above Listen mode's play controls (`lii-ovh`),
  which it covered on a phone, and clear of a page's last link.
- Listen mode says an interval in brackets as an interval (`lii-hns`): [0, 1) in
  running text is "the interval from 0 up to but not including 1", where it was
  "the list 0, 1". `--gaps` lists a square bracket that may be read wrongly.
  No lesson writes either today; the Tutor's replies can.
- A move that fails with another move's message gets its own plain words
  (`lii-0lv.1.10`): `explain` is told the place Lean pointed to. `rify` with
  nothing to do no longer reads as `simp`, nor `choose` without `using` as
  `intro`; `filter_upwards` says what is wrong with the fact it was given, and
  an error that only follows from a refused fact there says so.
- `aesop?` in a typed proof shows its whole script, spaced as it is to be
  written (`lii-0lr`), in brackets where it shares a line; one that stops at
  `sorry` is called unfinished, and after `<;>`, where goals need different
  steps, it says so. With several lines, the search's line is named.
- The proof map of a proof Lean accepts shows every goal done (`lii-jw1`),
  also where its lines do not show how: one block for two cases, a `calc`
  inside a `rw`. A line that turns to another goal (`on_goal 2 =>`,
  `swap; …`) ticks that one (`lii-acs`), and what a failed `try` or `first`
  drew is taken back once Lean shows its goal again. A proof so far that
  ends in a `have … := by …` leaves its goal unticked. A goal goes on under
  the line that worked on it (`lii-hr3`), also where the `by` is in a bracket
  closed further down or two goals wait at once, and a case left unfinished
  does not cost a proved goal that reads the same its tick, unless the case
  leaves more goals like it.

`docs/hero.png` (1600×900, generated from `docs/hero-image-prompt.md`) is
in the repo (`lii-2zf.5`).

- Links in lesson prose (`lii-g7l`): `[words](https://address)` to pages
  outside the app, in a new tab, said in Listen mode as its words. One rule
  (`web/shared/links.ts`) for the loader, which refuses a bad one, and the
  page, which shows it as plain text: http(s) only, never this machine, its
  network or the tailnet, no port and no user name. The Tutor may write
  links in lessons (decided 2026-12-29) under the same rule, and is told to
  use only addresses the learner gave it or the repository has, since it
  cannot open a page; nothing checks that it did. Its replies in the drawer
  are drawn by the same code, so a link in one works too. The sources named in
  `programs-7-what-verified-means`, `lean-8-mathlib`, `lean-8-blueprints`,
  `lean-8-reading-statements` and `logic-8-trust` are links now, each
  address opened on 2026-12-29 (`lean-8-automation` names none).

- `npm test` leaves out the two sweeps of the whole course (every reference
  solution, every board solution replayed as clicks: about 7 of its 13
  minutes) and ends by saying whether the branch changes anything that calls
  for them (`scripts/sweeps.mjs`); `npm run test:full` runs them after the
  rest (`lii-web`). The solutions are one test a level: as one test they had
  grown past the 300 s a test is given.

## Remaining

No open beads. Every level is written.
