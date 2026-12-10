---
id: math-6-continuity
title: Continuity
track: math
level: 6
order: 2
concepts: [continuity]
summary: Continuous at a point, and why sums, products and compositions of continuous functions are.
given: |
  def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
  def ContAt (f : ℝ → ℝ) (a : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, |x - a| < δ → |f x - f a| < ε
  noncomputable def step (x : ℝ) : ℝ := if x < 0 then 0 else 1
  theorem step_neg (x : ℝ) (hx : x < 0) : step x = 0 := by
    unfold step
    exact ite_eq_left hx
  theorem step_zero : step 0 = 1 := by
    unfold step
    exact ite_eq_right (lt_irrefl 0)
exercises:
  - id: continuous-has-limit
    title: The limit is the value
    mode: typed
    says: If f is continuous at a, then f x tends to f a as x tends to a.
    statement: "(f : ℝ → ℝ) (a : ℝ) (hf : ContAt f a) : LimAt f a (f a)"
    forbid: [simp, simp_all, simpa, aesop, grind, tauto, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*"]
    solution: |
      intro ε hε
      obtain ⟨δ, hδ, h⟩ := hf ε hε
      use δ
      constructor
      · exact hδ
      intro x hx0 hx
      exact h x hx
  - id: linear
    title: A straight line
    mode: typed
    says: The function 2x + 5 is continuous at every point a.
    statement: "(a : ℝ) : ContAt (fun x => 2 * x + 5) a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*"]
    solution: |
      intro ε hε
      use ε / 2
      constructor
      · positivity
      intro x hx
      rw [abs_lt] at hx ⊢
      constructor
      · linarith
      · linarith
  - id: sum
    title: The sum of two continuous functions
    mode: typed
    says: If f and g are continuous at a, so is the function whose value at x is f x + g x.
    statement: "(f g : ℝ → ℝ) (a : ℝ) (hf : ContAt f a) (hg : ContAt g a) : ContAt (fun x => f x + g x) a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, polyrith, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*"]
    solution: |
      intro ε hε
      specialize hf (ε / 2) (by linarith)
      obtain ⟨δ₁, hδ₁, h₁⟩ := hf
      specialize hg (ε / 2) (by linarith)
      obtain ⟨δ₂, hδ₂, h₂⟩ := hg
      use min δ₁ δ₂
      constructor
      · positivity
      intro x hx
      specialize h₁ x (lt_of_lt_of_le hx (min_le_left δ₁ δ₂))
      specialize h₂ x (lt_of_lt_of_le hx (min_le_right δ₁ δ₂))
      calc |f x + g x - (f a + g a)| = |(f x - f a) + (g x - g a)| := by ring_nf
        _ ≤ |f x - f a| + |g x - g a| := abs_add_le (f x - f a) (g x - g a)
        _ < ε := by linarith
  - id: composition
    kind: fill
    title: One inside the other
    says: If f is continuous at a and g is continuous at f a, then the function whose value at x is g (f x) is continuous at a.
    statement: "(f g : ℝ → ℝ) (a : ℝ) (hf : ContAt f a) (hg : ContAt g (f a)) : ContAt (fun x => g (f x)) a"
    proof: |
      intro ε hε
      obtain ⟨η, hη, hg'⟩ := hg ε hε
      obtain ⟨δ, hδ, hf'⟩ := hf <gap> hη
      use δ
      constructor
      · exact hδ
      intro x hx
      exact hg' (f x) (hf' x hx)
    options:
      - "η"
      - "ε"
      - "δ"
    solution: "η"
  - id: after-half
    kind: predict
    title: Pick ε, and see what you are given
    says: Suppose step were continuous at 0. Ask that for ε = 1/2.
    statement: ": ¬ ContAt step 0"
    before: |
      intro h
    move: obtain ⟨δ, hδ, hstep⟩ := h (1 / 2) (by norm_num)
    options:
      - "h : ContAt step 0\nδ : ℝ\nhδ : δ > 0\nhstep : ∀ (x : ℝ), |x - 0| < δ → |step x - step 0| < 1 / 2\n⊢ False"
      - "h : ContAt step 0\nδ : ℝ\nhδ : δ > 0\nhstep : ∃ x, |x - 0| < δ ∧ |step x - step 0| < 1 / 2\n⊢ False"
      - "h : ContAt step 0\nδ : ℝ\nhδ : δ > 0\nhstep : ∀ (x : ℝ), |x - 0| < δ → |step x - step 0| < 1 / 2 → False\n⊢ False"
    solution: "h : ContAt step 0\nδ : ℝ\nhδ : δ > 0\nhstep : ∀ (x : ℝ), |x - 0| < δ → |step x - step 0| < 1 / 2\n⊢ False"
  - id: step-not-continuous
    title: A jump
    mode: typed
    says: The step function, 0 to the left of 0 and 1 from 0 on, is not continuous at 0.
    statement: ": ¬ ContAt step 0"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*"]
    solution: |
      intro h
      obtain ⟨δ, hδ, hstep⟩ := h (1 / 2) (by norm_num)
      have hin : |-(δ / 2) - 0| < δ := by
        rw [abs_lt]
        constructor
        · linarith
        · linarith
      have hx := hstep (-(δ / 2)) hin
      rw [step_neg (-(δ / 2)) (by linarith), step_zero] at hx
      norm_num at hx
