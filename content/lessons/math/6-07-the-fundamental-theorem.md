---
id: math-6-fundamental-theorem
title: The fundamental theorem
track: math
level: 6
order: 7
concepts: [fundamental-theorem]
summary: Integrating undoes differentiating, and why the mean value theorem is the reason.
given: |
  theorem deriv_cube (x : ℝ) : HasDerivAt (fun x => x ^ 3 / 3) (x ^ 2) x := by
    have h := (hasDerivAt_pow 3 x).div_const 3
    convert h using 1
    ring
  theorem deriv_sq_half (x : ℝ) : HasDerivAt (fun x => x ^ 2 / 2) x x := by
    have h := (hasDerivAt_pow 2 x).div_const 2
    convert h using 1
    ring
  theorem deriv_neg_cos (x : ℝ) : HasDerivAt (fun x => -Real.cos x) (Real.sin x) x := by
    have h := (Real.hasDerivAt_cos x).neg
    convert h using 1
    ring
exercises:
  - id: between-a-and-b
    kind: read
    title: Where the derivative is needed
    statement: "(F f : ℝ → ℝ) (a b : ℝ) : ∀ x ∈ Set.uIcc a b, HasDerivAt F (f x) x"
    options:
      - F has derivative f x at every x between a and b, both ends included, whichever of a and b is smaller.
      - F has derivative f x at every x strictly between a and b.
      - F has derivative f x at every x from a up to b, and only when a ≤ b.
      - F has derivative f x at a and at b.
    solution: F has derivative f x at every x between a and b, both ends included, whichever of a and b is smaller.
    why: "Set.uIcc a b is the closed interval between a and b, taken in whichever order puts the smaller first: the u is for unordered. An integral from a to b makes sense either way round, so the theorem does not ask which is smaller."
  - id: continuous-integrable
    title: Continuous, so integrable
    mode: typed
    says: The function x² has an integral from 0 to 1.
    statement: ": IntervalIntegrable (fun x => x ^ 2) MeasureTheory.volume 0 1"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint, fun_prop, continuity, measurability, "*intervalIntegrable_*"]
    solution: |
      exact (continuous_pow 2).intervalIntegrable 0 1
  - id: after-the-theorem
    kind: predict
    title: What is left to compute
    says: The integral of x² from 0 to 1. Both conditions are in hand; now use the theorem.
    statement: ": ∫ x in (0 : ℝ)..1, x ^ 2 = 1 / 3"
    before: |
      have hd : ∀ x ∈ Set.uIcc (0 : ℝ) 1, HasDerivAt (fun x => x ^ 3 / 3) (x ^ 2) x := by
        intro x _
        exact deriv_cube x
      have hi : IntervalIntegrable (fun x => x ^ 2) MeasureTheory.volume 0 1 :=
        (continuous_pow 2).intervalIntegrable 0 1
    move: rw [intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi]
    options:
      - "hd : ∀ x ∈ Set.uIcc 0 1, HasDerivAt (fun x ↦ x ^ 3 / 3) (x ^ 2) x\nhi : IntervalIntegrable (fun x ↦ x ^ 2) MeasureTheory.volume 0 1\n⊢ 1 ^ 3 / 3 - 0 ^ 3 / 3 = 1 / 3"
      - "hd : ∀ x ∈ Set.uIcc 0 1, HasDerivAt (fun x ↦ x ^ 3 / 3) (x ^ 2) x\nhi : IntervalIntegrable (fun x ↦ x ^ 2) MeasureTheory.volume 0 1\n⊢ 0 ^ 3 / 3 - 1 ^ 3 / 3 = 1 / 3"
      - "hd : ∀ x ∈ Set.uIcc 0 1, HasDerivAt (fun x ↦ x ^ 3 / 3) (x ^ 2) x\nhi : IntervalIntegrable (fun x ↦ x ^ 2) MeasureTheory.volume 0 1\n⊢ 1 ^ 2 - 0 ^ 2 = 1 / 3"
    solution: "hd : ∀ x ∈ Set.uIcc 0 1, HasDerivAt (fun x ↦ x ^ 3 / 3) (x ^ 2) x\nhi : IntervalIntegrable (fun x ↦ x ^ 2) MeasureTheory.volume 0 1\n⊢ 1 ^ 3 / 3 - 0 ^ 3 / 3 = 1 / 3"
  - id: x-squared
    title: The area under x²
    mode: typed
    says: The integral of x² from 0 to 1 is 1/3.
    statement: ": ∫ x in (0 : ℝ)..1, x ^ 2 = 1 / 3"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, measurability, "*integral_pow*", "*integral_zpow*", "*integral_rpow*", "*integral_cpow*", "*integral_id*", "*integral_comp*"]
    solution: |
      have hd : ∀ x ∈ Set.uIcc (0 : ℝ) 1, HasDerivAt (fun x => x ^ 3 / 3) (x ^ 2) x := by
        intro x _
        exact deriv_cube x
      have hi : IntervalIntegrable (fun x => x ^ 2) MeasureTheory.volume 0 1 :=
        (continuous_pow 2).intervalIntegrable 0 1
      rw [intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi]
      ring
  - id: the-same-half
    title: The same half
    mode: typed
    says: The integral of x from 0 to 1 is 1/2, by the theorem this time.
    statement: ": ∫ x in (0 : ℝ)..1, x = 1 / 2"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, measurability, "*integral_pow*", "*integral_zpow*", "*integral_rpow*", "*integral_cpow*", "*integral_id*", "*integral_comp*"]
    solution: |
      have hd : ∀ x ∈ Set.uIcc (0 : ℝ) 1, HasDerivAt (fun x => x ^ 2 / 2) x x := by
        intro x _
        exact deriv_sq_half x
      have hi : IntervalIntegrable (fun x => x) MeasureTheory.volume 0 1 :=
        continuous_id.intervalIntegrable 0 1
      rw [intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi]
      ring
  - id: sine
    title: One arch of the sine
    mode: typed
    says: The area under one arch of the sine curve, from 0 to π, is 2.
    statement: ": ∫ x in (0 : ℝ)..Real.pi, Real.sin x = 2"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, measurability, "*integral_sin*", "*integral_comp*"]
    solution: |
      have hd : ∀ x ∈ Set.uIcc 0 Real.pi, HasDerivAt (fun x => -Real.cos x) (Real.sin x) x := by
        intro x _
        exact deriv_neg_cos x
      have hi : IntervalIntegrable Real.sin MeasureTheory.volume 0 Real.pi :=
        Real.continuous_sin.intervalIntegrable 0 Real.pi
      rw [intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi]
      rw [Real.cos_pi, Real.cos_zero]
      ring
  - id: negative-area
    kind: flaw
    title: A negative area
    says: A proof that the integral of 1 divided by x², from −1 to 1, is −2.
    steps:
      - "The derivative of −1 divided by x is 1 divided by x², wherever x is not 0."
      - "So by the fundamental theorem, the integral of 1 divided by x² from −1 to 1 is F(1) − F(−1), where F x is −1 divided by x."
      - "F(1) − F(−1) is −1 − 1, which is −2."
    flaw: 2
    why: "The theorem needs F to have a derivative at every point from −1 to 1, and F has none at 0, which lies between them. Nor does 1 divided by x² have an integral there: it grows without bound near 0, and the area under it is infinite. Step 1 and the arithmetic of step 3 are right. A positive function with a negative integral was the sign that something had gone wrong."
  - id: slope-of-the-area
    kind: read
    title: The other half
    statement: "(f : ℝ → ℝ) (hf : Continuous f) (a b : ℝ) : HasDerivAt (fun u => ∫ x in a..u, f x) (f b) b"
    options:
      - The area under f from a to u, as a function of u, has derivative f b at b.
      - The derivative of f at b is the area under f from a to b.
      - The area under f from a to b is f b − f a.
      - The area under f from u to b, as a function of u, has derivative f b at b.
    solution: The area under f from a to u, as a function of u, has derivative f b at b.
    why: "fun u => ∫ x in a..u, f x is the area from a up to a moving end u. For a continuous f, the statement says its slope at b is the height of f there: as the end moves on by a little h, the area grows by about f b times h."
