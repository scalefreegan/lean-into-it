---
id: lean-8-blueprints
title: Blueprints
track: lean
level: 8
order: 2
concepts: [blueprints]
summary: A long proof cut into lemmas with their dependencies drawn, so many people can prove the pieces.
exercises:
  - id: ready-now
    kind: flaw
    title: What is ready
    says: "In a blueprint, A and B use nothing, C uses A, D uses A and B, and the theorem uses C and D. A is proved and nothing else is. One step of this reading is wrong."
    steps:
      - "B uses nothing, so B is ready: there is nothing under it left to prove."
      - "C uses only A, and A is proved, so C is ready."
      - "D uses A, and A is proved, so D is ready."
      - "The theorem uses C and D, and neither is proved, so the theorem is not ready."
    flaw: 3
    why: |
      D has two arrows: it uses A and B, and B is not proved. A node is ready when everything it uses is proved, not when one thing is. Once B is proved, D is ready.
  - id: all-the-way-down
    kind: flaw
    title: All the way down
    says: "In a blueprint, A and B use nothing, C uses A, D uses A and B, and the theorem uses C and D. One step of this account of what the theorem rests on is wrong."
    steps:
      - "The theorem's proof uses C and D, and no other lemma."
      - "C's proof uses A. D's proof uses A and B."
      - "So if B were never proved, D would rest on a lemma that was never proved."
      - "The theorem's proof does not mention B, so the theorem does not rest on B: nothing under it would be missing."
    flaw: 4
    why: |
      The theorem uses D, and D uses B, so the theorem rests on B too. A node rests on everything below it that the arrows lead to, however many arrows away: here A, B, C and D. With B never proved, something under the theorem is missing.
  - id: from-promises
    kind: read
    title: A theorem with its lemmas as hypotheses
    statement: "(hfactor : ∀ n : ℕ, 2 ≤ n → ∃ p, p.Prime ∧ p ∣ n) (hbig : ∀ p n : ℕ, p.Prime → p ∣ n.factorial + 1 → n < p) (n : ℕ) : ∃ p, n < p ∧ p.Prime"
    options:
      - "If every number from 2 up has a prime factor, and every prime factor of n! + 1 is bigger than n, then for every n there is a prime bigger than n."
      - "For every n there is a prime bigger than n."
      - "Every number from 2 up has a prime factor, and every prime factor of n! + 1 is bigger than n."
    solution: "If every number from 2 up has a prime factor, and every prime factor of n! + 1 is bigger than n, then for every n there is a prime bigger than n."
    why: |
      hfactor and hbig are hypotheses: the statement assumes the two lemmas and proves neither. That is exactly what a theorem's own proof establishes while the lemmas under it are still only stated. The conclusion on its own, that for every n there is a prime bigger than n, is proved only when the lemmas are.
  - id: dvd-both
    title: Two numbers one apart
    mode: typed
    says: If d divides a and d divides a + 1, then d is 1.
    statement: "(d a : ℕ) (h1 : d ∣ a) (h2 : d ∣ a + 1) : d = 1"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      have h : d ∣ 1 := (Nat.dvd_add_right h1).mp h2
      exact Nat.dvd_one.mp h
  - id: dvd-fact
    title: Up to n, everything divides n!
    mode: typed
    says: Every k with 0 < k ≤ n divides n!.
    statement: "(k n : ℕ) (hk : 0 < k) (hkn : k ≤ n) : k ∣ n.factorial"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      exact Nat.dvd_factorial hk hkn
  - id: big-prime
    title: A prime factor of n! + 1 is big
    mode: typed
    says: Every prime that divides n! + 1 is bigger than n.
    statement: "(p n : ℕ) (hp : p.Prime) (hdvd : p ∣ n.factorial + 1) : n < p"
    given: |
      theorem dvd_both (d a : ℕ) (h1 : d ∣ a) (h2 : d ∣ a + 1) : d = 1 := by
        have h : d ∣ 1 := (Nat.dvd_add_right h1).mp h2
        exact Nat.dvd_one.mp h

      theorem dvd_fact (k n : ℕ) (hk : 0 < k) (hkn : k ≤ n) : k ∣ n.factorial := by
        exact Nat.dvd_factorial hk hkn
    forbid: [dvd_factorial, aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      by_contra h
      have hle : p ≤ n := not_lt.mp h
      have h1 : p = 1 := dvd_both p n.factorial (dvd_fact p n hp.pos hle) hdvd
      exact hp.ne_one h1
  - id: no-largest
    title: No largest prime
    mode: typed
    says: For every n there is a prime bigger than n.
    statement: "(n : ℕ) : ∃ p, n < p ∧ p.Prime"
    given: |
      theorem prime_factor (n : ℕ) (hn : 2 ≤ n) : ∃ p, p.Prime ∧ p ∣ n :=
        Nat.exists_prime_and_dvd (by omega)

      theorem dvd_both (d a : ℕ) (h1 : d ∣ a) (h2 : d ∣ a + 1) : d = 1 := by
        have h : d ∣ 1 := (Nat.dvd_add_right h1).mp h2
        exact Nat.dvd_one.mp h

      theorem dvd_fact (k n : ℕ) (hk : 0 < k) (hkn : k ≤ n) : k ∣ n.factorial := by
        exact Nat.dvd_factorial hk hkn

      theorem big_prime (p n : ℕ) (hp : p.Prime) (hdvd : p ∣ n.factorial + 1) : n < p := by
        by_contra h
        have hle : p ≤ n := not_lt.mp h
        have h1 : p = 1 := dvd_both p n.factorial (dvd_fact p n hp.pos hle) hdvd
        exact hp.ne_one h1
    theorems: [Nat.factorial_pos, "Nat.succ_*", "Nat.le_*", "Nat.lt_*", "Lean.Omega.*", "Int.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", "Linarith.*", "Nat.add_*", "Nat.cast_*", "Nat.inst*", "Nat.Simproc.*", "StarOrderedRing.*", "ge_iff_le*", neg_neg_of_pos, le_of_not_gt, lt_of_not_ge, not_lt, not_le, le_of_le_of_eq, of_decide_eq_true]
    forbid: ["*rime*", aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      have h2 : 2 ≤ n.factorial + 1 := by
        have := Nat.factorial_pos n
        omega
      obtain ⟨p, hp, hdvd⟩ := prime_factor (n.factorial + 1) h2
      exact ⟨p, big_prime p n hp hdvd, hp⟩
---

Every proof in this course so far has been one person's work: one statement, and a few lines under it. A research paper's proof runs for many pages. The large formalisations of recent years were shared among many people, and a contributor did not need to hold the whole proof in their head.

What lets them do it is a **blueprint**: the proof cut into small pieces, with a record of which piece uses which.

## A proof, cut up

Take a proof from the Famous Proofs gallery, Euclid's proof that there is no largest prime. Said the way a mathematician says it:

Take any n. The number n! + 1 is at least 2, so it has a prime factor p. If p were at most n, then p would divide n!. It also divides n! + 1, and a number that divides two numbers one apart divides 1, so p would be 1, which is not prime. So p is bigger than n.

Each thing that paragraph uses can be written down on its own:

- **prime** (a definition): what it means for a number to be prime.
- **a prime factor**: every number from 2 up has a prime factor. It uses *prime*.
- **k divides n!**: every k from 1 to n divides n!.
- **one apart**: if d divides a and a + 1, then d is 1.
- **a big prime**: every prime that divides n! + 1 is bigger than n. It uses *prime*, *k divides n!* and *one apart*.
- **no largest prime**, the theorem: it uses *prime*, *a prime factor* and *a big prime*.

A blueprint is that list, drawn: a box for each piece, called a **node**, and an arrow from each node to what it uses. The one node nothing uses is the theorem, at the top.

> A blueprint is a proof cut into definitions and lemmas, each with what it uses. Anyone can see what is done and what can be started.

## Reading a blueprint

Here is a small one, with letters for lemmas. An arrow from D to B says that D uses B.

```widget
type: blueprint-graph
nodes: ["a: lemma A", "b: lemma B", "c: lemma C", "d: lemma D", "t: the theorem"]
uses: ["c -> a", "d -> a", "d -> b", "t -> c", "t -> d"]
proved: [a]
caption: Only A is proved. Mark a ready lemma proved to see what that opens up.
```

Each lemma is in one of three states:

- **proved**: its proof is written and Lean accepts it.
- **ready**: not proved yet, but everything it uses is. This is where work can start now.
- **stated**: written down, and waiting on something below it.

Two people can work on B and C on the same day without speaking to each other, because neither uses the other. That is the point of the picture.

```exercise
id: ready-now
```

An arrow is one step. What a node rests on is everything the arrows lead to, all the way down.

```exercise
id: all-the-way-down
```

## Stated first

In a real project a node is given its Lean statement before its proof is started, and as many nodes as possible are stated early. Here are three nodes of Euclid's proof as statements. The names are this lesson's own; `n.factorial`{say: n dot factorial} is Lean for n!.

```lean say: Three statements with no proofs. dvd both: if d divides a and d divides a plus 1, then d equals 1. dvd fact: if k is positive and at most n, then k divides n factorial. big prime: if p is prime and divides n factorial plus 1, then n is less than p.
theorem dvd_both (d a : ℕ) (h1 : d ∣ a) (h2 : d ∣ a + 1) : d = 1

theorem dvd_fact (k n : ℕ) (hk : 0 < k) (hkn : k ≤ n) : k ∣ n.factorial

theorem big_prime (p n : ℕ) (hp : p.Prime) (hdvd : p ∣ n.factorial + 1) : n < p
```

Lean will not take a theorem with no proof. So a project fills each proof it does not have yet with one word, `sorry`:

```text
theorem big_prime (p n : ℕ) (hp : p.Prime) (hdvd : p ∣ n.factorial + 1) : n < p := by
  sorry
```

`sorry` is a promise. Lean takes the statement as if it were proved and gives a warning, "declaration uses `sorry`". From then on `big_prime` can be used by name in other proofs, so the theorem at the top can be proved before any lemma under it. A stated node is exactly this: a statement with a `sorry` under it.

Lean keeps track of the promise. Ask what a theorem rests on, with `#print axioms`{say: print axioms}, and one that uses `big_prime` anywhere below it lists `sorryAx`{say: sorry axe} until the `sorry` is gone. In this app an answer with a `sorry` in it is never solved, for the same reason.

The honest way to write "proved, given the lemmas" as a statement is to make each lemma a hypothesis:

```exercise
id: from-promises
```

## Your blueprint

Here is Euclid's proof as a blueprint. *prime* is Mathlib's definition, `Nat.Prime`{say: nat prime}. *a prime factor* starts proved, because Mathlib already has it, as `Nat.exists_prime_and_dvd`{say: nat exists prime and divides}. Real blueprints mark such nodes too: part of what a paper needs is in the library already.

The other four nodes are the four exercises below. Each turns green when Lean accepts your proof of it.

```widget
type: blueprint-graph
nodes: ["prime: prime", "divides: k divides n!", "apart: one apart", "factor: a prime factor", "big: a big prime", "main: no largest prime"]
definitions: [prime]
uses: ["factor -> prime", "big -> prime", "big -> divides", "big -> apart", "main -> prime", "main -> factor", "main -> big"]
says: ["prime: A prime is a number from 2 up whose only divisors are 1 and itself.", "factor: Every number from 2 up has a prime factor."]
exercises: ["apart: dvd-both", "divides: dvd-fact", "big: big-prime", "main: no-largest"]
proved: [factor]
mark: false
caption: Each lemma turns green when its exercise below is solved. Come back here to see what is ready.
```

**One apart.** Suppose d divides a and a + 1. Then d divides their difference, which is 1, and the only natural number that divides 1 is 1. Mathlib has both steps:

```lean
Nat.dvd_add_right : a ∣ b → (a ∣ b + c ↔ a ∣ c)
```

```lean
Nat.dvd_one : n ∣ 1 ↔ n = 1
```

So `(Nat.dvd_add_right h1).mp h2`{say: nat dvd add right of h 1, dot m p, of h 2} is a proof that d divides 1. Name it `h` with `have`, then finish with `exact Nat.dvd_one.mp h`{say: exact nat dvd one, dot m p, of h}.

```exercise
id: dvd-both
```

**k divides n!.** n! is 1 × 2 × … × n, and k is one of those factors. This node is in Mathlib as it stands, so proving it is finding it. One `exact` line does it.

```lean
Nat.dvd_factorial : 0 < m → m ≤ n → m ∣ n.factorial
```

```exercise
id: dvd-fact
```

**A big prime.** Now a node that uses the two below it. They are given to this exercise by the names `dvd_both`{say: dvd both} and `dvd_fact`{say: dvd fact}. Mathlib's own name for the second is switched off here: use the node.

Suppose p is not bigger than n: start with `by_contra h`. Then p ≤ n, which is `not_lt.mp h`{say: not l t dot m p of h}. A prime is positive (`hp.pos`{say: h p dot pos}), so `dvd_fact` says p divides n!. With `hdvd`{say: h dvd}, `dvd_both` says p = 1. And a prime is not 1: `hp.ne_one`{say: h p dot n e one} is a proof of p ≠ 1, so `exact hp.ne_one h1` closes the goal once `h1` is your proof that p = 1.

```exercise
id: big-prime
```

**No largest prime.** The top of the blueprint. Everything below is given by name: `prime_factor`{say: prime factor} for the node Mathlib supplied, and `big_prime`{say: big prime} for the one you just proved. Mathlib has this theorem too, under several names; they are switched off here, since the point is to assemble it from your own nodes.

First, n! + 1 is at least 2. `Nat.factorial_pos n`{say: nat factorial pos n} says 0 < n!, and with that as a fact `omega` does the arithmetic. Then `prime_factor` gives a prime p that divides n! + 1: take it apart with `obtain ⟨p, hp, hdvd⟩ := …`{say: obtain p, h p and h dvd from it}. Then `big_prime` says n < p, and the answer is the three together: `⟨p, big_prime p n hp hdvd, hp⟩`{say: p, with big prime of p, n, h p and h dvd, and h p}.

```exercise
id: no-largest
```

The last proof never mentions dividing, or a contradiction: those are inside the lemmas, and the theorem uses each lemma only by what it states. That is what makes the work divisible.

## Real blueprints

This lesson's picture is a small copy of a real tool, Patrick Massot's software for writing blueprints, first made in 2020 for the first project below. Its key has states like the ones you have just used: a proof "ready to be formalized; all prerequisites are done", a proof that is formalised, and a mark for a node that is in Mathlib. (Source: the repository [`leanblueprint`{say: lean blueprint}](https://github.com/PatrickMassot/leanblueprint) under PatrickMassot on GitHub, and the key beside [the graph of the third project below](https://teorth.github.io/pfr/blueprint/dep_graph_document.html).)

Three projects organised this way, each described from its own pages:

- **Sphere eversion.** The project "formalizes the proof of a theorem implying the existence of sphere eversions". It was carried out by Patrick Massot, Floris van Doorn and Oliver Nash, and the proof of its main theorem was completed on 12 November 2022. (Source: the repository [`sphere-eversion`{say: sphere eversion}](https://github.com/leanprover-community/sphere-eversion) under leanprover-community on GitHub.)
- **The Liquid Tensor Experiment.** On 5 December 2020 Peter Scholze set a challenge: formalise the proof of one theorem of his with Dustin Clausen. The project, led by Johan Commelin, was completed on 14 July 2022. Its authors call the blueprint "a visual guide to where progress was needed". (Sources: Scholze's post ["Liquid tensor experiment"](https://xenaproject.wordpress.com/2020/12/05/liquid-tensor-experiment/) on the Xena project's blog; ["Completion of the Liquid Tensor Experiment"](https://leanprover-community.github.io/blog/posts/lte-final/) on the Lean community blog; the repository [`lean-liquid`{say: lean liquid}](https://github.com/leanprover-community/lean-liquid) under leanprover-community on GitHub.)
- **The Polynomial Freiman–Ruzsa conjecture.** After Terence Tao and three co-authors released a proof of this conjecture of Katalin Marton, Tao, with Yaël Dillies and Bhavik Mehta, started "a collaborative project to formalize this argument" in Lean 4, organised with the same tool. (Sources: Tao's post ["Formalizing the proof of PFR in Lean4 using Blueprint: a short tour"](https://terrytao.wordpress.com/2023/11/18/formalizing-the-proof-of-pfr-in-lean4-using-blueprint-a-short-tour/), on his blog, 18 November 2023; the repository [`pfr`{say: P F R}](https://github.com/teorth/pfr) under teorth on GitHub.)

## What you used

- A blueprint: the proof's definitions and lemmas as nodes, with an arrow from each to what it uses.
- A node is ready when everything it uses is proved, and rests on everything below it, all the way down.
- A stated node is a statement with a `sorry` under it: a promise, which Lean tracks and this app never accepts.
- A lemma carried into a later proof is used by its statement alone.

A blueprint is only as good as its statements: a node that is proved but says less than the paper meant holds nothing up. The next lesson, "Reading a statement you cannot yet prove", is about reading them.
