---
id: math-5-monotone
title: Bounded and monotone
track: math
level: 5
order: 7
concepts: [monotone-bounded]
summary: Why an increasing sequence with an upper bound converges, and the property of the reals that makes it so.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: many-steps
    title: One step, then any number of steps
    mode: typed
    says: If each term of a is at most the next, then the term at place N is at most the term k places further on.
    statement: "(a : ℕ → ℝ) (h : ∀ n, a n ≤ a (n + 1)) (N k : ℕ) : a N ≤ a (N + k)"
    forbid: [grind, aesop, bound, exact?, apply?, rw?, hint, "*monotone*", "*Monotone*", "*mono*", "*rel_of_forall_rel_succ*"]
    solution: |
      induction k with
      | zero => rw [add_zero]
      | succ k ih =>
        calc a N ≤ a (N + k) := ih
          _ ≤ a (N + k + 1) := h (N + k)
  - id: least
    kind: read
    title: What makes it the least
    statement: "(a : ℕ → ℝ) (L : ℝ) : ∀ B : ℝ, (∀ n, a n ≤ B) → L ≤ B"
    options:
      - L is at most every upper bound of a.
      - L is an upper bound of a.
      - Every number that is at least L is an upper bound of a.
      - Every term of a is at most every upper bound of a.
    solution: L is at most every upper bound of a.
    why: "Read it from the left. For every B: if B is an upper bound of a (every term is at most B), then L ≤ B. So no upper bound is below L. It does not say that L is an upper bound itself; that is a separate fact, and the least upper bound has both. The last choice is true of any sequence, and says nothing about L."
  - id: after-push
    kind: predict
    title: Push the not inwards
    says: Suppose no term of a is above L − ε. Say that without "not".
    statement: "(a : ℕ → ℝ) (L ε : ℝ) (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B) (hε : 0 < ε) : ∃ N, L - ε < a N"
    before: |
      by_contra hno
    move: push Not at hno
    options:
      - "a : ℕ → ℝ\nL ε : ℝ\nhleast : ∀ (B : ℝ), (∀ (n : ℕ), a n ≤ B) → L ≤ B\nhε : 0 < ε\nhno : ∀ (N : ℕ), a N ≤ L - ε\n⊢ False"
      - "a : ℕ → ℝ\nL ε : ℝ\nhleast : ∀ (B : ℝ), (∀ (n : ℕ), a n ≤ B) → L ≤ B\nhε : 0 < ε\nhno : ∃ N, a N ≤ L - ε\n⊢ False"
      - "a : ℕ → ℝ\nL ε : ℝ\nhleast : ∀ (B : ℝ), (∀ (n : ℕ), a n ≤ B) → L ≤ B\nhε : 0 < ε\nhno : ∀ (N : ℕ), a N < L - ε\n⊢ False"
    solution: "a : ℕ → ℝ\nL ε : ℝ\nhleast : ∀ (B : ℝ), (∀ (n : ℕ), a n ≤ B) → L ≤ B\nhε : 0 < ε\nhno : ∀ (N : ℕ), a N ≤ L - ε\n⊢ False"
  - id: not-a-bound
    title: Anything lower is not a bound
    mode: typed
    says: If L is at most every upper bound of a, and ε is positive, then some term of a is above L − ε.
    statement: "(a : ℕ → ℝ) (L ε : ℝ) (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B) (hε : 0 < ε) : ∃ N, L - ε < a N"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*lub*", "*LUB*", "*sSup*", "*ciSup*"]
    solution: |
      by_contra hno
      push Not at hno
      have h := hleast (L - ε) hno
      linarith
  - id: converges
    title: An increasing sequence tends to its least upper bound
    mode: typed
    says: If each term of a is at most the next, L is an upper bound of a, and L is at most every upper bound of a, then a tends to L.
    statement: "(a : ℕ → ℝ) (L : ℝ) (h : ∀ n, a n ≤ a (n + 1)) (hub : ∀ n, a n ≤ L) (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B) : TendsTo a L"
    given: |
      theorem many_steps (a : ℕ → ℝ) (h : ∀ n, a n ≤ a (n + 1)) (N k : ℕ) :
          a N ≤ a (N + k) := by
        induction k with
        | zero => rw [add_zero]
        | succ k ih =>
          calc a N ≤ a (N + k) := ih
            _ ≤ a (N + k + 1) := h (N + k)
      theorem later (a : ℕ → ℝ) (h : ∀ n, a n ≤ a (n + 1)) (N n : ℕ) (hn : n ≥ N) :
          a N ≤ a n := by
        have hk : n = N + (n - N) := by omega
        rw [hk]
        exact many_steps a h N (n - N)
      theorem not_a_bound (a : ℕ → ℝ) (L ε : ℝ) (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B)
          (hε : 0 < ε) : ∃ N, L - ε < a N := by
        by_contra hno
        push Not at hno
        have h := hleast (L - ε) hno
        linarith
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist*", "*tendsto*", "*Tendsto*", "*monotone*", "*Monotone*", "*lub*", "*LUB*", "*sSup*", "*ciSup*"]
    solution: |
      intro ε hε
      obtain ⟨N, hN⟩ := not_a_bound a L ε hleast hε
      use N
      intro n hn
      have h1 := later a h N n hn
      have h2 := hub n
      rw [abs_lt]
      constructor
      · linarith
      · linarith
  - id: every-bounded
    kind: flaw
    title: Where it breaks
    says: A proof that every sequence with an upper bound has a limit.
    steps:
      - "Let a be a sequence with an upper bound. It has a least upper bound (the next section says why); call it L. Let ε > 0."
      - "L − ε is less than L, so it is not an upper bound: some term a N is above L − ε."
      - "Every term from place N on is at least a N, so it is above L − ε too."
      - "Every term is at most L. So from N on the terms are within ε of L, and a tends to L."
    flaw: 3
    why: "Nothing says the later terms are at least a N: that is what increasing means, and this sequence was not said to be increasing. The sequence 1, −1, 1, −1, … has the upper bound 1, and its least upper bound is 1, but every other term is 2 below it and it has no limit. The other steps are sound, and with 'increasing' added to step 1 this is the proof."
  - id: a-limit-exists
    title: A limit, without saying which
    mode: typed
    says: If each term of a is at most the next and every term is at most B, then a has a limit.
    statement: "(a : ℕ → ℝ) (B : ℝ) (h : ∀ n, a n ≤ a (n + 1)) (hB : ∀ n, a n ≤ B) : ∃ L, TendsTo a L"
    given: |
      theorem many_steps (a : ℕ → ℝ) (h : ∀ n, a n ≤ a (n + 1)) (N k : ℕ) :
          a N ≤ a (N + k) := by
        induction k with
        | zero => rw [add_zero]
        | succ k ih =>
          calc a N ≤ a (N + k) := ih
            _ ≤ a (N + k + 1) := h (N + k)
      theorem later (a : ℕ → ℝ) (h : ∀ n, a n ≤ a (n + 1)) (N n : ℕ) (hn : n ≥ N) :
          a N ≤ a n := by
        have hk : n = N + (n - N) := by omega
        rw [hk]
        exact many_steps a h N (n - N)
      theorem not_a_bound (a : ℕ → ℝ) (L ε : ℝ) (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B)
          (hε : 0 < ε) : ∃ N, L - ε < a N := by
        by_contra hno
        push Not at hno
        have h := hleast (L - ε) hno
        linarith
      theorem converges (a : ℕ → ℝ) (L : ℝ) (h : ∀ n, a n ≤ a (n + 1)) (hub : ∀ n, a n ≤ L)
          (hleast : ∀ B, (∀ n, a n ≤ B) → L ≤ B) : TendsTo a L := by
        intro ε hε
        obtain ⟨N, hN⟩ := not_a_bound a L ε hleast hε
        use N
        intro n hn
        have h1 := later a h N n hn
        have h2 := hub n
        rw [abs_lt]
        constructor
        · linarith
        · linarith
      theorem least_upper_bound (a : ℕ → ℝ) (B : ℝ) (hB : ∀ n, a n ≤ B) :
          ∃ L, (∀ n, a n ≤ L) ∧ ∀ C, (∀ n, a n ≤ C) → L ≤ C := by
        obtain ⟨L, hL⟩ := Real.exists_isLUB (Set.range_nonempty a)
          ⟨B, by rintro _ ⟨n, rfl⟩; exact hB n⟩
        refine ⟨L, fun n => hL.1 ⟨n, rfl⟩, fun C hC => hL.2 ?_⟩
        rintro _ ⟨n, rfl⟩
        exact hC n
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist*", "*tendsto*", "*Tendsto*", "*monotone*", "*Monotone*", "*sSup*", "*ciSup*"]
    solution: |
      obtain ⟨L, hub, hleast⟩ := least_upper_bound a B hB
      use L
      exact converges a L h hub hleast
