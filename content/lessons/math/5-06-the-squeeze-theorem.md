---
id: math-5-squeeze
title: The squeeze theorem
track: math
level: 5
order: 6
concepts: [squeeze]
summary: A sequence caught between two with the same limit has it too.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: after-abs-lt
    kind: predict
    title: Bars into two bounds
    says: The distance from x to L is less than ε. Say that without the bars.
    statement: "(x L ε : ℝ) (h : |x - L| < ε) : L - ε < x"
    move: rw [abs_lt] at h
    options:
      - "x L ε : ℝ\nh : -ε < x - L ∧ x - L < ε\n⊢ L - ε < x"
      - "x L ε : ℝ\nh : -ε < x - L\n⊢ L - ε < x"
      - "x L ε : ℝ\nh : x - L < ε ∨ L - x < ε\n⊢ L - ε < x"
    solution: "x L ε : ℝ\nh : -ε < x - L ∧ x - L < ε\n⊢ L - ε < x"
  - id: between
    title: Caught between two numbers
    mode: typed
    says: If x and z are both within ε of L, and y lies between x and z, then y is within ε of L.
    statement: "(x y z L ε : ℝ) (hx : |x - L| < ε) (hz : |z - L| < ε) (hxy : x ≤ y) (hyz : y ≤ z) : |y - L| < ε"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint]
    solution: |
      rw [abs_lt] at hx hz ⊢
      constructor
      · linarith
      · linarith
  - id: squeeze
    title: The squeeze theorem
    mode: typed
    says: If a and c both tend to L, and every term of b lies between the terms of a and c at the same place, then b tends to L.
    statement: "(a b c : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) (hc : TendsTo c L) (hab : ∀ n, a n ≤ b n) (hbc : ∀ n, b n ≤ c n) : TendsTo b L"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist*", "*tendsto*", "*Tendsto*", "*squeeze*"]
    solution: |
      intro ε hε
      obtain ⟨N, hN⟩ := ha ε hε
      obtain ⟨K, hK⟩ := hc ε hε
      use max N K
      intro n hn
      specialize hN n (le_of_max_le_left hn)
      specialize hK n (le_of_max_le_right hn)
      specialize hab n
      specialize hbc n
      rw [abs_lt] at hN hK ⊢
      constructor
      · linarith
      · linarith
  - id: two-limits
    kind: flaw
    title: Where it breaks
    says: A proof that the sequence whose term at place n is sin n tends to 0.
    steps:
      - "For every n, −1 ≤ sin n ≤ 1."
      - "The sequence that is −1 at every place has a limit, and so has the sequence that is 1 at every place."
      - "So sin n is caught between two sequences that have limits."
      - "By the squeeze theorem, sin n has a limit too, and since its terms lie on both sides of 0, that limit is 0."
    flaw: 4
    why: "The squeeze theorem needs the two outer sequences to tend to the same number. Here one tends to −1 and the other to 1, so all it leaves is that the terms stay between −1 and 1, which step 1 said already. The first three steps are true. In fact sin n has no limit at all."
  - id: sine
    title: sin n over n + 1
    mode: typed
    says: The sequence whose term at place n is sin n / (n + 1) tends to 0.
    statement: ": TendsTo (fun n => Real.sin n / ((n : ℝ) + 1)) 0"
    given: |
      theorem squeeze (a b c : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) (hc : TendsTo c L)
          (hab : ∀ n, a n ≤ b n) (hbc : ∀ n, b n ≤ c n) : TendsTo b L := by
        intro ε hε
        obtain ⟨N, hN⟩ := ha ε hε
        obtain ⟨K, hK⟩ := hc ε hε
        use max N K
        intro n hn
        specialize hN n (le_of_max_le_left hn)
        specialize hK n (le_of_max_le_right hn)
        specialize hab n
        specialize hbc n
        rw [abs_lt] at hN hK ⊢
        constructor
        · linarith
        · linarith
      theorem one_over : TendsTo (fun n => 1 / ((n : ℝ) + 1)) 0 := by
        intro ε hε
        obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)
        use N
        intro n hn
        rify at hn
        rw [sub_zero, abs_of_pos (by positivity)]
        rw [div_lt_comm₀ (by positivity) hε]
        linarith
      theorem neg_one_over : TendsTo (fun n => -1 / ((n : ℝ) + 1)) 0 := by
        intro ε hε
        obtain ⟨N, hN⟩ := one_over ε hε
        use N
        intro n hn
        specialize hN n hn
        rw [sub_zero] at hN ⊢
        have h : -1 / ((n : ℝ) + 1) = -(1 / ((n : ℝ) + 1)) := by ring
        show |-1 / ((n : ℝ) + 1)| < ε
        rw [h, abs_neg]
        exact hN
    forbid: [simp, simpa, simp_all, grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, exists_nat_gt, "*dist*", "*tendsto*", "*Tendsto*", "*Archimedean*", "*archimedean*"]
    solution: |
      apply squeeze _ _ _ 0 neg_one_over one_over
      · intro n
        gcongr
        exact Real.neg_one_le_sin n
      · intro n
        gcongr
        exact Real.sin_le_one n
  - id: alternating
    title: A sequence that changes sign
    mode: typed
    says: The sequence whose term at place n is (−1) to the power n, divided by n + 1, tends to 0.
    statement: ": TendsTo (fun n => (-1) ^ n / ((n : ℝ) + 1)) 0"
    given: |
      theorem squeeze (a b c : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) (hc : TendsTo c L)
          (hab : ∀ n, a n ≤ b n) (hbc : ∀ n, b n ≤ c n) : TendsTo b L := by
        intro ε hε
        obtain ⟨N, hN⟩ := ha ε hε
        obtain ⟨K, hK⟩ := hc ε hε
        use max N K
        intro n hn
        specialize hN n (le_of_max_le_left hn)
        specialize hK n (le_of_max_le_right hn)
        specialize hab n
        specialize hbc n
        rw [abs_lt] at hN hK ⊢
        constructor
        · linarith
        · linarith
      theorem one_over : TendsTo (fun n => 1 / ((n : ℝ) + 1)) 0 := by
        intro ε hε
        obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)
        use N
        intro n hn
        rify at hn
        rw [sub_zero, abs_of_pos (by positivity)]
        rw [div_lt_comm₀ (by positivity) hε]
        linarith
      theorem neg_one_over : TendsTo (fun n => -1 / ((n : ℝ) + 1)) 0 := by
        intro ε hε
        obtain ⟨N, hN⟩ := one_over ε hε
        use N
        intro n hn
        specialize hN n hn
        rw [sub_zero] at hN ⊢
        have h : -1 / ((n : ℝ) + 1) = -(1 / ((n : ℝ) + 1)) := by ring
        show |-1 / ((n : ℝ) + 1)| < ε
        rw [h, abs_neg]
        exact hN
      theorem sign_le_one (n : ℕ) : (-1 : ℝ) ^ n ≤ 1 :=
        (abs_le.mp (abs_neg_one_pow n).le).2
      theorem neg_one_le_sign (n : ℕ) : -1 ≤ (-1 : ℝ) ^ n :=
        (abs_le.mp (abs_neg_one_pow n).le).1
    forbid: [simp, simpa, simp_all, grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, exists_nat_gt, "*dist*", "*tendsto*", "*Tendsto*", "*Archimedean*", "*archimedean*"]
    solution: |
      apply squeeze _ _ _ 0 neg_one_over one_over
      · intro n
        gcongr
        exact neg_one_le_sign n
      · intro n
        gcongr
        exact sign_le_one n
  - id: from-some-place
    title: Caught only from some place on
    mode: typed
    says: If a and c both tend to L, and from place M on every term of b lies between the terms of a and c at the same place, then b tends to L.
    statement: "(a b c : ℕ → ℝ) (L : ℝ) (M : ℕ) (ha : TendsTo a L) (hc : TendsTo c L) (hab : ∀ n ≥ M, a n ≤ b n) (hbc : ∀ n ≥ M, b n ≤ c n) : TendsTo b L"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist*", "*tendsto*", "*Tendsto*", "*squeeze*"]
    solution: |
      intro ε hε
      obtain ⟨N, hN⟩ := ha ε hε
      obtain ⟨K, hK⟩ := hc ε hε
      use max M (max N K)
      intro n hn
      specialize hab n (le_of_max_le_left hn)
      specialize hbc n (le_of_max_le_left hn)
      specialize hN n (le_of_max_le_left (le_of_max_le_right hn))
      specialize hK n (le_of_max_le_right (le_of_max_le_right hn))
      rw [abs_lt] at hN hK ⊢
      constructor
      · linarith
      · linarith
