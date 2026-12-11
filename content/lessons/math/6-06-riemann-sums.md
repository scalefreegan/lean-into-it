---
id: math-6-integral
title: Riemann sums and the integral
track: math
level: 6
order: 6
concepts: [riemann-integral]
summary: Area as the limit of sums of rectangles, and the functions for which the limit exists.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
  noncomputable def leftSum (f : ℝ → ℝ) (n : ℕ) : ℝ :=
    ∑ i ∈ Finset.range n, f (i / n) * (1 / n)
  noncomputable def rightSum (f : ℝ → ℝ) (n : ℕ) : ℝ :=
    ∑ i ∈ Finset.range n, f ((i + 1) / n) * (1 / n)
exercises:
  - id: four-rectangles
    kind: truefalse
    title: Four rectangles
    says: The left sum of f x = x with four rectangles is 3/8.
    statement: ": leftSum (fun x => x) 4 = 3 / 8"
    truth: true
    why: "The left ends are 0, 1/4, 2/4 and 3/4, so the heights add up to 6/4. Each width is 1/4, and 6/4 times 1/4 is 6/16, which is 3/8: a little under the area 1/2, because each rectangle stops below the line."
    forbid: [aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      unfold leftSum
      norm_num [Finset.sum_range_succ]
  - id: gauss-real
    title: Gauss, among the reals
    mode: typed
    says: For every natural number n, twice the sum of the real numbers 0, 1, …, n − 1 is n(n − 1).
    statement: "(n : ℕ) : 2 * ∑ i ∈ Finset.range n, (i : ℝ) = n * (n - 1)"
    forbid: [simp_all, aesop, grind, exact?, apply?, rw?, hint, decide, nlinarith, polyrith, linear_combination, "*range_id*", "*Gauss*", "*integral*"]
    solution: |
      induction n with
      | zero => norm_num
      | succ k ih =>
        rw [Finset.sum_range_succ, mul_add, ih]
        push_cast
        ring
  - id: after-pull-out
    kind: predict
    title: Take the common factors out
    says: Every term of the left sum of f x = x is i/n times 1/n. Take both factors out of the sum.
    statement: "(n : ℕ) (hn : 0 < n) : leftSum (fun x => x) n = (n - 1) / (2 * n)"
    before: |
      unfold leftSum
    move: rw [← Finset.sum_mul, ← Finset.sum_div]
    options:
      - "n : ℕ\nhn : 0 < n\n⊢ (∑ i ∈ Finset.range n, ↑i) / ↑n * (1 / ↑n) = (↑n - 1) / (2 * ↑n)"
      - "n : ℕ\nhn : 0 < n\n⊢ (∑ i ∈ Finset.range n, ↑i / ↑n) * (1 / ↑n) = (↑n - 1) / (2 * ↑n)"
      - "n : ℕ\nhn : 0 < n\n⊢ ∑ i ∈ Finset.range n, ↑i * (1 / ↑n) / ↑n = (↑n - 1) / (2 * ↑n)"
    solution: "n : ℕ\nhn : 0 < n\n⊢ (∑ i ∈ Finset.range n, ↑i) / ↑n * (1 / ↑n) = (↑n - 1) / (2 * ↑n)"
  - id: left-sum-x
    title: Every left sum of x
    mode: typed
    says: For n at least 1, the left sum of f x = x with n rectangles is (n − 1) divided by 2n.
    statement: "(n : ℕ) (hn : 0 < n) : leftSum (fun x => x) n = (n - 1) / (2 * n)"
    given: |
      theorem gauss_real (n : ℕ) : 2 * ∑ i ∈ Finset.range n, (i : ℝ) = n * (n - 1) := by
        induction n with
        | zero => norm_num
        | succ k ih =>
          rw [Finset.sum_range_succ, mul_add, ih]
          push_cast
          ring
    forbid: [simp, simp_all, simpa, aesop, grind, exact?, apply?, rw?, hint, nlinarith, polyrith, "*range_id*", "*Gauss*", "*integral*"]
    solution: |
      unfold leftSum
      rw [← Finset.sum_mul, ← Finset.sum_div]
      have h := gauss_real n
      have hn' : (n : ℝ) ≠ 0 := by positivity
      field_simp
      linarith
  - id: tends-to-half
    title: The left sums tend to 1/2
    mode: typed
    says: The left sums of f x = x tend to 1/2.
    statement: ": TendsTo (fun n => leftSum (fun x => x) n) (1 / 2)"
    given: |
      theorem gauss_real (n : ℕ) : 2 * ∑ i ∈ Finset.range n, (i : ℝ) = n * (n - 1) := by
        induction n with
        | zero => norm_num
        | succ k ih =>
          rw [Finset.sum_range_succ, mul_add, ih]
          push_cast
          ring
      theorem left_sum_x (n : ℕ) (hn : 0 < n) : leftSum (fun x => x) n = (n - 1) / (2 * n) := by
        unfold leftSum
        rw [← Finset.sum_mul, ← Finset.sum_div]
        have h := gauss_real n
        have hn' : (n : ℝ) ≠ 0 := by positivity
        field_simp
        linarith
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, nlinarith, polyrith, "*tendsto*", "*Tendsto*", "*nhds*", "*integral*"]
    solution: |
      intro ε hε
      obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)
      use N
      intro n hn
      rify at hn
      have hn0 : (0 : ℝ) < n := by
        have : 0 < 1 / ε := by positivity
        linarith
      show |leftSum (fun x => x) n - 1 / 2| < ε
      rw [left_sum_x n (by exact_mod_cast hn0)]
      have h : ((n : ℝ) - 1) / (2 * n) - 1 / 2 = -(1 / (2 * n)) := by
        field_simp
        ring
      rw [h, abs_neg, abs_of_pos (by positivity), div_lt_comm₀ (by positivity) hε]
      linarith
  - id: left-below-right
    title: Left below right
    mode: typed
    says: For an increasing f, every left sum is at most the right sum with the same number of rectangles.
    statement: "(f : ℝ → ℝ) (hf : Monotone f) (n : ℕ) : leftSum f n ≤ rightSum f n"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, gcongr, exact?, apply?, rw?, hint, "*integral*"]
    solution: |
      unfold leftSum rightSum
      apply Finset.sum_le_sum
      intro i hi
      apply mul_le_mul_of_nonneg_right
      · apply hf
        apply div_le_div_of_nonneg_right
        · linarith
        · positivity
      · positivity
  - id: no-area
    kind: flaw
    title: An area of 1
    says: A proof that the function which is 1 at every rational number and 0 at every other has area 1 between 0 and 1.
    steps:
      - "Every left end i divided by n is a fraction, so a rational number, and there the function is 1. So every rectangle of the left sum has height 1."
      - "So every left sum is n rectangles of height 1 and width 1 divided by n, which is 1, and the left sums tend to 1."
      - "So the area under the function between 0 and 1 is 1."
    flaw: 3
    why: "The first two steps are true. But the integral asks that the sums tend to the same number however the height of each strip is chosen from the function's values in it, and every strip also holds irrational numbers, where the function is 0. Choosing those gives sums that are all 0. Two choices, two limits: this function has no Riemann integral."
  - id: mathlib-agrees
    title: Mathlib agrees
    mode: typed
    says: Mathlib's integral of x from 0 to 1 is 1/2.
    statement: ": ∫ x in (0 : ℝ)..1, x = 1 / 2"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      rw [integral_id]
      ring
