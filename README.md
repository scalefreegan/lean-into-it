<h1 align="center">Lean Into It</h1>

<p align="center"><b>A visual app for learning mathematical proof and formal verification with Lean 4.</b></p>
<p align="center">Logic, induction, algebra and verified programs. Every idea is shown, built by hand, and checked by a real proof assistant.</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite">
  <img src="https://img.shields.io/badge/Lean-4-2b6cb0?style=flat-square" alt="Lean 4">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue?style=flat-square" alt="AGPL-3.0 license"></a>
  <img src="https://img.shields.io/badge/status-early%20WIP-orange?style=flat-square" alt="Status: early WIP">
</p>

<p align="center">
  <img src="docs/hero.png" alt="Lean Into It: hypothesis cards flowing through moves into a goal card that closes" width="800">
  <br>
  <sub><i>Facts in, moves applied, goal closed, and Lean agrees.</i></sub>
</p>

## Features

Everything planned for the first version is built, and all nine levels of the curriculum, 0 to 8, are written. [`docs/STATUS.md`](docs/STATUS.md) is the full record.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/proof-board.png" alt="The proof board: hypothesis cards, a goal card and a palette of moves" width="100%">
      <br><sub><i>The proof board: click a move, watch the goal change.</i></sub>
      <h3>Click-to-prove proof board</h3>
      <p>Hypotheses and the goal are cards, and moves are buttons. Each click writes one line of real Lean, shown under the board as it grows, and Lean reports the new goal.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/typed-proof.png" alt="A typed Lean proof with the live goal panel beside it" width="100%">
      <br><sub><i>A typed proof, part way: the goal at the caret beside it, and an underline where Lean points.</i></sub>
      <h3>Typed Lean with a live goal panel</h3>
      <p>An editor with Lean's colours, completion and errors underlined where Lean points, and the current hypotheses and goals next to it, updated as you type. Exercises are graded by Lean: an error or a <code>sorry</code> fails, and nothing else decides.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/guided-path.png" alt="The Path page: Level 0 done and folded, Level 1 open with its lessons" width="100%">
      <br><sub><i>The Path: nine levels, from what a proof is to how large formalisations are built.</i></sub>
      <h3>A guided path</h3>
      <p>Levels 0 to 8 in four linked tracks: logic and proof, a maths refresher towards calculus, Lean itself, and verified programs. All nine levels are written. A level opens when enough of the one before it is mastered, a placement check lets you skip what you know, and what you have learned comes back for review.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/playground.png" alt="The Playground: a Lean editor with the goal panel and messages beside it" width="100%">
      <br><sub><i>The Playground: Lean and Mathlib, nothing scored.</i></sub>
      <h3>Playground</h3>
      <p>A Lean file of your own with all of Mathlib behind it and the same goal panel. Try an idea, break it, and read what Lean says.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/proof-map.png" alt="The proof board with its proof map below: facts on the left, the goal split in two by constructor, one branch done and one still open" width="100%">
      <br><sub><i>The proof map: one branch of the split done, the other still open.</i></sub>
      <h3>Live proof map</h3>
      <p>A diagram that grows as you prove, under the board and the editor: facts and goals as nodes, each line of Lean as a move with arrows from the goal it works on and the facts it names to what it makes. Open goals are highlighted and finished ones turn green; click a node to pick its line of Lean.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/tutor.png" alt="The Tutor drawer open beside an exercise, with its three hint rungs" width="100%">
      <br><sub><i>The Tutor: a nudge, then the move, then the line.</i></sub>
      <h3>A Tutor</h3>
      <p>An embedded Claude agent that sees your goal state and the last error, answers questions about the page, and gives hints one rung at a time. It never grades: the line it gives at the last rung is checked by Lean before you see it, and a proof solved with it counts as assisted. In the Playground it works alongside you, trying its own Lean in a sandboxed copy before it answers. Asked for more practice, it writes new exercises or a lesson, which land only after the loader and Lean accept every one.</p>
    </td>
  </tr>
</table>

