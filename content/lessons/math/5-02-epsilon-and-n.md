---
id: math-5-epsilon-n
title: Epsilon and N
track: math
level: 5
order: 2
concepts: [limit-definition]
summary: "Tends to L: however small a band round L, the sequence stays inside it from some point on."
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: read-definition
    kind: read
    title: What the definition says
    statement: "(a : ℕ → ℝ) (L : ℝ) : ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε"
    options:
      - However small a positive ε is, from some term on every term is within ε of L.
      - However small a positive ε is, some term is within ε of L.
      - For some positive ε, every term is within ε of L.
      - Every term is within every positive ε of L.
    solution: However small a positive ε is, from some term on every term is within ε of L.
    why: "Read it left to right. For every ε: the band may be as narrow as anyone likes. There is an N: a place in the sequence, which may depend on ε. For every n ≥ N: not one term near L, but all of them from there on."
  - id: it-is-the-statement
    title: The name and what it stands for
    mode: typed
    says: If for every positive ε there is an N from which every term is within ε of L, then a tends to L.
    statement: "(a : ℕ → ℝ) (L : ℝ) (h : ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε) : TendsTo a L"
    solution: |
      exact h
  - id: name-a-band
    title: The challenger's move
    mode: typed
    says: If a tends to 0, then from some term on every term is within one tenth of 0.
    statement: "(a : ℕ → ℝ) (h : TendsTo a 0) : ∃ N : ℕ, ∀ n ≥ N, |a n - 0| < 1 / 10"
    forbid: [simp, aesop, grind, exact?, apply?, hint]
    solution: |
      apply h
      norm_num
  - id: find-n
    kind: fill
    title: The prover's answer
    says: From some term on, every term of the sequence 1/(n + 1) is within one tenth of 0.
    statement: ": ∃ N : ℕ, ∀ n ≥ N, |1 / ((n : ℝ) + 1) - 0| < 1 / 10"
    proof: |
      use <gap>
      intro n hn
      rify at hn
      rw [sub_zero, abs_of_pos (by positivity)]
      rw [div_lt_comm₀ (by positivity) (by positivity)]
      linarith
    options:
      - "5"
      - "9"
      - "10"
    solution: "10"
  - id: after-intro
    kind: predict
    title: Let ε be given
    says: A sequence whose every term is L tends to L. The proof begins by taking the challenger's ε.
    statement: "(a : ℕ → ℝ) (L : ℝ) (h : ∀ n, a n = L) : TendsTo a L"
    move: intro ε hε
    options:
      - "a : ℕ → ℝ\nL : ℝ\nh : ∀ (n : ℕ), a n = L\nε : ℝ\nhε : ε > 0\n⊢ ∃ N, ∀ n ≥ N, |a n - L| < ε"
      - "a : ℕ → ℝ\nL : ℝ\nh : ∀ (n : ℕ), a n = L\nε : ℝ\nhε : ε > 0\nN : ℕ\n⊢ ∀ n ≥ N, |a n - L| < ε"
      - "a : ℕ → ℝ\nL : ℝ\nh : ∀ (n : ℕ), a n = L\nε : ℝ\n⊢ ε > 0 → ∃ N, ∀ n ≥ N, |a n - L| < ε"
    solution: "a : ℕ → ℝ\nL : ℝ\nh : ∀ (n : ℕ), a n = L\nε : ℝ\nhε : ε > 0\n⊢ ∃ N, ∀ n ≥ N, |a n - L| < ε"
  - id: constant
    title: A sequence that never moves
    mode: typed
    says: A sequence whose every term is L tends to L.
    statement: "(a : ℕ → ℝ) (L : ℝ) (h : ∀ n, a n = L) : TendsTo a L"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      intro ε hε
      use 0
      intro n hn
      rw [h n, sub_self, abs_zero]
      exact hε
  - id: n-first
    kind: read
    title: The same words in another order
    statement: "(a : ℕ → ℝ) (L : ℝ) : ∃ N : ℕ, ∀ ε > 0, ∀ n ≥ N, |a n - L| < ε"
    options:
      - From some term on, every term is exactly L.
      - However small a positive ε is, from some term on every term is within ε of L.
      - Some term of the sequence is exactly L.
    solution: From some term on, every term is exactly L.
    why: "Here N comes first, so one N has to serve every ε at once. From that N on, a term is closer to L than every positive number, and the only distance smaller than every positive number is 0. This says far more than tending to L: 1/(n + 1) tends to 0 and never equals it."
  - id: one-n-for-all
    kind: flaw
    title: Where it breaks
    says: A proof that 1/(n + 1) tends to 0.
    steps:
      - "We must show: for every ε > 0 there is an N such that every n ≥ N has 1/(n + 1) < ε. (The terms are positive, so a term's distance from 0 is the term itself.)"
      - For every n ≥ 10 we have 1/(n + 1) ≤ 1/11.
      - "So N = 10 will do for every ε > 0: from the term numbered 10 on, 1/(n + 1) < ε."
      - So, by the definition, 1/(n + 1) tends to 0.
    flaw: 3
    why: "Being at most 1/11 puts a term below ε only when ε is more than 1/11. For ε = 1/100 the term numbered 10 is 1/11, well outside the band. N is chosen after ε is known, and a smaller ε needs a larger N. The claim is true, but this is not a proof of it."
  - id: not-tending
    kind: read
    title: Failing to tend to L
    statement: "(a : ℕ → ℝ) (L : ℝ) : ∃ ε > 0, ∀ N : ℕ, ∃ n ≥ N, ε ≤ |a n - L|"
    options:
      - There is a band round L with a term outside it however far along you look.
      - From some term on, every term is outside some band round L.
      - The sequence tends to a number other than L.
      - Some term of the sequence is different from L.
    solution: There is a band round L with a term outside it however far along you look.
    why: "This is what it means for a not to tend to L: each quantifier of the definition is turned round. The challenger now wins with one ε, and whatever N the prover names, some term at or after it is at least ε from L. The terms need not all stay outside. It is enough that, past any point, one of them is."