---

*Epsilon and delta* asked what f x does near a, and was careful to leave a out. Continuity asks one thing more: that what f does near a agrees with what it does at a.

## Continuous at a point

f is **continuous at a** if f x tends to f a as x tends to a. The limit exists, and it is the value. Written out:

> For every ε greater than 0 there is a δ greater than 0 such that every x within δ of a has f x within ε of f a.

The clause "other than a itself" is gone, because at x = a the distance from f x to f a is 0, which is below every ε. In Lean the lesson writes it `ContAt`{say: cont at}:

```lean say: Cont at f, a means: for every epsilon greater than 0, there is a delta greater than 0, such that for every x, if the distance from x to a is less than delta, then the distance from f x to f a is less than epsilon.
def ContAt (f : ℝ → ℝ) (a : ℝ) : Prop :=
  ∀ ε > 0, ∃ δ > 0, ∀ x, |x - a| < δ → |f x - f a| < ε
```

The lesson also carries `LimAt`{say: lim at} from *Epsilon and delta*. Prove that continuity gives the limit: take continuity's answer apart with `obtain ⟨δ, hδ, h⟩ := hf ε hε`{say: obtain delta, h delta and h from h f at epsilon}, then give that δ. The δ that continuity gives does the job for the limit unchanged: the limit has one more fact about x, 0 < |x − a|, and simply does not use it.

```exercise
id: continuous-has-limit
```

The other way round is true too, and nearly as short: split on whether x is a. At a, |f a − f a| is 0; anywhere else, the limit applies.

## From the definition

A straight line is continuous everywhere. For 2x + 5 at a:

|(2x + 5) − (2a + 5)| = 2 · |x − a|,

which is less than ε when |x − a| is less than ε divided by 2. The proof is the one for 3x + 1 in *Epsilon and delta*, with one fact fewer to introduce.

```exercise
id: linear
```

Proving every function continuous this way would be slow, and nobody does. What makes continuity useful is that it is kept by the ways functions are built: add two continuous functions, multiply them, put one inside the other, and the result is continuous. From two functions anyone can check from the definition, the constants and x itself, the sum and product laws build every polynomial.

## Sums

Suppose f and g are continuous at a. Then f + g is, by the argument of *Sums and products of limits*, with δ in place of N:

- Ask f for ε/2: it gives `δ₁`{say: delta 1}. Ask g for ε/2: it gives `δ₂`{say: delta 2}.
- Take the smaller of the two, `min δ₁ δ₂`{say: min of delta 1 and delta 2}. Within it, both answers hold.
- Then |(f x + g x) − (f a + g a)| ≤ |f x − f a| + |g x − g a|, which is less than ε/2 + ε/2.

