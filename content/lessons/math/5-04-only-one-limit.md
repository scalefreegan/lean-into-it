---
id: math-5-uniqueness
title: Only one limit
track: math
level: 5
order: 4
concepts: [limit-uniqueness]
summary: Two limits would have to be closer than any ε apart; specialize the definition twice.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: after-specialize
    kind: predict
    title: At one value
    says: Suppose f(x) is greater than 0 for every x. Give that fact the value 2.
    statement: "(f : ℝ → ℝ) (h : ∀ x, f x > 0) : f 2 > 0"
    move: specialize h 2
    options:
      - "f : ℝ → ℝ\nh : f 2 > 0\n⊢ f 2 > 0"
      - "f : ℝ → ℝ\nh : ∀ (x : ℝ), f x > 0\nh2 : f 2 > 0\n⊢ f 2 > 0"
      - "no goals"
    solution: "f : ℝ → ℝ\nh : f 2 > 0\n⊢ f 2 > 0"
  - id: with-a-condition
    title: A value and its condition
    mode: typed
    says: Suppose |x| is less than every positive ε. Then |x| is less than one half.
    statement: "(x : ℝ) (h : ∀ ε > 0, |x| < ε) : |x| < 1 / 2"
    forbid: [grind, aesop, exact?, apply?, hint]
    solution: |
      specialize h (1 / 2) (by norm_num)
      exact h
  - id: only-zero
    title: Smaller than every positive number
    mode: typed
    says: Suppose |x| is less than every positive ε. Then x = 0.
    statement: "(x : ℝ) (h : ∀ ε > 0, |x| < ε) : x = 0"
    forbid: [grind, aesop, bound, exact?, apply?, rw?, hint, eq_of_abs_sub_le_all, "*of_forall*", "*forall_pos*", "*forall_gt*", "*forall_lt*"]
    solution: |
      by_contra hx
      have hpos : 0 < |x| := by positivity
      specialize h |x| hpos
      linarith
  - id: detour
    title: Close to both
    mode: typed
    says: Suppose x is within ε/2 of L and within ε/2 of M. Then L and M are within ε of each other.
    statement: "(x L M ε : ℝ) (hL : |x - L| < ε / 2) (hM : |x - M| < ε / 2) : |L - M| < ε"
    forbid: [grind, aesop, bound, polyrith, simp, simpa, norm_num, exact?, apply?, rw?, hint, abs_lt, abs_sub_lt_iff, abs_cases, abs_choice, sup_lt_iff, max_lt, "*dist_*", "*edist*", "*nndist*"]
    solution: |
      rw [abs_sub_comm] at hL
      calc |L - M| = |(L - x) + (x - M)| := by ring_nf
        _ ≤ |L - x| + |x - M| := abs_add_le (L - x) (x - M)
        _ < ε := by linarith
  - id: half-epsilon
    kind: predict
    title: You choose the ε
    says: Suppose a tends to L and to M, and let ε be positive. Ask the first limit for the band of half-width ε/2.
    statement: "(a : ℕ → ℝ) (L M : ℝ) (hL : TendsTo a L) (hM : TendsTo a M) : ∀ ε > 0, |L - M| < ε"
    before: |
      intro ε hε
    move: specialize hL (ε / 2) (by linarith)
    options:
      - "a : ℕ → ℝ\nL M : ℝ\nhM : TendsTo a M\nε : ℝ\nhε : ε > 0\nhL : ∃ N, ∀ n ≥ N, |a n - L| < ε / 2\n⊢ |L - M| < ε"
      - "a : ℕ → ℝ\nL M : ℝ\nhM : TendsTo a M\nε : ℝ\nhε : ε > 0\nhL : ∃ N, ∀ n ≥ N, |a n - L| < ε\n⊢ |L - M| < ε"
      - "a : ℕ → ℝ\nL M : ℝ\nhM : TendsTo a M\nε : ℝ\nhε : ε > 0\nN : ℕ\nhL : ∀ n ≥ N, |a n - L| < ε / 2\n⊢ |L - M| < ε"
    solution: "a : ℕ → ℝ\nL M : ℝ\nhM : TendsTo a M\nε : ℝ\nhε : ε > 0\nhL : ∃ N, ∀ n ≥ N, |a n - L| < ε / 2\n⊢ |L - M| < ε"
  - id: which-n
    kind: flaw
    title: Where it breaks
    says: A proof that if a tends to L and to M, then |L − M| < ε for every positive ε.
    steps:
      - Let ε > 0.
      - "Since a tends to L, there is an N such that |a n − L| < ε/2 for every n ≥ N."
      - "Since a tends to M, there is a K such that |a n − M| < ε/2 for every n ≥ K."
      - "Take n = N. Then |a n − L| < ε/2 and |a n − M| < ε/2."
      - "So |L − M| ≤ |L − a n| + |a n − M| < ε/2 + ε/2 = ε."
    flaw: 4
    why: "The term numbered N is far enough along for L, and nothing says it is far enough along for M: N may be less than K. The n to take is one that is at least N and at least K, and the larger of the two will do."
  - id: closer-than-any
    title: Two limits are closer than any ε
    mode: typed
    says: Suppose a tends to L and to M. Then |L − M| is less than every positive ε.
    statement: "(a : ℕ → ℝ) (L M : ℝ) (hL : TendsTo a L) (hM : TendsTo a M) : ∀ ε > 0, |L - M| < ε"
    given: |
      theorem close_to_both (x L M ε : ℝ) (hL : |x - L| < ε / 2) (hM : |x - M| < ε / 2) :
          |L - M| < ε := by
        rw [abs_sub_comm] at hL
        calc |L - M| = |(L - x) + (x - M)| := by ring_nf
          _ ≤ |L - x| + |x - M| := abs_add_le (L - x) (x - M)
          _ < ε := by linarith
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, abs_lt, abs_sub_lt_iff, abs_cases, "*dist_*", "*edist*", "*nndist*", "*tendsto*", "*Tendsto*"]
    solution: |
      intro ε hε
      specialize hL (ε / 2) (by linarith)
      obtain ⟨N, hN⟩ := hL
      specialize hM (ε / 2) (by linarith)
      obtain ⟨K, hK⟩ := hM
      specialize hN (max N K) (le_max_left N K)
      specialize hK (max N K) (le_max_right N K)
      exact close_to_both (a (max N K)) L M ε hN hK
  - id: only-one-limit
    title: Only one limit
    mode: typed
    says: A sequence has at most one limit. If a tends to L and a tends to M, then L = M.
    statement: "(a : ℕ → ℝ) (L M : ℝ) (hL : TendsTo a L) (hM : TendsTo a M) : L = M"
    given: |
      theorem only_zero (x : ℝ) (h : ∀ ε > 0, |x| < ε) : x = 0 := by
        by_contra hx
        have hpos : 0 < |x| := by positivity
        specialize h |x| hpos
        linarith
      theorem close_to_both (x L M ε : ℝ) (hL : |x - L| < ε / 2) (hM : |x - M| < ε / 2) :
          |L - M| < ε := by
        rw [abs_sub_comm] at hL
        calc |L - M| = |(L - x) + (x - M)| := by ring_nf
          _ ≤ |L - x| + |x - M| := abs_add_le (L - x) (x - M)
          _ < ε := by linarith
      theorem closer_than_any (a : ℕ → ℝ) (L M : ℝ) (hL : TendsTo a L) (hM : TendsTo a M) :
          ∀ ε > 0, |L - M| < ε := by
        intro ε hε
        specialize hL (ε / 2) (by linarith)
        obtain ⟨N, hN⟩ := hL
        specialize hM (ε / 2) (by linarith)
        obtain ⟨K, hK⟩ := hM
        specialize hN (max N K) (le_max_left N K)
        specialize hK (max N K) (le_max_right N K)
        exact close_to_both (a (max N K)) L M ε hN hK
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, eq_of_abs_sub_le_all, "*of_forall*", "*forall_pos*", "*forall_gt*", "*forall_lt*", "*dist_*", "*edist*", "*nndist*", "*tendsto*", "*Tendsto*"]
    solution: |
      have h : L - M = 0 := by
        apply only_zero
        exact closer_than_any a L M hL hM
      linarith