---

*Sequences and their graphs* ended with a picture: the dots of 1/(n + 1) sink toward 0 and seem to settle there. This lesson says exactly what "settle" means. It is one sentence, and it is the sentence that the rest of this level, and the calculus of the next, is built from.

## A band, and a place in the sequence

Take a number L and draw a band round it: everything within some distance ε of L. In *Absolute value and distance* you wrote "x is within ε of L" as |x − L| < ε.

Here are the first five terms of 1/(n + 1), and a band round 0: everything within 0.3 of it.

```widget
type: number-line
range: [-0.5, 1.1]
points: ["1: a₀", "1/2: a₁", "1/3: a₂", "1/4: a₃", "1/5: a₄"]
near: [0, 0.3]
caption: "The first three terms are outside the band. The term numbered 3 is inside, and so is every term after it."
```

A narrower band can shut more terms out. But for this sequence, however narrow you make it, only finitely many terms are outside, the first ones. From some term on, every one is in.

> A sequence a **tends to** L when, however small a band round L you choose, the terms are inside it from some point on.

The number L is then called the **limit** of the sequence.

## Three quantifiers

Said with symbols: for every ε > 0, there is an N, such that for every n ≥ N, |a n − L| < ε. In this level's lessons that statement has a name.

```lean
def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
  ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
```

So `TendsTo a L`{say: a tends to L} is a proposition about a sequence a and a number L. It has three quantifiers, one inside the next, and each does a job.

```exercise
id: read-definition
```

`TendsTo`{say: tends to} is only a name for that statement. As with a set and its property in *Sets are predicates*, Lean looks past the name: a proof of the statement is a proof of `TendsTo a L`{say: a tends to L}.

```exercise
id: it-is-the-statement
```

## A game for two

It helps to read the definition as a game. A **challenger** names ε, as small as they please. The **prover** must answer with an N. Then the challenger may point at any term numbered N or more, and the prover wins if it is within ε of L. The sequence tends to L when the prover can always win.

Move the slider. You are the challenger, and the picture answers with the first N that works among the terms it draws.

```widget
type: sequence-limit
term: "1/(n+1)"
limit: 0
epsilon: 0.1
start: 0
count: 60
caption: "Make ε smaller and N grows. The picture only checks the terms it draws: that there is an N for every ε, and that it works for all the terms after it, takes a proof."
```

When you are given that a sequence tends to a limit, you are the challenger. The fact is a "for every ε", so it will serve for any positive ε you like, and it gives back an N. The move is `apply`, as for any "for every" in Level 1: Lean reads your ε off the goal, here one tenth, and then asks you to show that it is positive.

```exercise
id: name-a-band
```

When you must prove a statement of that shape, you are the prover. The challenger has named one tenth. Which N answers it? The widget above will tell you, with ε at 0.1. The lines after your answer are the subject of the next lesson, and here your part is the number. In words they say: n ≥ N holds among the real numbers too; the bars come off, since the term is positive; the fraction is turned over; and what is left is arithmetic.

```exercise
id: find-n
```

Any larger N would do as well. The prover needs an N that works, not the least one.

## Proving that a sequence tends to L

A proof follows the quantifiers in order. The goal starts with "for every ε > 0", so the first move is `intro ε hε`{say: intro epsilon, h epsilon}: let the challenger's ε be given. In the editor, type `\e` then a space for ε.

```exercise
id: after-intro
```

What is left starts with "there is an N", so you answer with `use`. Then comes "for every n ≥ N", another `intro`, and what remains is an inequality about one term.

The simplest sequence is one that never moves: every term is L. Its terms are within any ε of L from the very start, so N = 0 will do. After `intro n hn`, rewrite the term with `h n`. The distance is then |L − L|. The library's `sub_self` turns L − L into 0, and `abs_zero` turns |0| into 0. What is left is your fact about ε.

```exercise
id: constant
```

## The order is the meaning

In the definition, ε comes before N. The prover hears ε first and then chooses N, so a smaller ε may get a larger N. Write the same three quantifiers with N first and the statement changes completely.

```exercise
id: n-first
```

The commonest mistake in a limit proof is this one in disguise: an N chosen before ε is known.

```exercise
id: one-n-for-all
```

## When a sequence does not tend to L

The sequence 1, −1, 1, −1, … does not tend to 1. Take the band round 1 of everything within 1 of it. Every other term is −1, a distance 2 away, so however far along you go there is a term outside. The prover has no N to offer.

That is the general shape. To say a sequence does not tend to L, turn each quantifier round.

```exercise
id: not-tending
```

Proving a statement like that can wait. For now, be able to read it.

## What you used

- `TendsTo a L`{say: a tends to L} means: for every ε > 0 there is an N such that every n ≥ N has |a n − L| < ε.
- Given that a sequence tends to L, you choose ε: `apply` the fact (Lean takes ε from the goal), then show that ε is positive.
- To prove that a sequence tends to L: `intro ε hε`{say: intro epsilon, h epsilon}, then `use` an N, then `intro n hn`, then an inequality.
- N is chosen after ε. One N for every ε would mean the terms equal L from some point on.
