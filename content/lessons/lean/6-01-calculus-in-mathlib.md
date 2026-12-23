---
id: lean-6-calculus-api
title: Calculus in Mathlib
track: lean
level: 6
order: 1
concepts: [calculus-in-mathlib]
summary: HasDerivAt and deriv; Mathlib's integral, which is not built from Riemann sums but agrees with them on continuous functions; fun_prop and continuity for the routine side conditions.
exercises:
  - id: deriv-at-the-corner
    kind: truefalse
    title: The derivative of |x| at 0
    says: In Mathlib, deriv of the absolute value at 0 is 0.
    statement: ": deriv (fun x : ℝ => |x|) 0 = 0"
    truth: true
    why: "|x| has no derivative at 0, and deriv is a function that must give some number everywhere. Where there is no derivative, it gives 0, as division by 0 gives 0. So deriv says 0 here, though the slope is −1 on the left and 1 on the right."
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint, deriv_abs_zero, deriv_abs]
    solution: |
      exact deriv_zero_of_not_differentiableAt not_differentiableAt_abs_zero
  - id: no-derivative
    title: But no derivative
    mode: typed
    says: The absolute value does not have derivative 0 at 0.
    statement: ": ¬ HasDerivAt (fun x : ℝ => |x|) 0 0"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      intro h
      exact not_differentiableAt_abs_zero h.differentiableAt
  - id: after-slope
    kind: predict
    title: What HasDerivAt says
    says: f has derivative f' at a, in Mathlib's words. Open it into a limit of slopes.
    statement: "(f : ℝ → ℝ) (f' a : ℝ) : HasDerivAt f f' a"
    move: rw [hasDerivAt_iff_tendsto_slope]
    options:
      - "f : ℝ → ℝ\nf' a : ℝ\n⊢ Filter.Tendsto (slope f a) (nhdsWithin a {a}ᶜ) (nhds f')"
      - "f : ℝ → ℝ\nf' a : ℝ\n⊢ Filter.Tendsto (slope f a) (nhds a) (nhds f')"
      - "f : ℝ → ℝ\nf' a : ℝ\n⊢ Filter.Tendsto f (nhdsWithin a {a}ᶜ) (nhds f')"
    solution: "f : ℝ → ℝ\nf' a : ℝ\n⊢ Filter.Tendsto (slope f a) (nhdsWithin a {a}ᶜ) (nhds f')"
  - id: product
    title: A product, by the lemma
    mode: typed
    says: The derivative of x² sin x at x is 2x sin x + x² cos x.
    statement: "(x : ℝ) : HasDerivAt (fun x => x ^ 2 * Real.sin x) (2 * x * Real.sin x + x ^ 2 * Real.cos x) x"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint, convert]
    solution: |
      have h := (hasDerivAt_pow 2 x).mul (Real.hasDerivAt_sin x)
      exact h.congr_deriv (by ring)
  - id: chain
    title: The chain rule, by the lemma
    mode: typed
    says: The derivative of sin(x²) at x is cos(x²) times 2x.
    statement: "(x : ℝ) : HasDerivAt (fun x => Real.sin (x ^ 2)) (Real.cos (x ^ 2) * (2 * x)) x"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint, convert, "*HasDerivAt.sin*"]
    solution: |
      have h := (Real.hasDerivAt_sin (x ^ 2)).comp x (hasDerivAt_pow 2 x)
      exact h.congr_deriv (by ring)
  - id: by-fun-prop
    title: Continuous, by fun_prop
    mode: typed
    says: x² + sin x is continuous.
    statement: ": Continuous (fun x : ℝ => x ^ 2 + Real.sin x)"
    forbid: [continuity, aesop, grind, exact?, apply?, hint]
    solution: |
      fun_prop
  - id: by-continuity
    title: Continuous, by continuity
    mode: typed
    says: eˣ cos x is continuous.
    statement: ": Continuous (fun x : ℝ => Real.exp x * Real.cos x)"
    forbid: [fun_prop, aesop, +continuity, grind, exact?, apply?, hint]
    solution: |
      continuity
  - id: the-library-computes
    title: An integral the library computes
    mode: typed
    says: The integral of x² from 0 to 2 is 8/3.
    statement: ": ∫ x in (0 : ℝ)..2, x ^ 2 = 8 / 3"
    forbid: [aesop, grind, exact?, apply?, hint]
    solution: |
      norm_num
  - id: level-in-library
    kind: match
    title: The level, in the library's words
    says: Each sentence is something Level 6 proved or used. Pair it with Mathlib's statement of it.
    english:
      - A function with a derivative at a point is continuous there.
      - The derivative of a product f times g is f prime times g, plus f times g prime.
      - If f is continuous from a to b and has a derivative inside, some slope inside equals the slope of the chord.
      - If F has derivative f from a to b, and f has an integral there, the integral is F b − F a.
    lean:
      - "∀ (f : ℝ → ℝ) (f' a : ℝ), HasDerivAt f f' a → ContinuousAt f a"
      - "∀ (f g : ℝ → ℝ) (f' g' a : ℝ), HasDerivAt f f' a → HasDerivAt g g' a → HasDerivAt (fun x => f x * g x) (f' * g a + f a * g') a"
      - "∀ (f f' : ℝ → ℝ) (a b : ℝ), a < b → ContinuousOn f (Set.Icc a b) → (∀ x ∈ Set.Ioo a b, HasDerivAt f (f' x) x) → ∃ c ∈ Set.Ioo a b, f' c = (f b - f a) / (b - a)"
      - "∀ (F f : ℝ → ℝ) (a b : ℝ), (∀ x ∈ Set.uIcc a b, HasDerivAt F (f x) x) → IntervalIntegrable f MeasureTheory.volume a b → ∫ x in a..b, f x = F b - F a"