There is also a Lab, where nothing is scored: every move with an example to run and change, explorers for functions, the number line and an identity from algebra, and a gallery of famous proofs (the square root of 2 is irrational, infinitely many primes, Cantor's diagonal argument, the odd numbers adding up to squares, pigeonhole), each in words beside its Lean, with its proof map. With an ElevenLabs key in `.env.local` (`ELEVENLABS_API_KEY=…`), Listen mode reads lessons, exercise claims and the Tutor's replies aloud and marks the word being read; without one, the Listen button says how to add it.

Beyond proving, an exercise can ask you to fill a gap in a proof, to say whether a claim is true and then prove it or give a counterexample, or to predict the state a move leaves. Lessons embed widgets: plots and number lines, truth tables, set diagrams, function arrows, induction dominoes, limit explorers, a proof in words beside its Lean, and a program stepper that runs a small recursive function a call at a time beside the induction proof about it, or a loop a pass at a time with its invariant. The Gallery page shows every widget and exercise kind with examples. Field notes is where the Tutor maps a result in the news, with every claim sourced and what is claimed kept apart from what has been formally verified.

## How it works

Localhost, one learner, no login. The curriculum is markdown and YAML in `content/`, tracked by git. Lean 4 and Mathlib live in the Lake project under `lean/`; the dev server keeps one Lean language server running and sends it each proof, so a check returns the same goal states and messages Lean would show in an editor. For an exercise the server supplies the statement and wraps your proof in it, and Lean alone decides whether it passes. Attempts and completion are rows in a local Postgres database.

Lean runs what you type with your own permissions, so the API accepts same-origin requests from localhost only, unless you set `LEAN_PUBLIC_HOST` to your own Tailscale name; any device that can reach that name can then run Lean as you. This is a tool for your own machine, not something to host.

## Get started

Needs Node, Postgres 17 and the Lean version manager:

```sh
brew install elan-init
brew install postgresql@17 && brew services start postgresql@17
```

Then:

```sh
npm install && npm --prefix web install
npm run lean:setup          # once: Lean 4 toolchain and the Mathlib build cache
npm run db:setup            # once per machine: creates the lean_into_it database and migrates it
npm run dev                 # http://localhost:38800
```

On a Mac, `./macos/build-app.sh` installs a Dock app that starts the server and opens the page in Chrome; see [`macos/README.md`](macos/README.md).

`lean:setup` downloads about 7 GB into `lean/.lake` and about 3 GB of toolchain into `~/.elan`. The first proof check after starting the server takes a while, as Lean loads Mathlib; later checks are quick.

## Development

```sh
npm test                    # node --test: database tests on an in-process PGlite, proof tests on the real Lean
npm run test:full           # npm test, then every exercise in the course given to Lean
npm run check:content       # every lesson: structure, then solutions and Lean snippets against the real Lean (about a minute)
npm run typecheck
npm run lint
```

- [`docs/PRD.md`](docs/PRD.md): what it is and what was decided.
- [`docs/STATUS.md`](docs/STATUS.md): what is done, by bead, and what remains.
- [`docs/CONTENT.md`](docs/CONTENT.md): how lessons and exercises are written.
- [`docs/DATA.md`](docs/DATA.md): what is stored where, and backup and restore.
- [`docs/CONTENT-REFERENCE.md`](docs/CONTENT-REFERENCE.md): every widget, exercise kind and move, generated from the code.
- [`CLAUDE.md`](CLAUDE.md): layout and rules for agents working on the code.

Work is tracked with beads (`bd ready`, prefix `lii`).

## Credits

Proofs are checked by [Lean 4](https://lean-lang.org) with [Mathlib](https://github.com/leanprover-community/mathlib4), both under the Apache License 2.0. They are fetched at install time and are not bundled in this repository.

## License

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only). You may use, change and share Lean Into It, but if you distribute it or run a changed version as a network service, you must offer its users the complete source under the same license.

This covers the code and the lessons under `content/`. Lean and Mathlib keep their own licences, listed under Credits.