---

The last lesson found the area under y = x from 0 to 1 by adding up rectangles and taking a limit. It took four exercises, and it was the easiest case there is. The area under x² goes the same way with a harder sum, and the area under the sine curve that way is a real struggle.

There is a much shorter route, and it is the reason calculus is a calculus. To find the area under f from a to b, find a function F whose derivative is f, and subtract: the area is F(b) − F(a). This is the **fundamental theorem of calculus**. It ties together the two ideas of this level, slopes and areas, which on the face of it have nothing to do with each other.

## Why it is true

Here is the argument a textbook gives, and the mean value theorem from two lessons ago is its engine. Suppose F has derivative f all along the stretch from a to b. Cut that stretch into n pieces, the first starting at a and the last ending at b.

1. Take one piece, from p to q. The mean value theorem gives a point c inside it where the slope of F equals the slope of the chord, so F(q) − F(p) is f(c) times the width q − p.
2. Add these up over all the pieces. On the left, each inner point appears once with a plus and once with a minus, so everything cancels except the two ends, and what is left is F(b) − F(a). This is called **telescoping**.
3. On the right is a sum of rectangles, each as tall as f at some point of its piece: a Riemann sum for f.

So for every n there is a Riemann sum of f that equals F(b) − F(a) exactly. As the pieces get thinner, the Riemann sums tend to the integral, when f has one. A sequence that is constant has only one limit, so the integral is F(b) − F(a).

The last step is where f must have an integral: there are functions with an antiderivative and no integral. This argument works for Riemann's integral. Mathlib's integral covers more functions and is proved another way, but its condition does the same job, and so the theorem asks for it separately. Mathlib's statement, `intervalIntegral.integral_eq_sub_of_hasDerivAt`{say: interval integral, integral eq sub of has deriv at}, has two conditions:

```lean
example (F f : ℝ → ℝ) (a b : ℝ)
    (hd : ∀ x ∈ Set.uIcc a b, HasDerivAt F (f x) x)
    (hi : IntervalIntegrable f MeasureTheory.volume a b) :
    ∫ x in a..b, f x = F b - F a :=
  intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi
```