---

So far every limit was proved by finding an N for the sequence itself. For 1/(n + 1) that was easy. For the sine of n over n + 1 it looks harder: the sine of n wanders with no pattern. But you do not need to know where it is. The sine of anything is between −1 and 1, so the term is between −1/(n + 1) and 1/(n + 1), and both of those tend to 0. A sequence caught between two that go to the same place has nowhere else to go.

That is the **squeeze theorem**, and it is how most limits are proved in practice.

## The picture

Here is sin x / x with the two curves that hold it, 1/x above and −1/x below. Move the point to the right.

```widget
type: plot
functions: ["sin(x)/x", "1/x", "-1/x"]
x: [1, 40]
y: [-1, 1]
domain: [1, 40]
trace: 5
caption: "sin x / x never leaves the space between 1/x and −1/x, and that space closes."
```

The middle curve keeps crossing from one side of 0 to the other, and nothing about it settles down except its size. The outer two are simple, and they close like a pair of jaws. Whatever the middle one does, it does it in a space that shrinks to nothing.

## One place, three numbers

Take the picture at one place n. There are three numbers, x ≤ y ≤ z, and a target L. If the two outer numbers are within ε of L, so is the middle one: y cannot be further above L than z is, or further below than x is.

To prove that, the bars have to come off. *Absolute value and distance* had the fact for it: |t| < ε says the same as −ε < t and t < ε. The library calls it `abs_lt`{say: abs L T}, and it is a "says the same as", so `rw` can use it on a fact or on the goal.