---

Every limit so far came with its value. You were told that 1/(n + 1) tends to 0, and proved it. This lesson has a theorem of another kind. It says that a sequence has a limit, and does not say what the limit is:

> A sequence that never goes down, and stays below some number, has a limit.

To prove it you need to know something about the real numbers that none of the algebra so far has used.

## Climbing under a ceiling

Here is n/(n + 1): 0, 1/2, 2/3, 3/4, and on. Each term is more than the one before, and none reaches 1.

```widget
type: sequence-limit
term: "n/(n+1)"
limit: 1
epsilon: 0.1
start: 0
count: 40
caption: "n/(n + 1) climbs and never passes 1."
```

A sequence that climbs under a ceiling has to slow down, since there is only so much room. This one settles at its ceiling, 1. But that is luck in the choice of ceiling: 2 is an upper bound as well, and the sequence gets nowhere near it. What it settles at is the lowest ceiling there is.

Here is one where the lowest ceiling is not a number you could have guessed:

```widget
type: sequence-limit
term: "(1 + 1/n)^n"
limit: 2.71828
epsilon: 0.1
start: 1
count: 60
caption: "(1 + 1/n)ⁿ also climbs, and stays below 3."
```

Its terms are 2, 2.25, 2.37, 2.44, and they rise for ever without reaching 3 (neither is proved here). The theorem says they then have a limit. It is a number you have not met in this course, about 2.718, and it is called e. The theorem gives you that number before you know anything else about it.