---

So far a sequence has been said to "tend to L", and nothing has ruled out that it also tends to some other number M. If that could happen, "the limit of the sequence" would not name anything. This lesson proves that it cannot: a sequence has at most one limit.

The proof uses two limits as facts. When a limit is the goal, ε is handed to you and you answer with an N. When a limit is a fact it is the other way round: you name an ε, and the fact answers with an N. In *Epsilon and N* you used a limit as a fact once, and Lean read the ε off the goal. Here the goal does not say which ε to ask for. You choose it.

## The idea

Suppose a tends to L and also to M. Far enough along, the term a n is very close to L. Far enough along, it is very close to M as well. So L and M are close to each other: the way from L to M by way of a n is two short steps, and the direct way is never longer than a detour.

```widget
type: number-line
range: [0, 7]
points: ["2: L", "5: M", "3.2: a n"]
distance: [2, 5]
via: 3.2
caption: "From L to M directly, and by way of a term of the sequence. If each leg is shorter than ε/2, the direct distance is less than ε."
```

"Very close" can be as close as anyone likes. So the distance from L to M is smaller than every positive number, and the only distance that small is 0.

That is three steps, and each is an exercise before they are put together:

1. A number whose size is below every positive ε is 0.
2. If x is within ε/2 of L and of M, then L and M are within ε of each other.
3. A sequence that tends to L and to M has a term within ε/2 of both.

