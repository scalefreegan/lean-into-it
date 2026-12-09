---
id: math-5-limit-proofs
title: Proving a limit
track: math
level: 5
order: 3
concepts: [limit-proofs]
summary: Choose N from ε on scratch paper, then write the proof forwards; 1/(n + 1) tends to 0.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
  noncomputable def u (n : ℕ) : ℝ := 1 / ((n : ℝ) + 1)
  noncomputable def v (n : ℕ) : ℝ := 2 / ((n : ℝ) + 1)
exercises:
  - id: turn-it-over
    title: Turn the fraction over
    mode: typed
    says: Suppose ε and x are positive and 1/ε < x. Then 1/x < ε.
    statement: "(ε x : ℝ) (hε : 0 < ε) (hx : 0 < x) (h : 1 / ε < x) : 1 / x < ε"
    forbid: [simp, simp_all, simpa, field_simp, aesop, grind, bound, exact?, apply?, rw?, hint]
    solution: |
      rw [div_lt_comm₀ hx hε]
      exact h
  - id: a-number-above
    title: A natural number above
    mode: typed
    says: Whatever the real number ε, some natural number is greater than 1/ε.
    statement: "(ε : ℝ) : ∃ N : ℕ, 1 / ε < N"
    forbid: [simp, aesop, grind, exact?, apply?, hint]
    solution: |
      exact exists_nat_gt (1 / ε)
  - id: among-the-reals
    title: The same fact, among the reals
    mode: typed
    says: Suppose N and n are natural numbers with n ≥ N, and the real number x is less than N. Then x is less than n.
    statement: "(N n : ℕ) (x : ℝ) (hn : n ≥ N) (hN : x < N) : x < n"
    forbid: [aesop, grind, exact?, apply?, hint]
    solution: |
      rify at hn
      linarith
  - id: bars-off
    title: Take the bars off
    mode: typed
    says: The distance from 1/(n + 1) to 0 is 1/(n + 1).
    statement: "(n : ℕ) : |1 / ((n : ℝ) + 1) - 0| = 1 / ((n : ℝ) + 1)"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      rw [sub_zero, abs_of_pos (by positivity)]
  - id: after-obtain
    kind: predict
    title: Name the N
    says: The sequence u tends to 0. Let ε be given; now take a natural number above 1/ε.
    statement: ": TendsTo u 0"
    before: |
      intro ε hε
    move: obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)
    options:
      - "ε : ℝ\nhε : ε > 0\nN : ℕ\nhN : 1 / ε < ↑N\n⊢ ∃ N, ∀ n ≥ N, |u n - 0| < ε"
      - "ε : ℝ\nhε : ε > 0\nN : ℕ\nhN : 1 / ε < ↑N\n⊢ ∀ n ≥ N, |u n - 0| < ε"
      - "ε : ℝ\nhε : ε > 0\nN : ℕ\nhN : ↑N < 1 / ε\n⊢ ∃ N, ∀ n ≥ N, |u n - 0| < ε"
    solution: "ε : ℝ\nhε : ε > 0\nN : ℕ\nhN : 1 / ε < ↑N\n⊢ ∃ N, ∀ n ≥ N, |u n - 0| < ε"
  - id: one-over-n
    title: 1/(n + 1) tends to 0
    mode: typed
    says: The sequence u, whose term at place n is 1/(n + 1), tends to 0.
    statement: ": TendsTo u 0"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, "*tendsto*", "*Tendsto*"]
    solution: |
      intro ε hε
      obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)
      use N
      intro n hn
      rify at hn
      unfold u
      rw [sub_zero, abs_of_pos (by positivity)]
      rw [div_lt_comm₀ (by positivity) hε]
      linarith
  - id: which-n
    kind: fill
    title: Another sequence, another N
    says: The sequence v, whose term at place n is 2/(n + 1), tends to 0.
    statement: ": TendsTo v 0"
    proof: |
      intro ε hε
      obtain ⟨N, hN⟩ := exists_nat_gt (<gap>)
      use N
      intro n hn
      rify at hn
      unfold v
      rw [sub_zero, abs_of_pos (by positivity)]
      rw [div_lt_comm₀ (by positivity) hε]
      linarith
    options:
      - "1 / ε"
      - "2 / ε"
      - "ε / 2"
    solution: "2 / ε"
  - id: constant-from-k
    title: Constant from some place on
    mode: typed
    says: A sequence whose terms are all L from place K on tends to L.
    statement: "(a : ℕ → ℝ) (L : ℝ) (K : ℕ) (h : ∀ n ≥ K, a n = L) : TendsTo a L"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      intro ε hε
      use K
      intro n hn
      rw [h n hn, sub_self, abs_zero]
      exact hε