## Increasing

A sequence a is **increasing** if each term is at most the next: a n ≤ a (n + 1) for every n. (Equal is allowed, so a sequence that stays level for a while still counts.) A sequence that is increasing, or decreasing, is called **monotone**. This lesson does the increasing case; a decreasing sequence with a lower bound goes the same way.

That is a statement about neighbours. What the proof will need is a statement about terms far apart: if n is past N, then a N ≤ a n. It is obvious, and it still has to be proved, because "and so on" is not a proof. The tool for "and so on" is induction, from *Induction*.

Say it as: a N ≤ a (N + k), for every k. Do induction on k.

- When k is 0, the goal is a N ≤ a (N + 0). Rewriting with `add_zero`{say: add zero} turns N + 0 into N, and `rw` closes a goal that says a number is at most itself.
- For k + 1, you have `ih`{say: i h}: a N ≤ a (N + k), and the goal is a N ≤ a (N + (k + 1)). Lean treats N + (k + 1) and N + k + 1 as the same, so a `calc` of two links does it: from a N to a (N + k) by `ih`, and one step more by `h (N + k)`{say: h at N plus k}. (Write the `calc`; `linarith` does not see the two ways of writing the place as the same, and gets nowhere here.)

```exercise
id: many-steps
```

The lesson carries this forward in the form the proof uses, under the name `later`{say: later}: if n ≥ N then a N ≤ a n.

## The least upper bound

An **upper bound** of a is a number that every term is at most. A sequence with one upper bound has many, since any larger number is one too. The interesting one is the smallest.

L is the **least upper bound** of a if two things hold:

- L is an upper bound: a n ≤ L for every n.
- No upper bound is smaller: if B is any upper bound, then L ≤ B.

In Lean the second is a "for every" with an "if" inside it. Read it before you use it.

```exercise
id: least
```

Here is how that fact gets used. Take any ε > 0. The number L − ε is below L, so it cannot be an upper bound. And "not an upper bound" means some term is above it.

To prove it in Lean, argue by contradiction, as in *Not, and contradiction*. Suppose no term is above L − ε. `by_contra hno`{say: by contra, h no} takes that as a fact, and the fact starts with "not": there is no N with L − ε < a N.

A "not" in front of "there is" is hard to use. The move `push Not at hno`{say: push not at h no} is new: it pushes the "not" inwards as far as it will go, through "there is", through "for every" and through < and ≤, changing each one as it passes.

```exercise
id: after-push
```