---

The area of a rectangle is its width times its height, and nobody needs a theorem for that. The area under a curve is another matter. The idea that settles it is old: cover the region with thin rectangles, add up their areas, and let the rectangles get thinner. If the totals settle on a number, that number is the area.

"Settle on a number" is Level 5's limit. This lesson makes the totals into a sequence, proves that for f x = x on 0 to 1 they tend to 1/2, and then says which functions have such a limit at all.

## Rectangles

Cut the stretch from 0 to 1 into n strips of equal width, 1 divided by n. The strip number i (counting from 0) runs from i divided by n to i + 1 divided by n. Over each strip stand a rectangle as tall as f at the strip's left end. Their total area is the **left sum**:

```lean say: The left sum of f with n rectangles: the sum, for i in the range n, of f at i over n, times 1 over n.
noncomputable def leftSum (f : ℝ → ℝ) (n : ℕ) : ℝ :=
  ∑ i ∈ Finset.range n, f (i / n) * (1 / n)
```

The sum is Level 2's: `Finset.range n` is 0, 1, …, n − 1, one i for each strip. Taking each height at the right end instead gives the **right sum**, `rightSum`, the same with `f ((i + 1) / n)`{say: f at i plus 1 over n}. These sums are called **Riemann sums**, after Bernhard Riemann, who made the idea exact in 1854.

Everything here runs from 0 to 1, which keeps the formulas short. From a to b the widths are (b − a) divided by n and the left ends are a + i times that width; nothing else changes.

```widget
type: riemann-sum
function: "x"
from: 0
to: 1
n: 8
rule: left
caption: "Left rectangles under the line y = x from 0 to 1. Each stops below the line, so the total is a little under the area 1/2. Slide n up and the gap closes."
```

With four strips, the left ends are 0, 1/4, 2/4 and 3/4. Before you work it out, is the left sum 3/8?

```exercise
id: four-rectangles
```

For a particular n the sum can be worked out. The limit needs a formula for every n at once.

## A formula for every n

The left sum of x has the term i divided by n, times 1 divided by n, for each i. Both factors 1 divided by n are the same in every term, so they can come out of the sum, which leaves 0 + 1 + … + (n − 1). That is Gauss's sum from *Adding up*, one place shorter, and here its terms are real numbers. Prove it again, in that form. The steps are the Level 2 ones: `induction`, then `Finset.sum_range_succ` to split off the last term. One step is new: the numbers are written `↑k`{say: k as a real number}, and `push_cast` rewrites `↑(k + 1)`{say: k plus 1, as a real number} as `↑k + 1`{say: k as a real number, plus 1} so that `ring` can finish.