---

*Epsilon and N* gave the definition and left one thing hanging. To show that a sequence tends to L, the prover must answer every ε with an N, and a picture cannot do that. A proof can, because it does not answer each ε separately. It gives a recipe: a way to get N from ε, whatever ε is.

This lesson proves that 1/(n + 1) tends to 0. Finding the recipe and writing the proof are two separate jobs, and they run in opposite directions.

## Scratch work

Start from what is wanted and work backwards. This part is not the proof. It is how you find out what to write.

- We want 1/(n + 1) < ε.
- Both sides are positive, so that is the same as 1/ε < n + 1: the bottom of the fraction and the other side have changed places.
- So it is enough that n is more than 1/ε.
- So choose N to be a natural number greater than 1/ε. Then every n ≥ N is more than 1/ε as well.

Try it against the picture. With ε = 0.1 the recipe says N must be greater than 10, so 11 will do. The picture finds 10, because it looks for the first N that works. The recipe does not need the first one.

```widget
type: sequence-limit
term: "1/(n+1)"
limit: 0
epsilon: 0.1
start: 0
count: 60
caption: "When the picture finds an N, compare it with 1/ε. Any natural number above 1/ε is at or past it."
```

The proof runs the other way: it starts from ε, names N, and arrives at 1/(n + 1) < ε. It needs four small things first, and each is an exercise. Three of them are the lines that stood under your answer in *Epsilon and N*; the fourth is how N is found when ε is not a number you know.

## Four tools

**Turning a fraction over.** The second line of the scratch work is a library fact, `div_lt_comm₀`{say: div l t comm zero}:

```lean
example (a b c : ℝ) (hb : 0 < b) (hc : 0 < c) : a / b < c ↔ a / c < b :=
  div_lt_comm₀ hb hc
```

It says that the bottom of the fraction and the other side may change places, so long as both are positive. It is an "exactly when", so `rw` can use it to replace a goal of the first form by the second. The fact has two conditions, and you hand it their proofs in order, after its name: first that the bottom of the fraction is positive, then that the other side is. The small 0 that ends the name is typed `\0`{say: backslash zero} then a space.

```exercise
id: turn-it-over
```

**A natural number above any real number.** However large a real number is, some natural number is larger. This is called the **Archimedean property**, and the choice of N depends on it. The library has it as `exists_nat_gt`{say: exists nat g t}: for any real x, `exists_nat_gt x`{say: exists nat g t of x} is a proof that there is a natural number n with x < n. When x is a formula, put it in brackets.

```exercise
id: a-number-above
```

**From natural numbers to real numbers.** After `intro n hn`, the fact about n is `hn : n ≥ N`, a comparison of two natural numbers. Everything else in the proof is about real numbers, where N and n appear as `↑N`{say: N as a real number} and `↑n`{say: n as a real number}. To `linarith` those are different things from N and n, and it will not connect them. The move `rify at hn`{say: rify at h n} restates the fact among the real numbers: it becomes `↑N ≤ ↑n`{say: N as a real number is at most n as a real number}. The `at hn` is needed, since it is the fact that is restated, not the goal.

```exercise
id: among-the-reals
```

That one move is all this level needs for passing from ℕ to ℝ.