---

Level 6 built its calculus from its own definitions, `LimAt`{say: lim at}, `ContAt`{say: cont at} and `DerivAt`{say: deriv at}, with ε and δ in plain sight, and reached into Mathlib only for the mean value theorem and the fundamental theorem. Mathlib has the whole of it, under other names. This lesson is about reading those names, and about the tactics that do the routine parts.

## Two kinds of derivative

Mathlib has two ways to speak of a derivative, and they are different kinds of thing.

- `HasDerivAt f f' a`{say: has deriv at f, f prime, a} is a **statement**: f has derivative f prime at a. It can be true or false, and it can be proved.
- `deriv f a`{say: deriv f a} is a **number**: the derivative of f at a.

The second has a catch, the one from *Which numbers?* in Level 3. `deriv` is a function, and a Lean function gives a value at every input. Where f has no derivative, there is nothing for it to give, so Mathlib makes it give 0, as it makes 1 divided by 0 give 0. Take |x| at 0, the corner of *The derivative*. Two library facts settle it. `not_differentiableAt_abs_zero`{say: not differentiable at abs zero} says |x| is not differentiable at 0, and `deriv_zero_of_not_differentiableAt`{say: deriv zero of not differentiable at} turns a proof that f is not differentiable at a into a proof that `deriv f a = 0`{say: deriv f a equals 0}.

```exercise
id: deriv-at-the-corner
```

So `deriv f a = 0`{say: deriv f a equals 0} does not say that f has a flat tangent at a. The statement says more: there is no derivative at all at the corner, 0 or any other. If `h` proves `HasDerivAt f f' a`{say: has deriv at f, f prime, a}, then `h.differentiableAt`{say: h dot differentiable at} proves that f is differentiable at a.

```exercise
id: no-derivative
```

When you need a derivative in a proof, ask for `HasDerivAt`. Reach for `deriv` only once you know the derivative exists.

## What HasDerivAt says

Open the definition, and it is the one from *The derivative*. The library's `hasDerivAt_iff_tendsto_slope`{say: has deriv at iff tends to slope} rewrites it into a limit.

```exercise
id: after-slope
```

Read it with Level 5's lesson on limits in Mathlib:

- `slope f a`{say: slope f a} is the function that takes x to f x − f a, divided by x − a: the slope of the secant.
- `nhdsWithin a {a}ᶜ`{say: n h d s within a, of everything but a} is "x near a, with x not equal to a": the 0 < |x − a| of `LimAt`.
- `Filter.Tendsto … (nhds f')`{say: filter dot tends to, n h d s f prime} says the slopes end up near f prime.

That is `DerivAt` from *The derivative*, word for word. Continuity opens the same way, into the ε and δ of `ContAt`:

```lean
example (f : ℝ → ℝ) (a : ℝ) :
    ContinuousAt f a ↔ ∀ ε > 0, ∃ δ > 0, ∀ {x}, dist x a < δ → dist (f x) (f a) < ε :=
  Metric.continuousAt_iff
```

## The rules, as lemmas