```exercise
id: gauss-real
```

Now take the factors out. Two library facts read backwards do it. `Finset.sum_mul`{say: finset sum mul} says that a sum times b is the sum of each term times b; read from right to left it takes a common factor out. `Finset.sum_div`{say: finset sum div} says the same for dividing.

```exercise
id: after-pull-out
```

What is left is Gauss's sum divided by n, times 1 divided by n. Gauss's sum is n(n − 1)/2, so the whole is (n − 1) divided by 2n. In Lean, `gauss_real` is given; `field_simp` clears the fractions, which needs n not 0, and `linarith` uses Gauss to finish.

```exercise
id: left-sum-x
```

## The limit

The left sums are (n − 1) divided by 2n, and their distance from 1/2 is 1 divided by 2n. That is less than ε once n is more than 1 divided by ε, which is more than is needed but is the scratch work of *Proving a limit* again. The plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}, then `obtain ⟨N, hN⟩ := exists_nat_gt (1 / ε)`{say: obtain N and h N from exists nat g t of 1 over epsilon}, `use N`, `intro n hn`, `rify at hn`{say: rify at h n}.
2. n is positive, since it is at least N, which is above the positive 1 divided by ε. Say so with a `have`, because `left_sum_x` needs it.
3. The goal still speaks of `(fun n => …) n`{say: the function applied to n}. `show |leftSum (fun x => x) n - 1 / 2| < ε`{say: show the distance from the left sum to a half is less than epsilon} restates it plainly, so that `rw` can use `left_sum_x`.
4. A `have` that (n − 1) divided by 2n, minus 1/2, is minus 1 divided by 2n: `field_simp`, then `ring`.
5. Then the end of *Proving a limit*: take the bars off, turn the fraction over, and finish. A minus sign inside the bars comes off with `abs_neg`{say: abs neg}.

```exercise
id: tends-to-half
```

So the area under y = x from 0 to 1 is 1/2: the triangle's half of the unit square, now as a limit.

## Squeezed

The right sums of x are (n + 1) divided by 2n, just above 1/2, by the same steps. For an increasing function this is the general picture. Each left rectangle stops at the lowest point of its strip and each right one reaches the highest, so the area lies between the left sum and the right sum. Prove the first half of that: the left sum is at most the right one.

`Finset.sum_le_sum`{say: finset sum le sum} says that a sum is at most another over the same range if each term is. After `apply` and `intro i hi`{say: intro i, h i}, the goal is one term. `mul_le_mul_of_nonneg_right`{say: mul le mul of nonneg right} compares the products, given that the common width is not negative; `hf` compares the heights, given the points in order; and `div_le_div_of_nonneg_right`{say: div le div of nonneg right} compares i divided by n with i + 1 divided by n, given that n is not negative. `gcongr` would make all these comparisons at once; it is switched off here so that the steps underneath show.

```exercise
id: left-below-right
```

The two sums differ by f(1) − f(0), divided by n: the rectangles that differ stack into one column of that width. That goes to 0. The area lies between the two sums, so for an increasing function both close in on it, one from below and one from above. This is Level 5's squeeze.

## When there is no area

Left ends and right ends are two choices. Riemann's definition allows any: in each strip, take the height at any point of it. A function has an **integral** when all these sums tend to the same number as the strips get thinner, however the points are chosen. For a continuous function they always do. For a function that jumps wildly, they may not.

```exercise
id: no-area
```

So the function that is 1 at rational numbers and 0 elsewhere has no Riemann integral. Other definitions of the integral, made later, give it one, and it is 0.

## Mathlib's integral

Mathlib writes the integral of f from a to b as `∫ x in a..b, f x`{say: the integral of f x, x from a to b}. It is built another way, by Lebesgue's method of measuring sets rather than by thin strips, and it covers more functions. For continuous functions it agrees with Riemann's. Its fact for f x = x is `integral_id`{say: integral i d}:

```lean
example (a b : ℝ) : ∫ x in a..b, x = (b ^ 2 - a ^ 2) / 2 :=
  integral_id
```

From 0 to 1 that should be 1/2, the number the left sums found. Check it: rewrite with that fact, then finish the arithmetic.

```exercise
id: mathlib-agrees
```

## What you used

- The left sum: n strips of width 1 divided by n, each as tall as f at its left end, added up with `∑ i ∈ Finset.range n`{say: the sum for i in the range n}.
- `push_cast` rewrites a number made in ℕ and cast to ℝ, such as `↑(k + 1)`{say: k plus 1, as a real number}, as `↑k + 1`{say: k as a real number, plus 1}.
- `Finset.sum_mul`{say: finset sum mul} and `Finset.sum_div`{say: finset sum div}, read backwards, take a common factor out of a sum; `Finset.sum_le_sum`{say: finset sum le sum} compares two sums term by term.
- The integral is the limit of the sums however the heights are chosen. A continuous function has one; the function that is 1 at the rationals and 0 elsewhere has none.
- Mathlib's `∫ x in a..b, f x`{say: the integral of f x, x from a to b} is built another way and agrees with the limit of the sums.