## A new move: specialize

A fact that begins "for every" is a promise about every value. To use it you say which value you want. In *For all* you did that with `apply`, or by writing the value after the fact's name. The move **specialize** does it to the fact itself, where you can see the result:

```lean say: specialize h 2.
specialize h 2
```

```exercise
id: after-specialize
```

The fact keeps its name and has become the one case. The general fact is gone: `specialize` uses it up. That suits a fact you need at one value only, which is how a limit is used.

A fact that begins `∀ ε > 0`{say: for every epsilon greater than 0} asks for two things: the value, and a proof that the value is greater than 0. Give both, in that order. When there is no fact to hand for the second, prove it on the spot, as in *Proving a limit*. For the value 3 that is `specialize h 3 (by norm_num)`{say: specialize h, 3, by norm num}.

```exercise
id: with-a-condition
```

## Smaller than every positive number

> A real number x with |x| < ε for every positive ε is 0.

The argument is by contradiction. Suppose x is not 0. Then |x| is itself a positive number, so it may be used as the ε. The fact then says |x| < |x|, which is impossible.

In Lean:

1. `by_contra hx`{say: by contra h x} supposes that x is not 0, as in Level 1.
2. `have hpos : 0 < |x| := by positivity`{say: have h pos, 0 is less than the size of x, by positivity}. Here `positivity` finds `hx` among the facts and uses it.
3. `specialize h |x| hpos`{say: specialize h, the size of x, h pos}: the value is |x|, and `hpos` is the proof that it is positive.
4. `linarith` sees that `h` now says |x| < |x|.

```exercise
id: only-zero
```

## The detour

The second step is the triangle inequality from *Absolute value and distance*, with x as the point in the middle:

|L − M| = |(L − x) + (x − M)| ≤ |L − x| + |x − M|

The two facts you are given are about |x − L| and |x − M|. The first has its subtraction the other way round, so turn it first: `rw [abs_sub_comm] at hL`{say: rewrite abs sub comm at h L} makes it a fact about |L − x|. Then write the chain as a `calc`, as you did there: `ring_nf` for the first link, `abs_add_le (L - x) (x - M)`{say: abs add L E, for L minus x and x minus M} for the second, and a last link `_ < ε` by `linarith`, which adds the two halves.

```exercise
id: detour
```

## Using a limit

Now the third step. Suppose a tends to L and to M, and let ε > 0. The fact `hL : TendsTo a L`{say: h L, a tends to L} is a "for every ε" fact, and you may ask it for any band you like. The detour needs each leg shorter than ε/2, so ask for ε/2. It is positive because ε is, and `linarith` proves that from `hε`.

