---
id: math-6-mean-value
title: The mean value theorem
track: math
level: 6
order: 5
concepts: [mean-value]
summary: Somewhere the tangent is parallel to the chord; what follows from it about increasing functions.
given: |
  def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
  def DerivAt (f : ℝ → ℝ) (f' a : ℝ) : Prop :=
    LimAt (fun x => (f x - f a) / (x - a)) a f'
  theorem derivAt_iff (f : ℝ → ℝ) (f' a : ℝ) : DerivAt f f' a ↔ HasDerivAt f f' a := by
    rw [hasDerivAt_iff_tendsto_slope, Metric.tendsto_nhdsWithin_nhds]
    unfold DerivAt LimAt
    simp only [slope_def_field, Real.dist_eq, Set.mem_compl_iff, Set.mem_singleton_iff]
    constructor
    · intro h ε hε
      obtain ⟨δ, hδ, hh⟩ := h ε hε
      exact ⟨δ, hδ, fun {x} hx hd => hh x (abs_pos.mpr (sub_ne_zero.mpr hx)) hd⟩
    · intro h ε hε
      obtain ⟨δ, hδ, hh⟩ := h ε hε
      exact ⟨δ, hδ, fun x hx0 hd => hh (sub_ne_zero.mp (abs_pos.mp hx0)) hd⟩
  theorem mean_value (f f' : ℝ → ℝ) {a b : ℝ} (hab : a < b)
      (hd : ∀ x, a ≤ x → x ≤ b → DerivAt f (f' x) x) :
      ∃ c, a < c ∧ c < b ∧ f' c = (f b - f a) / (b - a) := by
    have hc : ContinuousOn f (Set.Icc a b) := fun x hx =>
      ((derivAt_iff f (f' x) x).mp (hd x hx.1 hx.2)).continuousAt.continuousWithinAt
    obtain ⟨c, ⟨hac, hcb⟩, h⟩ := exists_hasDerivAt_eq_slope f f' hab hc
      (fun x hx => (derivAt_iff f (f' x) x).mp (hd x hx.1.le hx.2.le))
    exact ⟨c, hac, hcb, h⟩
exercises:
  - id: open-or-closed
    kind: read
    title: Where the derivative is needed
    statement: "(f f' : ℝ → ℝ) (a b : ℝ) : ∀ x ∈ Set.Ioo a b, HasDerivAt f (f' x) x"
    options:
      - f has derivative f' x at every x strictly between a and b.
      - f has derivative f' x at every x from a to b, a and b included.
      - f has derivative f' x at some x strictly between a and b.
      - f has derivative f' x at a and at b.
    solution: f has derivative f' x at every x strictly between a and b.
    why: "Set.Ioo a b is the open interval, the x with a < x < b; Set.Icc a b is the closed one, ends included. The theorem asks for a derivative only inside, and for continuity on the whole closed interval."
  - id: after-mean-value
    kind: predict
    title: What the theorem hands you
    says: f has derivative 0 at every point from a to b. Apply the mean value theorem, with the function that is always 0 as f prime.
    statement: "(f : ℝ → ℝ) (a b : ℝ) (hab : a < b) (hd : ∀ x, a ≤ x → x ≤ b → DerivAt f 0 x) : f b = f a"
    move: obtain ⟨c, hac, hcb, hc⟩ := mean_value f (fun _ => 0) hab hd
    options:
      - "f : ℝ → ℝ\na b : ℝ\nhab : a < b\nhd : ∀ (x : ℝ), a ≤ x → x ≤ b → DerivAt f 0 x\nc : ℝ\nhac : a < c\nhcb : c < b\nhc : 0 = (f b - f a) / (b - a)\n⊢ f b = f a"
      - "f : ℝ → ℝ\na b : ℝ\nhab : a < b\nhd : ∀ (x : ℝ), a ≤ x → x ≤ b → DerivAt f 0 x\nc : ℝ\nhac : a < c\nhcb : c < b\nhc : f c = (f b - f a) / (b - a)\n⊢ f b = f a"
      - "f : ℝ → ℝ\na b : ℝ\nhab : a < b\nhd : ∀ (x : ℝ), a ≤ x → x ≤ b → DerivAt f 0 x\nc : ℝ\nhac : a < c\nhcb : c < b\nhc : 0 = (f b - f a) / (b - a)\n⊢ f c = f a"
    solution: "f : ℝ → ℝ\na b : ℝ\nhab : a < b\nhd : ∀ (x : ℝ), a ≤ x → x ≤ b → DerivAt f 0 x\nc : ℝ\nhac : a < c\nhcb : c < b\nhc : 0 = (f b - f a) / (b - a)\n⊢ f b = f a"
  - id: zero-derivative
    title: Derivative zero, so constant
    mode: typed
    says: If f has derivative 0 at every point from a to b, where a < b, then f b = f a.
    statement: "(f : ℝ → ℝ) (a b : ℝ) (hab : a < b) (hd : ∀ x, a ≤ x → x ≤ b → DerivAt f 0 x) : f b = f a"
    forbid: [simp, simp_all, simpa, aesop, grind, exact?, apply?, rw?, hint, observe, bound, derivAt_iff, fun_prop, continuity, "*ontinuous*", "*Metric*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*", "*onotone*"]
    solution: |
      obtain ⟨c, hac, hcb, hc⟩ := mean_value f (fun _ => 0) hab hd
      have hba : b - a ≠ 0 := by linarith
      rw [eq_div_iff hba] at hc
      linarith
  - id: positive-derivative
    title: Derivative positive, so increasing
    mode: typed
    says: If f has derivative f' x at every x, and f' x is always positive, then x < y gives f x < f y.
    statement: "(f f' : ℝ → ℝ) (hd : ∀ x, DerivAt f (f' x) x) (hpos : ∀ x, 0 < f' x) (x y : ℝ) (hxy : x < y) : f x < f y"
    forbid: [simp, simp_all, simpa, aesop, grind, exact?, apply?, rw?, hint, observe, bound, derivAt_iff, fun_prop, continuity, "*ontinuous*", "*Metric*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*", "*onotone*"]
    solution: |
      obtain ⟨c, hxc, hcy, hc⟩ := mean_value f f' hxy (fun t _ _ => hd t)
      have h := hpos c
      rw [hc, lt_div_iff₀ (by linarith)] at h
      linarith
  - id: one-over-x
    kind: flaw
    title: A function that decreases, and does not
    says: A proof that f x = 1 divided by x has f 1 < f (−1).
    steps:
      - "Wherever 1 divided by x has a derivative, it is −1 divided by x², which is negative."
      - "Take a = −1 and b = 1. By the mean value theorem there is c between them with f prime of c equal to (f(1) − f(−1)) divided by 2."
      - "f prime of c is negative, so f(1) − f(−1) is negative."
      - "So f(1) < f(−1), that is, 1 < −1."
    flaw: 2
    why: "The theorem needs f continuous on the whole interval from −1 to 1 and with a derivative inside it. 1 divided by x has neither at 0, which lies between −1 and 1. From 1 to 2, or from −2 to −1, the argument is sound and 1 divided by x does decrease there."
---

On a long drive, if you covered 120 kilometres in two hours, then at some moment the speedometer read exactly 60. You were not at 60 all the time, but you could not average 60 without passing through it. That is the **mean value theorem**, and it is how the derivative at single points tells you what a function does over a whole stretch.

## The chord and the tangent

Take a function f on an interval from a to b. The **chord** is the straight line from (a, f a) to (b, f b). Its slope is the average rate of change: (f b − f a) divided by (b − a).

The theorem says that somewhere strictly between a and b, at some point c, the tangent has exactly that slope: f prime of c equals the slope of the chord. Slide the chord towards the curve without turning it (down, for x²); the last point it touches is such a c.

```widget
type: plot
functions: ["x^2", "2*x", "2*x - 1"]
x: [-0.5, 2.5]
y: [-1, 5]
trace: 1
domain: [0, 2]
caption: "x² from 0 to 2. The chord, 2x, has slope 2. At c = 1 the tangent, 2x − 1, has slope 2 too: it is the chord, moved down."
```

## The theorem, as Mathlib states it

This course does not prove the mean value theorem. Its proof goes through Rolle's theorem (the case f a = f b, where c is a highest or lowest point), and Rolle's theorem needs this fact: a function continuous on a closed interval reaches a largest value somewhere in it. That fact rests on the completeness of the real numbers and takes more than a lesson to prove. So the theorem is taken from Mathlib, where it is proved, and this lesson proves what follows from it. Mathlib calls it `exists_hasDerivAt_eq_slope`{say: exists has deriv at eq slope}:

```lean say: For functions f and f prime, and a less than b: if f is continuous on the closed interval from a to b, and has derivative f prime x at every x strictly between a and b, then there is a c strictly between a and b at which f prime c equals f b minus f a, over b minus a.
example (f f' : ℝ → ℝ) {a b : ℝ} (hab : a < b)
    (hfc : ContinuousOn f (Set.Icc a b))
    (hff' : ∀ x ∈ Set.Ioo a b, HasDerivAt f (f' x) x) :
    ∃ c ∈ Set.Ioo a b, f' c = (f b - f a) / (b - a) :=
  exists_hasDerivAt_eq_slope f f' hab hfc hff'
```

(The last line says that Mathlib's theorem proves this statement, so Lean checks that the statement above is the one Mathlib has.)

Before the hypotheses are explained, read the last one for yourself.

```exercise
id: open-or-closed
```

The theorem has three hypotheses, and each one is needed.

- `hab`{say: h a b}: a < b, so the interval has some length and b − a is not 0.
- `hfc`{say: h f c}: f is continuous on the closed interval `Set.Icc a b`{say: set I c c, a, b}, the x with a ≤ x ≤ b. Without it f could jump at an end: f x = x for x from 0 up to but not including 1, with f 1 = 0, has slope 1 everywhere inside and a chord of slope 0.
- `hff'`{say: h f f prime}: f has a derivative, `f' x`{say: f prime x}, at every x of the open interval `Set.Ioo a b`{say: set I o o, a, b}, the x with a < x < b. `HasDerivAt`{say: has deriv at} is Mathlib's derivative. Nothing is asked at the ends themselves.

Drop the derivative and the conclusion can fail. |x| on the interval from −1 to 1 is continuous, and its chord, from (−1, 1) to (1, 1), has slope 0. But the slope of |x| is −1 to the left of 0, 1 to the right, and at 0 there is none. No tangent is level.

```widget
type: plot
functions: ["|x|", "1"]
x: [-1.5, 1.5]
domain: [-1, 1]
y: [-0.5, 2]
trace: 0.5
caption: "|x| from −1 to 1, and its chord at height 1. The corner at 0 has no tangent, and no other point has slope 0."
```

## The theorem in this course's words

The lessons write derivatives as `DerivAt`{say: deriv at}, from *The derivative*. The lesson's definitions carry two things that connect it to Mathlib:

- `derivAt_iff`{say: deriv at iff}, which says `DerivAt` and Mathlib's `HasDerivAt` mean the same, so that Mathlib's theorems apply.
- `mean_value`{say: mean value}, the theorem restated with `DerivAt`: if a < b and f has derivative f prime x at every x from a to b, then some c with a < c < b has f prime c = (f b − f a) divided by (b − a). Asking for the derivative on the closed interval, ends included, is a little more than Mathlib needs, and it gives continuity there for free (a function with a derivative is continuous, *The derivative*).

`mean_value f f' hab hd`{say: mean value, f, f prime, h a b, h d} gives the c, and `obtain`{say: obtain} takes it apart into c, the two inequalities, and the equation.

## Derivative zero: constant

If f has derivative 0 everywhere from a to b, then f b = f a. Apply the theorem with f prime the function that is always 0, `fun _ => 0`{say: fun blank to 0}. Predict what you are handed.

```exercise
id: after-mean-value
```

So 0 = (f b − f a) divided by (b − a). Multiply out: `eq_div_iff`{say: eq div iff} turns a = b divided by c into a · c = b, given c ≠ 0, which is where a < b is used: prove b − a ≠ 0 with `have` and `linarith`{say: linarith}. Then `linarith`{say: linarith}.

```exercise
id: zero-derivative
```

## Derivative positive: increasing

If f prime x > 0 everywhere, then f is **increasing**: x < y gives f x < f y. Take x < y. The theorem gives c between them with f prime c = (f y − f x) divided by (y − x). That is positive, and y − x is positive, so f y − f x is positive.

```widget
type: informal-formal
exercise: positive-derivative
steps:
  - "1: By the mean value theorem from x to y, some c between them has f prime c = (f y − f x) divided by (y − x)."
  - "2: f prime c is positive."
  - "3: So (f y − f x) divided by (y − x) is positive, and since y − x is positive, f y − f x is positive."
  - "4: That is, f x < f y."
caption: "The words say y − x is positive without a reason; in Lean that is by linarith, from x < y."
```

In Lean, `rw [hc, lt_div_iff₀ (by linarith)] at h`{say: rewrite h c, then l t div iff zero, by linarith, at h} rewrites the fact 0 < f prime c into 0 < (f y − f x) divided by (y − x), then into 0 · (y − x) < f y − f x, as in *Epsilon and delta*. Library theorems that already say "positive derivative means increasing" are switched off, and so is `derivAt_iff`: use `mean_value`.

```exercise
id: positive-derivative
```

## Mind the hypotheses

The rule "negative derivative, so decreasing" is true on an interval. Off one, it is not. Here is an argument that forgets that.

```exercise
id: one-over-x
```

## What you used

- The mean value theorem: if f is continuous on the closed interval from a to b and has a derivative inside it, some c strictly between a and b has f prime c equal to the slope of the chord, (f b − f a) divided by (b − a).
- It is taken from Mathlib, `exists_hasDerivAt_eq_slope`, because its proof needs a continuous function on a closed interval to reach its maximum, which rests on the completeness of the real numbers.
- Derivative 0 on an interval makes a function constant there; a positive derivative makes it increasing. Each is one use of the theorem and some algebra.
- The hypotheses matter: |x| and 1 divided by x, on the interval from −1 to 1, break the conclusion where a derivative is missing.