*The rules, proved* derived the sum and product rules from the definition. Mathlib has them, and many more, as lemmas you can use with a dot after a derivative fact:

- `hf.mul hg`{say: h f dot mul h g}: from derivatives of f and g, the derivative of their product.
- `hf.comp x hg`{say: h f dot comp x, h g}: the chain rule, which that lesson could not prove the short way. `hf` is the derivative of the outer function at g x, `hg` the derivative of the inner one at x.

The library also knows the basic functions: `hasDerivAt_pow 2 x`{say: has deriv at pow 2 x} for x², `Real.hasDerivAt_sin x`{say: real has deriv at sin x} for sin, and so on.

There is one snag. The derivative a lemma hands back is written its own way: for x² it is `↑2 * x ^ (2 - 1)`{say: 2 times x to the power 2 minus 1}, not 2x. `h.congr_deriv`{say: h dot congr deriv} takes a derivative fact and a proof that its derivative equals another expression, and gives the fact with the other expression. `ring` proves the equality. Together:

```lean
example (x : ℝ) : HasDerivAt (fun x => x ^ 2) (2 * x) x := by
  have h := hasDerivAt_pow 2 x
  exact h.congr_deriv (by ring)
```

```exercise
id: product
```

For the chain rule, keep the two steps apart: the `have`, then the `exact`. Written in one line, Lean leaves a hole in the derivative it is aiming at, and `ring` cannot fill it.

```exercise
id: chain
```

## Side conditions: fun_prop and continuity

The fundamental theorem asked for an integral to exist, and *The fundamental theorem* discharged it by hand: `continuous_pow 2`{say: continuous pow 2}, then `.intervalIntegrable`{say: dot interval integrable}. For a longer formula that gets tedious, and Mathlib has two tactics for it.

```widget
type: proof-state
state: |
  ⊢ Continuous fun x ↦ x ^ 2 + Real.sin x
caption: "A side condition. The formula is built from pieces Mathlib knows to be continuous, joined by sums and products, which keep continuity."
```

- `fun_prop` proves that a function built from known pieces has a property: continuous, differentiable, measurable. It takes the formula apart and looks up each piece. It is the one to reach for first.
- `continuity` proves continuity only, by a broader search through the library's lemmas. It runs the general search tactic `aesop` with those lemmas, so it is less predictable: try `fun_prop` first.

Neither is trusted. Each builds an ordinary proof out of the library's lemmas, and Lean checks that proof like any other.

```exercise
id: by-fun-prop
```

```exercise
id: by-continuity
```

## Mathlib's integral

*Riemann sums and the integral* built the integral from rectangles. Mathlib's `∫ x in a..b, f x`{say: the integral of f x, x from a to b} is not built that way. It starts from **measure**: a way to give a size to sets of real numbers, and not only to intervals. Then it measures where f takes its values, rather than cutting the x-axis into strips. This is Lebesgue's integral; Mathlib's general form of it, which also integrates functions whose values are vectors, is called the Bochner integral. It covers more functions than Riemann's, including the one that is 1 at the rationals and 0 elsewhere, whose integral it says is 0. Where a function has no integral even this way, Mathlib's `∫`{say: integral} gives 0, as `deriv` does. For a continuous function on an interval the two agree, so every number the earlier lessons found is the number Mathlib gives.

The library also knows the integrals of the basic functions, and `norm_num` and `simp` use them. The fundamental theorem is still underneath: that is how the library proves those facts. But you no longer have to apply it yourself.

```exercise
id: the-library-computes
```

## The level, in the library's words

```exercise
id: level-in-library
```

## What you used

- `HasDerivAt f f' a`{say: has deriv at f, f prime, a} is a statement; `deriv f a`{say: deriv f a} is a number, and it is 0 where there is no derivative.
- `hasDerivAt_iff_tendsto_slope`{say: has deriv at iff tends to slope} opens `HasDerivAt` into a limit of slopes; `Metric.continuousAt_iff`{say: metric dot continuous at iff} opens `ContinuousAt` into ε and δ.
- `hf.mul hg`{say: h f dot mul h g} and `hf.comp x hg`{say: h f dot comp x, h g} are the product and chain rules; `h.congr_deriv (by ring)`{say: h dot congr deriv, by ring} rewrites the derivative into the form wanted.
- `fun_prop` and `continuity` prove the routine side conditions, and their proofs are checked like any other.
- Mathlib's integral is built from measure, not rectangles, and agrees with Riemann's on continuous functions.