```exercise
id: half-epsilon
```

What is left of `hL` is a "there exists", and `obtain ⟨N, hN⟩ := hL`{say: obtain N and h N from h L} takes out the N with its fact. Do the same with `hM`, and call its number K. Now there are two facts:

- `hN`: every n ≥ N has |a n − L| < ε/2.
- `hK`: every n ≥ K has |a n − M| < ε/2.

Both are "for every n" facts, and the detour needs one term that is close to both. Which n?

```exercise
id: which-n
```

The larger of N and K is written `max N K`. The library has the two facts about it that are needed:

```lean
example (N K : ℕ) : N ≤ max N K := le_max_left N K
example (N K : ℕ) : K ≤ max N K := le_max_right N K
```

The fact `hN` asks for a value of n and a proof that it is at least N, so it is specialized like this: `specialize hN (max N K) (le_max_left N K)`{say: specialize h N, at max N K, with l e max left N K}. After the same for `hK` with `le_max_right`{say: l e max right}, both facts are about the one term a (max N K).

The detour is the exercise *Close to both*. Here it is a theorem you may use, `close_to_both`{say: close to both}. Give it the point in the middle, then L, M and ε, then the two facts: `close_to_both (a (max N K)) L M ε hN hK`{say: close to both, at the term a of max N K, then L, M, epsilon, h N and h K}.

The whole plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}.
2. `specialize hL (ε / 2) (by linarith)`{say: specialize h L at epsilon over 2, by linarith}, then `obtain` its N.
3. The same for `hM`, with K.
4. Specialize `hN` and `hK` at `max N K`.
5. `exact close_to_both …`{say: exact, close to both, with what it needs}.

```exercise
id: closer-than-any
```

Beside the proof a textbook would print:

```widget
type: informal-formal
exercise: closer-than-any
steps:
  - "1: Let ε > 0."
  - "2-3: Since a tends to L, there is an N such that |a n − L| < ε/2 for every n ≥ N."
  - "4-5: Since a tends to M, there is a K such that |a n − M| < ε/2 for every n ≥ K."
  - "6-7: Let n be the larger of N and K. Then both hold for this n."
  - "8: By the triangle inequality, |L − M| ≤ |L − a n| + |a n − M| < ε/2 + ε/2 = ε."
caption: "The textbook then ends: since ε was any positive number, L = M. That last sentence is the next exercise."
```

## Only one limit

Everything is ready. You have proved that |L − M| is less than every positive ε, and that a number that small is 0. So L − M = 0, which is to say L = M.

Both results are theorems you may use here: `only_zero`{say: only zero} and `closer_than_any`{say: closer than any}. State the fact that L − M = 0 with `have`, and prove it on the lines set in under it. To prove it, `apply only_zero`{say: apply only zero}: that leaves the theorem's condition, that |L − M| < ε for every positive ε, which is exactly what `closer_than_any`{say: closer than any} says once it is given a, L, M and the two limits. After the `have`, the step from L − M = 0 to L = M is linear arithmetic.

```exercise
id: only-one-limit
```

So a sequence that has a limit has exactly one, and from now on it can be called **the limit** of the sequence.

Many textbooks prove this another way, by contradiction from the start. Suppose L and M are different, and take ε to be half the distance between them. The band of that half-width round L and the band round M do not overlap. But from some place on every term is in the first band, and from some place on every term is in the second, and no term can be in both. It is the same proof. The lemma about 0 takes ε to be |L − M|, and half of that is the textbook's ε. The textbook fixes its ε at the start, and here ε stays any positive number until the last step.

## What you used

- `specialize h x` gives a "for every" fact the value x. A fact with a condition, like `∀ ε > 0`{say: for every epsilon greater than 0}, takes the value and then a proof of the condition.
- A limit that is a fact lets you choose the ε. Here it was ε/2, once for each limit.
- `max N K` is the larger of two numbers, with `le_max_left`{say: l e max left} and `le_max_right`{say: l e max right}. From there on, both facts hold.
- The triangle inequality, by way of a term of the sequence, turns two distances of ε/2 into one of ε.
- A number smaller in size than every positive ε is 0.