In Lean, where the sum proof used `max N K`{say: max of N and K} and `le_of_max_le_left`{say: l e of max l e left}, this one uses `min δ₁ δ₂`{say: min of delta 1 and delta 2} and `min_le_left`{say: min l e left}: if |x − a| is less than the minimum, it is less than `δ₁`{say: delta 1}, by `lt_of_lt_of_le hx (min_le_left δ₁ δ₂)`{say: l t of l t of l e, h x, min l e left}. The rest is the same chain, with `abs_add_le`{say: abs add l e}.

```exercise
id: sum
```

The product works the same way with more bookkeeping, as the product of limits did: near a, g x stays within 1 of g a (ask g for ε = 1, as the bound did for sequences), so |g x| is less than |g a| + 1. And |f x · g x − f a · g a| is at most |f x − f a| · |g x| + |f a| · |g x − g a|.

Each term is made small by asking f and g for a small enough ε. It is not an exercise here. Mathlib proves it for its own notion of continuity, met later in this level.

## One function inside another

If f is continuous at a and g is continuous at f a, then g ∘ f, the function that takes x to g (f x), is continuous at a. The proof is a relay:

- You want g (f x) within ε of g (f a).
- g, continuous at f a, says: keep its input within some `η`{say: eta} of f a, and its output is within ε. The Greek letter eta is one more name for one more small number.
- f, continuous at a, is asked to keep f x close enough to f a for g. It answers with δ.
- Then x within δ of a puts f x close enough to f a, which puts g (f x) within ε of g (f a).

The δ of the outer function becomes the ε asked of the inner one. Fill in what f is asked for.

```exercise
id: composition
```

## A function that jumps

Here are a smooth curve and a step, side by side:

```widget
type: plot
functions: ["x^2 / 4", "(x / |x| + 1) / 2"]
x: [-3, 3]
trace: 1
y: [-0.5, 2.5]
caption: "x²/4 has no break. The step is 0 to the left of 0 and 1 to the right; the app draws it without its value at 0."
```

The step function in the lesson is 0 when x < 0, and 1 when x ≥ 0.

In Lean, `if x < 0 then 0 else 1`. Its value at 0 is 1, and two facts are given: `step_neg`{say: step neg}, which says step x = 0 when x < 0, and `step_zero`{say: step zero}, which says step 0 = 1.

It is not continuous at 0. To prove a definition fails, you play the other side of the game: now you choose ε, and must beat every δ. Take ε = 1/2. Whatever δ comes back, the point x = −δ/2 is within δ of 0, and step there is 0, a whole 1 away from step 0. The picture shows it: at a = 0 with ε = 1/2, no strip turns green.

```widget
type: epsilon-delta
function: "(x / |x| + 1) / 2"
at: 0
limit: 1
epsilon: 0.5
delta: 1
x: [-2, 2]
y: [-0.5, 1.5]
caption: "The step at 0, against its value 1. Shrink δ as far as you like: points just left of 0 stay outside the band. The app samples the strip: a picture, not a proof."
```

In Lean, "not continuous" is a "not", so the proof starts `intro h`, assumes step is continuous at 0, and looks for a contradiction, as in *Not, and contradiction*. Then you use h with your ε.

```exercise
id: after-half
```

Now h has given a δ, and `hstep`{say: h step} holds for every x within it. Use x = −δ/2. First prove it is within δ: `have hin : |-(δ / 2) - 0| < δ`{say: have h in, the distance from minus delta over 2 to 0 is less than delta}, by `abs_lt` and `linarith` as before. Then `have hx := hstep (-(δ / 2)) hin`{say: have h x, from h step at minus delta over 2 and h in}. Then rewrite `hx`{say: h x} with `step_neg`, which needs −δ/2 < 0, and `step_zero`. What is left says |0 − 1| < 1/2, and `norm_num at hx` finds that false.

```exercise
id: step-not-continuous
```

## What you used

- f is continuous at a: for every positive ε there is a positive δ such that every x within δ of a gives |f x − f a| < ε. That is the limit at a, equal to the value.
- Sums: ask each function for ε/2 and take the smaller δ, `min δ₁ δ₂`{say: min of delta 1 and delta 2}. Products go the same way, with more bookkeeping.
- Compositions: the δ the outer function gives is the ε to ask of the inner one.
- To prove a function is not continuous at a, assume it is, choose one ε, and for the δ it gives find an x within δ where f x is too far from f a.
