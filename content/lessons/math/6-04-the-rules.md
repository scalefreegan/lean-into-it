---
id: math-6-rules
title: The rules, proved
track: math
level: 6
order: 4
concepts: [derivative-rules]
summary: The sum and product rules from the definition and the limit laws; why the short proof of the chain rule fails.
given: |
  def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
  def DerivAt (f : ℝ → ℝ) (f' a : ℝ) : Prop :=
    LimAt (fun x => (f x - f a) / (x - a)) a f'
  theorem lim_congr {f g : ℝ → ℝ} {a L : ℝ} (h : ∀ x, x ≠ a → f x = g x) (hf : LimAt f a L) :
      LimAt g a L := by
    intro ε hε
    obtain ⟨δ, hδ, hf⟩ := hf ε hε
    refine ⟨δ, hδ, fun x hx0 hx => ?_⟩
    rw [← h x (sub_ne_zero.mp (abs_pos.mp hx0))]
    exact hf x hx0 hx
  theorem lim_const (a c : ℝ) : LimAt (fun _ => c) a c := by
    intro ε hε
    refine ⟨1, one_pos, fun x _ _ => ?_⟩
    rw [sub_self, abs_zero]
    exact hε
  theorem lim_add {f g : ℝ → ℝ} {a L M : ℝ} (hf : LimAt f a L) (hg : LimAt g a M) :
      LimAt (fun x => f x + g x) a (L + M) := by
    intro ε hε
    obtain ⟨δ₁, hδ₁, h₁⟩ := hf (ε / 2) (by linarith)
    obtain ⟨δ₂, hδ₂, h₂⟩ := hg (ε / 2) (by linarith)
    refine ⟨min δ₁ δ₂, lt_min hδ₁ hδ₂, fun x hx0 hx => ?_⟩
    have e1 := h₁ x hx0 (lt_of_lt_of_le hx (min_le_left _ _))
    have e2 := h₂ x hx0 (lt_of_lt_of_le hx (min_le_right _ _))
    calc |f x + g x - (L + M)| = |(f x - L) + (g x - M)| := by ring_nf
      _ ≤ |f x - L| + |g x - M| := abs_add_le _ _
      _ < ε := by linarith
  theorem lim_mul {f g : ℝ → ℝ} {a L M : ℝ} (hf : LimAt f a L) (hg : LimAt g a M) :
      LimAt (fun x => f x * g x) a (L * M) := by
    intro ε hε
    obtain ⟨δ₀, hδ₀, h₀⟩ := hg 1 one_pos
    have hM : 0 < |M| + 1 := by positivity
    have hL : 0 < |L| + 1 := by positivity
    obtain ⟨δ₁, hδ₁, h₁⟩ := hf (ε / (2 * (|M| + 1))) (by positivity)
    obtain ⟨δ₂, hδ₂, h₂⟩ := hg (ε / (2 * (|L| + 1))) (by positivity)
    refine ⟨min δ₀ (min δ₁ δ₂), lt_min hδ₀ (lt_min hδ₁ hδ₂), fun x hx0 hx => ?_⟩
    have hx' : |x - a| < δ₀ := lt_of_lt_of_le hx (min_le_left _ _)
    have hx'' : |x - a| < min δ₁ δ₂ := lt_of_lt_of_le hx (min_le_right _ _)
    have e0 := h₀ x hx0 hx'
    have e1 := h₁ x hx0 (lt_of_lt_of_le hx'' (min_le_left _ _))
    have e2 := h₂ x hx0 (lt_of_lt_of_le hx'' (min_le_right _ _))
    have hg1 : |g x| ≤ |M| + 1 := by
      have := abs_sub_abs_le_abs_sub (g x) M
      linarith
    have t1 : |f x - L| * |g x| ≤ ε / 2 := by
      calc |f x - L| * |g x| ≤ ε / (2 * (|M| + 1)) * (|M| + 1) := by gcongr
        _ = ε / 2 := by field_simp
    have t2 : |L| * |g x - M| < ε / 2 := by
      calc |L| * |g x - M| ≤ (|L| + 1) * |g x - M| := by gcongr; linarith
        _ < (|L| + 1) * (ε / (2 * (|L| + 1))) := by gcongr
        _ = ε / 2 := by field_simp
    calc |f x * g x - L * M| = |(f x - L) * g x + L * (g x - M)| := by ring_nf
      _ ≤ |(f x - L) * g x| + |L * (g x - M)| := abs_add_le _ _
      _ = |f x - L| * |g x| + |L| * |g x - M| := by rw [abs_mul, abs_mul]
      _ < ε := by linarith
  theorem lim_at_self {f : ℝ → ℝ} {f' a : ℝ} (hf : DerivAt f f' a) : LimAt f a (f a) := by
    intro ε hε
    obtain ⟨δ₁, hδ₁, h₁⟩ := hf 1 (by norm_num)
    refine ⟨min δ₁ (ε / (|f'| + 1)), by positivity, fun x hx0 hx => ?_⟩
    have hne : x - a ≠ 0 := abs_pos.mp hx0
    have hq : |(f x - f a) / (x - a) - f'| < 1 := h₁ x hx0 (lt_of_lt_of_le hx (min_le_left _ _))
    have hb : |(f x - f a) / (x - a)| < |f'| + 1 := by
      have := abs_sub_abs_le_abs_sub ((f x - f a) / (x - a)) f'
      linarith
    have e : f x - f a = (f x - f a) / (x - a) * (x - a) := by field_simp
    have hx2 : |x - a| < ε / (|f'| + 1) := lt_of_lt_of_le hx (min_le_right _ _)
    rw [lt_div_iff₀ (by positivity)] at hx2
    rw [e, abs_mul]
    calc |(f x - f a) / (x - a)| * |x - a| ≤ (|f'| + 1) * |x - a| := by gcongr
      _ = |x - a| * (|f'| + 1) := by ring
      _ < ε := hx2
exercises:
  - id: after-congr
    kind: predict
    title: What is left to show
    says: The sum rule. h says the sum of the two difference quotients tends to f prime + g prime; lim_congr turns the goal into something else.
    statement: "(f g : ℝ → ℝ) (f' g' a : ℝ) (hf : DerivAt f f' a) (hg : DerivAt g g' a) : DerivAt (fun x => f x + g x) (f' + g') a"
    before: |
      have h := lim_add hf hg
    move: apply lim_congr _ h
    options:
      - "f g : ℝ → ℝ\nf' g' a : ℝ\nhf : DerivAt f f' a\nhg : DerivAt g g' a\nh : LimAt (fun x ↦ (f x - f a) / (x - a) + (g x - g a) / (x - a)) a (f' + g')\n⊢ ∀ (x : ℝ), x ≠ a → (f x - f a) / (x - a) + (g x - g a) / (x - a) = (f x + g x - (f a + g a)) / (x - a)"
      - "f g : ℝ → ℝ\nf' g' a : ℝ\nhf : DerivAt f f' a\nhg : DerivAt g g' a\nh : LimAt (fun x ↦ (f x - f a) / (x - a) + (g x - g a) / (x - a)) a (f' + g')\n⊢ ∀ (x : ℝ), x ≠ a → (f x + g x - (f a + g a)) / (x - a) = (f x - f a) / (x - a) + (g x - g a) / (x - a)"
      - "f g : ℝ → ℝ\nf' g' a : ℝ\nhf : DerivAt f f' a\nhg : DerivAt g g' a\nh : LimAt (fun x ↦ (f x - f a) / (x - a) + (g x - g a) / (x - a)) a (f' + g')\n⊢ ∀ (x : ℝ), 0 < |x - a| → (f x - f a) / (x - a) + (g x - g a) / (x - a) = (f x + g x - (f a + g a)) / (x - a)"
    solution: "f g : ℝ → ℝ\nf' g' a : ℝ\nhf : DerivAt f f' a\nhg : DerivAt g g' a\nh : LimAt (fun x ↦ (f x - f a) / (x - a) + (g x - g a) / (x - a)) a (f' + g')\n⊢ ∀ (x : ℝ), x ≠ a → (f x - f a) / (x - a) + (g x - g a) / (x - a) = (f x + g x - (f a + g a)) / (x - a)"
  - id: sum-rule
    title: The sum rule
    mode: typed
    says: If f has derivative f prime and g has derivative g prime at a, then f + g has derivative f prime + g prime there.
    statement: "(f g : ℝ → ℝ) (f' g' a : ℝ) (hf : DerivAt f f' a) (hg : DerivAt g g' a) : DerivAt (fun x => f x + g x) (f' + g') a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      have h := lim_add hf hg
      apply lim_congr _ h
      intro x hx
      show (f x - f a) / (x - a) + (g x - g a) / (x - a) = (f x + g x - (f a + g a)) / (x - a)
      ring
  - id: constant-multiple
    title: A constant times a function
    mode: typed
    says: If f has derivative f prime at a, then c times f has derivative c times f prime there.
    statement: "(f : ℝ → ℝ) (f' c a : ℝ) (hf : DerivAt f f' a) : DerivAt (fun x => c * f x) (c * f') a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      have h := lim_mul (lim_const a c) hf
      apply lim_congr _ h
      intro x hx
      show c * ((f x - f a) / (x - a)) = (c * f x - c * f a) / (x - a)
      ring
  - id: product-rule
    title: The product rule
    mode: typed
    says: If f has derivative f prime and g has derivative g prime at a, then f times g has derivative f prime · g a + f a · g prime there.
    statement: "(f g : ℝ → ℝ) (f' g' a : ℝ) (hf : DerivAt f f' a) (hg : DerivAt g g' a) : DerivAt (fun x => f x * g x) (f' * g a + f a * g') a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      have h1 := lim_mul hf (lim_at_self hg)
      have h2 := lim_mul (lim_const a (f a)) hg
      have h := lim_add h1 h2
      apply lim_congr _ h
      intro x hx
      show (f x - f a) / (x - a) * g x + f a * ((g x - g a) / (x - a)) = (f x * g x - f a * g a) / (x - a)
      ring
  - id: chain-flaw
    kind: flaw
    title: Dividing by what may be zero
    says: A proof that if g has derivative g prime at a, and f has derivative f prime at g a, then f after g has derivative f prime · g prime at a.
    steps:
      - "Take x near a, not a itself."
      - "The difference quotient of f after g is (f (g x) − f (g a)) / (g x − g a) times (g x − g a) / (x − a)."
      - "As x tends to a, g x tends to g a, because a function with a derivative is continuous."
      - "So the first factor tends to f prime, the second to g prime, and their product to f prime · g prime."
    flaw: 2
    why: "The split divides by g x − g a, which can be 0 for x as close to a as you like: for a constant g it is 0 for every x. There the first factor is not the slope of anything: it is not defined at those x, however close to a. Steps 3 and 4 are fine wherever the split makes sense; the trouble is the split. The rule is still true; its proof has to avoid that division."
  - id: polynomial
    title: A polynomial, by the rules
    mode: typed
    says: The derivative of x · x + 3x at a is 2a + 3.
    statement: "(a : ℝ) : DerivAt (fun x => x * x + 3 * x) (2 * a + 3) a"
    given: |
      theorem rule_id (a : ℝ) : DerivAt (fun x => x) 1 a := by
        intro ε hε
        refine ⟨1, one_pos, fun x hx0 _ => ?_⟩
        have hne : x - a ≠ 0 := abs_pos.mp hx0
        show |(x - a) / (x - a) - 1| < ε
        rw [div_self hne, sub_self, abs_zero]
        exact hε
      theorem rule_const (a c : ℝ) : DerivAt (fun _ => c) 0 a := by
        intro ε hε
        refine ⟨1, one_pos, fun x _ _ => ?_⟩
        show |(c - c) / (x - a) - 0| < ε
        rw [sub_self, zero_div, sub_zero, abs_zero]
        exact hε
      theorem rule_add {f g : ℝ → ℝ} {f' g' a : ℝ} (hf : DerivAt f f' a) (hg : DerivAt g g' a) :
          DerivAt (fun x => f x + g x) (f' + g') a := by
        apply lim_congr _ (lim_add hf hg)
        intro x _
        show (f x - f a) / (x - a) + (g x - g a) / (x - a) = (f x + g x - (f a + g a)) / (x - a)
        ring
      theorem rule_mul {f g : ℝ → ℝ} {f' g' a : ℝ} (hf : DerivAt f f' a) (hg : DerivAt g g' a) :
          DerivAt (fun x => f x * g x) (f' * g a + f a * g') a := by
        apply lim_congr _ (lim_add (lim_mul hf (lim_at_self hg)) (lim_mul (lim_const a (f a)) hg))
        intro x _
        show (f x - f a) / (x - a) * g x + f a * ((g x - g a) / (x - a)) = (f x * g x - f a * g a) / (x - a)
        ring
    forbid: [intro, simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      have h := rule_add (rule_mul (rule_id a) (rule_id a)) (rule_mul (rule_const a 3) (rule_id a))
      rw [show 2 * a + 3 = 1 * a + a * 1 + (0 * a + 3 * 1) by ring]
      exact h
---

Nobody works out the derivative of x³ + 5x from ε and δ. They use rules: the derivative of a sum is the sum of the derivatives, there is a rule for products, and one for a function inside another. This lesson proves the sum and product rules from the definition of *The derivative*, so that afterwards no ε is needed, and shows why the chain rule's short proof fails.

## The limit laws, for functions

In *Sums and products of limits* you proved that limits of sequences add and multiply. The same is true of limits of functions, with δ in place of N, as *Continuity* did for sums. Here they come ready made, in the lesson's definitions:

- `lim_add`{say: lim add}: if f tends to L and g tends to M at a, then f + g tends to L + M.
- `lim_mul`{say: lim mul}: and f times g tends to L times M.
- `lim_const`{say: lim const}: a constant c tends to c.
- `lim_at_self`{say: lim at self}: a function with a derivative at a tends to its value there. That is *The derivative*'s "a derivative makes it continuous", as a limit.

One more, `lim_congr`{say: lim congr}, says that two functions equal at every x other than a have the same limits at a. A limit never looks at a itself, so what happens there does not matter.

The plan for each rule is the same. The derivative of f + g is the limit of a difference quotient. Rewrite that quotient, for x ≠ a, as something built from the quotients of f and g, then let the limit laws do the rest.

## The sum rule

For x ≠ a, the difference quotient of f + g, (f x + g x − (f a + g a)) divided by (x − a), is the quotient of f plus the quotient of g. The first tends to f prime and the second to g prime, so by `lim_add` the sum tends to f prime + g prime.

In Lean, `have h := lim_add hf hg`{say: have h, from lim add h f h g} gives the limit of the sum of the two quotients. A `DerivAt`{say: deriv at} is a `LimAt`{say: lim at}, so `hf`{say: h f} and `hg`{say: h g} can be handed to `lim_add` as they are. Then `apply lim_congr _ h`{say: apply lim congr, blank, h} says: it is enough to show the two functions agree away from a. The blank is that fact, left as the new goal. Predict it.

```exercise
id: after-congr
```

Take x and the fact x ≠ a with `intro x hx`{say: intro x, h x}. What is left is an equation of fractions over the same x − a, and `ring` proves it. It does not need to know that x − a is not 0: nothing is cancelled. You can restate the goal with `show` first, as in *The derivative*, to see it written out, but `ring` does not need it.

```exercise
id: sum-rule
```

A constant times a function goes the same way, with `lim_mul` and `lim_const`: the quotient of c · f is c times the quotient of f. `lim_const a c`{say: lim const a c} is the constant c, tending to c at a. The limit has to come out exactly as the statement writes it, c times f prime, so the order of the factors matters: `lim_mul`{say: lim mul} of the constant first, then `hf`{say: h f}.

```exercise
id: constant-multiple
```

## The product rule

The product rule says the derivative of f · g at a is f prime · g a + f a · g prime. The quotient of f · g does not split as neatly as a sum's. The trick is to add and take away f a · g x:

f x · g x − f a · g a = (f x − f a) · g x + f a · (g x − g a).

Divide by x − a, and the quotient of f · g is the quotient of f times g x, plus f a times the quotient of g.

Now each piece has a limit. The quotient of f tends to f prime. g x tends to g a, because g has a derivative at a: that is `lim_at_self`, and it is why the rule needs it. f a is a constant, and the quotient of g tends to g prime. So the whole tends to f prime · g a + f a · g prime, by `lim_mul` twice and `lim_add` once. Keep the factors in that order, so that the limit is written as the statement writes it.

Write the proof below. Once Lean accepts it, the same proof appears here both ways, a mathematician's sentences beside the Lean, each sentence lighting the lines that say it.

```widget
type: informal-formal
exercise: product-rule
steps:
  - "1: The quotient of f tends to f prime, and g x tends to g a, so their product tends to f prime · g a."
  - "2: The constant f a times the quotient of g tends to f a · g prime."
  - "3: So the sum tends to f prime · g a + f a · g prime."
  - "4-5: It is enough to show that this sum is the quotient of f · g, at every x other than a."
  - "6-7: Adding and taking away f a · g x, it is."
caption: "The words leave out what Lean must say: which law gives which limit, and in what order."
```

```exercise
id: product-rule
```

## The chain rule, and a proof that fails

The chain rule says: if g has derivative g prime at a and f has derivative f prime at g a, then f after g, the function that takes x to f (g x), has derivative f prime · g prime at a. Here is the proof found in many books. Find the step that is wrong.

```exercise
id: chain-flaw
```

The rule is true. A correct proof avoids the division: it uses a function that equals the quotient of f where g x ≠ g a and equals f prime where g x = g a, and shows that function tends to f prime. Then the quotient of f after g is that function at x times the quotient of g, at every x ≠ a: where g x = g a both sides are 0. That takes longer than a lesson. Mathlib proves the rule as `HasDerivAt.comp`{say: has deriv at dot comp}, for its own derivative, which *Calculus in Mathlib* meets.

## No ε in sight

With the rules proved, a derivative is bookkeeping. Below, the exercise carries four facts in its definitions. Each is proved in this lesson, or in *The derivative* (x is the line m x + b with m = 1 and b = 0):

- `rule_id`{say: rule i d}: x has derivative 1.
- `rule_const`{say: rule const}: a constant has derivative 0.
- `rule_add`{say: rule add}: the sum rule.
- `rule_mul`{say: rule mul}: the product rule.

For x · x + 3x at a: x · x is a product of x with itself, 3x a product of the constant 3 with x, and the whole a sum. So `rule_add (rule_mul (rule_id a) (rule_id a)) (rule_mul (rule_const a 3) (rule_id a))`{say: rule add, of rule mul of rule i d and rule i d, and rule mul of rule const 3 and rule i d} gives the derivative 1 · a + a · 1 + (0 · a + 3 · 1). That is 2a + 3, though not written that way. Rewrite the goal's 2a + 3 into that form with `rw [show 2 * a + 3 = 1 * a + a * 1 + (0 * a + 3 * 1) by ring]`{say: rewrite, using 2 times a plus 3 equals 1 times a plus a times 1 plus 0 times a plus 3 times 1, by ring}, then `exact` it. `intro` is switched off: the rules do the work, not ε.

```widget
type: secant-tangent
function: "x*x + 3*x"
at: 1
h: 1
caption: "x · x + 3x at 1. The slope settles on 2 · 1 + 3 = 5."
```

```exercise
id: polynomial
```

## What you used

- The limit laws, for functions: sums, products and constants, and `lim_congr`: a limit at a does not care what happens at a.
- Each rule: rewrite the difference quotient, away from a, in terms of the quotients of the parts, then apply the limit laws.
- The product rule adds and takes away f a · g x, and needs g x to tend to g a: a function with a derivative is continuous.
- The chain rule's short proof divides by g x − g a, which can be 0. The rule is true; Mathlib proves it.
- With the rules, derivatives of polynomials need no ε.