`HasDerivAt`{say: has deriv at} is Mathlib's version of the `DerivAt` of *The derivative*: the two say the same thing. The first condition, `hd`, says where F must have derivative f. Read it.

```exercise
id: between-a-and-b
```

The second condition, `hi`, says that f has an integral from a to b. `MeasureTheory.volume`{say: measure theory volume} is the usual length on the real line; it is there because Mathlib's integral can measure in other ways too. You saw in the last lesson that some functions have no integral, but a continuous function always has one, and Mathlib says so: if `h` proves that f is continuous, then `h.intervalIntegrable a b`{say: h dot interval integrable a b} proves that it has an integral from a to b. The library's `continuous_pow 2`{say: continuous pow 2} proves that x² is continuous.

```exercise
id: continuous-integrable
```

## Using it

The plan for an integral is the same every time:

1. Find F, a function whose derivative is f. This is the hard part, and the theorem does not help with it. For x², F x = x³/3 will do, since the derivative of x³ is 3x². Mathlib's own rules for derivatives come in *Calculus in Mathlib*; here the derivatives are given as facts, so that the lesson can stay on integrals. `deriv_cube x`{say: deriv cube x} says x³/3 has derivative x² at x.
2. `have hd`{say: have h d} for the first condition. After `intro x _`{say: intro x, and an underscore}, the goal is the derivative at x; the underscore stands for the fact that x lies between the ends, which is not needed when the derivative exists everywhere.
3. `have hi`{say: have h i} for the second.
4. `rw` with the theorem, given both: `rw [intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi]`{say: rewrite with integral eq sub of has deriv at, h d, h i}. The integral is replaced by F(b) − F(a).
5. Finish the arithmetic.

What does step 4 leave?

```exercise
id: after-the-theorem
```

`ring` finishes it. The area is 1/3, which the rectangles also find, more slowly:

```widget
type: riemann-sum
function: "x^2"
from: 0
to: 1
n: 8
rule: left
caption: "Left rectangles under x² from 0 to 1. As n grows, their total closes in on 1/3, the number x³/3 gives at once."
```

The slope of F at each point is the height of f there. Here is x³/3 with a secant through 0.5; as it turns into the tangent, its slope settles on 0.25, the value of x² at 0.5.

```widget
type: secant-tangent
function: "x^3/3"
at: 0.5
h: 0.5
x: [-0.5, 1.5]
caption: "The curve x³/3 with a secant through x = 0.5. Slide h toward 0: the slope settles on 0.25, the height of x² at 0.5."
```

Area under f in the first picture, slope of F in the second: the theorem says they go together. Now write the whole proof.

```exercise
id: x-squared
```

Now the check against the last lesson. There, the left sums of x tended to 1/2. The theorem, with F x = x²/2, should agree. `deriv_sq_half x`{say: deriv square half x} is the derivative fact, and x is continuous by `continuous_id`{say: continuous i d}.

```exercise
id: the-same-half
```

The same number by both routes: four exercises of sums and limits there, one rewrite here.

Last, an area no rectangle count would make easy: one arch of the sine curve. The derivative of −cos is sin (`deriv_neg_cos`{say: deriv neg cos}), and the sine is continuous (`Real.continuous_sin`{say: real continuous sin}). After the rewrite, `Real.cos_pi`{say: real cos pi} and `Real.cos_zero`{say: real cos zero} give the values of the cosine: −1 at π and 1 at 0.

```exercise
id: sine
```

## When it does not apply

The conditions are not decoration.

```exercise
id: negative-area
```

## The other half

The theorem has a second half that runs the other way. Start with f and make a new function: the area under f from a to u, as u moves. When f is continuous, its derivative is f. Integrating and then differentiating gives back what you started with.

```exercise
id: slope-of-the-area
```

The reason is the picture: moving the right end from b to b + h adds a thin strip, about h wide and f(b) tall. Its area divided by h is about f(b), and the closer h is to 0, the closer. Mathlib has it for continuous f:

```lean
example (f : ℝ → ℝ) (hf : Continuous f) (a b : ℝ) :
    HasDerivAt (fun u => ∫ x in a..u, f x) (f b) b :=
  (hf.integral_hasStrictDerivAt a b).hasDerivAt
```

Together the two halves say that differentiating and integrating undo each other. That is where this level, and the maths track, has been heading.

## What you used

- The fundamental theorem: if F has derivative f from a to b, and f has an integral there, the integral is F(b) − F(a). The reason is the mean value theorem on each piece and a sum that telescopes.
- In Mathlib, `intervalIntegral.integral_eq_sub_of_hasDerivAt hd hi`{say: integral eq sub of has deriv at, h d, h i}. `hd` asks for the derivative on `Set.uIcc a b`{say: set u i c c a b}, the closed interval between a and b; `hi` asks for `IntervalIntegrable`{say: interval integrable}.
- A continuous function has an integral: `h.intervalIntegrable a b`{say: h dot interval integrable a b}.
- The other half: the area from a to u, as a function of u, has derivative f.