```exercise
id: after-abs-lt
```

The fact has become an "and" of two bounds, and `linarith` reads both parts of an "and" in a fact without being told. An "and" in the goal still has to be split with `constructor`.

Now the three numbers. One line can rewrite all three places at once: `rw [abs_lt] at hx hz ⊢`{say: rewrite abs L T at h x, h z and the goal}, where `⊢` stands for the goal. Then split the goal, and each half is arithmetic.

```exercise
id: between
```

Look at which facts each half used. The lower bound on y came from x, and the upper bound from z. Each outer number does one job.

## The theorem

> If a tends to L and c tends to L, and a n ≤ b n ≤ c n for every n, then b tends to L.

The proof is the one for a sum in *Sums and products of limits*, with a different last step. Let ε > 0. The limit of a gives a place N from which a n is within ε of L, and the limit of c gives a place K. From the larger of the two on, both hold, and b n is caught between two numbers within ε of L. That is the exercise you just did.

Nothing has to be halved this time. Both outer sequences are asked for ε itself.

The plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}.
2. Get N from `ha` and K from `hc`. You can specialize and then `obtain`, or do both in one line: `obtain ⟨N, hN⟩ := ha ε hε`{say: obtain N and h N from h a at epsilon and h epsilon}.
3. `use max N K`, then `intro n hn`.
4. Specialize `hN` and `hK` at n, with `le_of_max_le_left hn`{say: l e of max l e left, h n} and `le_of_max_le_right hn`{say: l e of max l e right, h n}. Specialize `hab`{say: h a b} and `hbc`{say: h b c} at n as well, so that `linarith` has the two inequalities about this n in front of it.
5. Take the bars off everywhere with `abs_lt`{say: abs L T}, split, and finish each half with `linarith`.