"There is no N with …" became "for every N, not …", and "L − ε is not less than a N" became "a N is at most L − ε". What the fact says now is that L − ε is an upper bound. So `hleast`{say: h least} applies to it: give it the number and the fact, with `have`, and you have something absurd when ε is positive, which `linarith` will say.

```exercise
id: not-a-bound
```

This is where a limit's N comes from in this lesson. Nobody computes it. It exists because L − ε is too low to be a bound.

## The proof

Now put the two together. Let a be increasing, with least upper bound L. We show a tends to L.

Let ε > 0. Some term a N is above L − ε. Every later term is at least a N, because the sequence is increasing, so it is above L − ε too. And every term is at most L, because L is an upper bound. So from N on,

L − ε < a n ≤ L

and that puts a n within ε of L.

The two facts from above are given as `later`{say: later} and `not_a_bound`{say: not a bound}. The plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}.
2. Get the N: `obtain ⟨N, hN⟩ := not_a_bound a L ε hleast hε`{say: obtain N and h N from not a bound}.
3. `use N`, then `intro n hn`.
4. Put the two facts about this n in front of you: `have h1 := later a h N n hn`{say: have h 1, later, at a, h, N, n and h n} and `have h2 := hub n`{say: have h 2, h u b at n}.
5. Take the bars off the goal with `abs_lt`{say: abs L T}, split it, and finish each half with `linarith`.

```exercise
id: converges
```

Look at what each hypothesis did. "Increasing" carried the lower bound from the one term a N to all the terms after it. "Upper bound" gave the other side. "Least" produced the N.

## Increasing cannot be left out

The theorem has two conditions: increasing, and bounded above. Here is a proof that uses only one of them.

```exercise
id: every-bounded
```

A ceiling alone does not make a sequence settle. It also has to be unable to come back down.

## Where L comes from

One thing is still owed. The proof began "let L be the least upper bound". Why is there one?

It does not follow from the rules of arithmetic and order. It is a separate property of the real numbers, called **completeness**:

> Every set of real numbers that is not empty and has an upper bound has a least upper bound.

*The real numbers* listed the rules everything about the reals is proved from, and left this one for Level 5: the rule that says there are no gaps. The algebra never needed it. In Lean's library it is the theorem `Real.exists_isLUB`{say: real dot exists is L U B}.

The rational numbers do not have this property. The rationals obey every rule of arithmetic and order, and still fail this one. Take the decimals of √2, cut off one place later each time: 1, 1.4, 1.41, 1.414, and on. Every term is a rational number, the sequence is increasing, and 2 is an upper bound. Among the real numbers its least upper bound is √2. But √2 is not rational (the proof is among the Famous Proofs), and no rational number can take its place: any rational upper bound is above √2, and there is always a smaller rational one between it and √2. So in a world with only the rationals this sequence climbs under a ceiling and has no limit to go to. The real numbers are the rationals with those gaps filled, and completeness is the statement that no gaps are left.

The library states completeness for sets, and a sequence is not a set, so here it is in the form this lesson uses, given to you as `least_upper_bound`{say: least upper bound}: if every term of a is at most B, there is an L that is an upper bound of a and at most every upper bound of a.

With that, the theorem at the top of the lesson is three lines. The fact from `least_upper_bound` is "there is an L such that this and that", so `obtain` can take out all three parts at once: `obtain ⟨L, hub, hleast⟩ := least_upper_bound a B hB`{say: obtain L, h u b and h least from least upper bound at a, B and h B}. Then give L as the limit, and the theorem you proved, given as `converges`{say: converges}, finishes it.

```exercise
id: a-limit-exists
```

You have proved that a limit exists without ever writing it down. Nothing in the proof says what L is. For the second sequence in the pictures above, this limit is how the number e is usually defined.

## What you used

- A sequence is increasing if a n ≤ a (n + 1) for every n. Induction turns that into a N ≤ a n for every n ≥ N.
- The least upper bound L of a: every term is at most L, and L is at most every upper bound.
- For any ε > 0, L − ε is not an upper bound, so some term is above it. That is the N. `push Not at hno`{say: push not at h no} turns "there is no N with …" into "for every N, not …".
- An increasing sequence with an upper bound tends to its least upper bound.
- Completeness: a non-empty set of reals with an upper bound has a least upper bound. The library's name is `Real.exists_isLUB`{say: real dot exists is L U B}. The rationals do not have it.