**Taking the bars off.** The definition speaks of |a n − L|, and here that is |1/(n + 1) − 0|. First `sub_zero` removes the "− 0". Then the library's `abs_of_pos`{say: abs of pos} says that |x| = x when x is positive. It has a condition, that x is positive, and there is no fact to hand it. So write the proof where the fact would go: `abs_of_pos (by positivity)`{say: abs of pos, by positivity}. The brackets hold a small proof, and Lean works out what it has to prove.

```exercise
id: bars-off
```

## The proof, forwards

Now the proof itself. In this lesson the sequence is called u:

```lean
noncomputable def u (n : ℕ) : ℝ := 1 / ((n : ℝ) + 1)
```

Let ε > 0 be given. The recipe says: take a natural number above 1/ε. `exists_nat_gt (1 / ε)`{say: exists nat g t of 1 over epsilon} proves that there is one, and `obtain ⟨N, hN⟩ := …`{say: obtain N and h N from it} takes it out, with its fact, as you did with any "there exists" in Level 1.

```exercise
id: after-obtain
```

The N in the goal is still the one to be chosen. `use N` chooses yours.

The rest is the four tools in order. Here is the whole plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}, then `obtain` the N above 1/ε.
2. `use N`, then `intro n hn`, then `rify at hn`{say: rify at h n}.
3. `unfold u`, to see the term. Until then `positivity` cannot tell that u n is positive.
4. Take the bars off with `sub_zero` and `abs_of_pos (by positivity)`{say: abs of pos, by positivity}. The goal is now 1/(n + 1) < ε.
5. Turn it over with `div_lt_comm₀ (by positivity) hε`{say: div l t comm zero, by positivity, h epsilon}. The first condition is that n + 1 is positive, and no fact says so, so it too is proved on the spot. The goal is now 1/ε < n + 1.
6. `linarith` finishes: 1/ε < N by `hN`, and N ≤ n by `hn`.

```exercise
id: one-over-n
```

Set beside the proof a textbook would print, nearly every line has its sentence.

```widget
type: informal-formal
exercise: one-over-n
steps:
  - "1: Let ε > 0."
  - "2: Choose a natural number N greater than 1/ε."
  - "3-4: Let n ≥ N. We must show that |1/(n + 1) − 0| < ε."
  - "6-7: Since 1/(n + 1) is positive, its distance from 0 is 1/(n + 1) itself."
  - "8-9: Now n + 1 > N > 1/ε, so 1/(n + 1) < ε."
caption: "The textbook never says that N and n are now being used as real numbers. Lean needs that said: line 5."
```

Notice what the finished proof does not contain: the scratch work. A reader is told to choose N above 1/ε and is not told why until the last line, where it turns out to be exactly what is needed. Textbook limit proofs all read like this, and the way to read one is to ask what scratch work lies behind the choice of N.

## A different sequence

Change the sequence and the scratch work changes, and with it the choice of N. Let v have 2/(n + 1) at place n. Do the scratch work first: we want 2/(n + 1) < ε. Which number must N be above?

```exercise
id: which-n
```

Apart from the name of the sequence, every other line of the proof stayed as it was. In a limit proof the choice of N is where the thinking is.

## When no arithmetic is needed

Last, a sequence about which almost nothing is known: only that from place K on, every term is L. Its early terms may be anything at all, and the limit does not care, since the definition only speaks of the terms from some place on. Here the recipe for N ignores ε altogether. The steps are those of the constant sequence in *Epsilon and N*, with two changes: N is now K, not 0, and the fact `h` needs to be told that n ≥ K before it gives the equation, so it is `h n hn`.

```exercise
id: constant-from-k
```

## What you used

- Scratch work runs backwards from |a n − L| < ε to a condition on n. The proof runs forwards from ε to N to the inequality.
- `exists_nat_gt x`{say: exists nat g t of x}: there is a natural number above any real number. `obtain ⟨N, hN⟩ := …`{say: obtain N and h N from it} takes it out.
- `rify at hn`{say: rify at h n} restates a fact about natural numbers among the real numbers.
- `abs_of_pos`{say: abs of pos} takes the bars off a positive number, and `div_lt_comm₀`{say: div l t comm zero} turns a fraction over. A condition with no fact to hand is proved on the spot: `(by positivity)`{say: by positivity}.