```exercise
id: squeeze
```

The middle sequence was never asked for anything. All that is known about b is where its terms lie, and that was enough.

## The two limits must agree

The theorem has a condition that is easy to forget. Here is a proof that forgets it.

```exercise
id: two-limits
```

Being bounded is not having a limit. The jaws have to close.

## Using it

With the theorem in hand, a limit is proved in three parts: give the facts that the two outer sequences tend to L, then prove the lower bound, then prove the upper bound. No ε appears, and no N.

For sin n / (n + 1) the outer sequences are −1/(n + 1) and 1/(n + 1). Both tend to 0: the second is the limit from *Proving a limit*, and the first is the same sequence with its sign changed. They are given to you as `one_over`{say: one over} and `neg_one_over`{say: neg one over}, and the squeeze theorem as `squeeze`.

The first line hands the goal to the theorem:

```lean
apply squeeze _ _ _ 0 neg_one_over one_over
```

The theorem takes the three sequences, then the limit, then the two facts about the outer sequences. An underscore `_`{say: } in a place leaves it for Lean to work out. Here it can: it reads the outer sequences off `neg_one_over`{say: neg one over} and `one_over`{say: one over}, and the middle one off the goal. What is left are two goals, the two bounds, each "for every n".

Take the first. After `intro n` it says

−1 / (n + 1) ≤ sin n / (n + 1)

Lean writes the sine as `Real.sin ↑n`{say: real dot sine of n as a real number}. Both sides are something divided by the same positive number, so it is enough to compare the tops: −1 ≤ sin n. The move for "the same on both sides, so compare the parts that differ" is `gcongr`, from *Chains*. It leaves −1 ≤ sin n, and the library has that as `Real.neg_one_le_sin`{say: real dot neg one l e sine}. The other bound is `Real.sin_le_one`{say: real dot sine l e one}. Each takes the number inside the sine, here n.

```exercise
id: sine
```

Now a sequence that changes sign at every step: `(-1) ^ n / (n + 1)`{say: minus one to the power n, divided by n plus 1}. Its terms are 1, −1/2, 1/3, −1/4, and so on. The top is always 1 or −1, so the same two outer sequences hold it. The two bounds on the top are given as `neg_one_le_sign`{say: neg one l e sign} and `sign_le_one`{say: sign l e one}; each takes n. The first line is the same as before.

```exercise
id: alternating
```

Two limits, and the only thing that changed between the proofs was the name of the bound on the top. Any sequence of the form (something between −1 and 1) / (n + 1) goes the same way.

## Only from some place on

A limit is about what happens far along the sequence, and its first terms do not matter. So the squeeze should not need its bounds at every place. It is enough that they hold from some place M on.

The proof changes in one way: n must now be past three places, M, N and K, and the place to give is `max M (max N K)`{say: max of M and max N K}. Getting back from it works as in the product law. `le_of_max_le_left hn`{say: l e of max l e left, h n} gives n ≥ M, and `le_of_max_le_right hn`{say: l e of max l e right, h n} gives n ≥ max N K, which the same two facts take apart once more.

```exercise
id: from-some-place
```

This is the form to remember. A bound that fails for the first hundred terms squeezes just as well.

## What you used

- `abs_lt`{say: abs L T} turns |t| < ε into −ε < t and t < ε, in a fact or in the goal. `rw [abs_lt] at hx hz ⊢`{say: rewrite abs L T at h x, h z and the goal} does several places in one line.
- The squeeze theorem: if a and c tend to L and a n ≤ b n ≤ c n, then b tends to L. Ask both outer sequences for ε and give `max N K`.
- The outer sequences must have the same limit.
- To use it, give the two facts about the outer sequences, then prove the two bounds. `gcongr` compares two fractions with the same bottom by their tops.
- The bounds are only needed from some place on.
