---
id: math-6-derivative
title: The derivative
track: math
level: 6
order: 3
concepts: [derivative]
summary: Secant slopes closing in on the tangent; the derivative of x² from the definition.
given: |
  def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
  def DerivAt (f : ℝ → ℝ) (f' a : ℝ) : Prop :=
    LimAt (fun x => (f x - f a) / (x - a)) a f'
  def ContAt (f : ℝ → ℝ) (a : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, |x - a| < δ → |f x - f a| < ε
exercises:
  - id: secant-slope
    kind: truefalse
    title: The slope of a secant
    says: For h not 0, the slope of the line through (a, a²) and (a + h, (a + h)²) is 2a + h.
    statement: "(a h : ℝ) (hh : h ≠ 0) : ((a + h) ^ 2 - a ^ 2) / h = 2 * a + h"
    truth: true
    why: "(a + h)² − a² is 2ah + h², and dividing by h, which is not 0, leaves 2a + h. As h goes to 0 that goes to 2a."
    forbid: [nlinarith, polyrith, grind, aesop, exact?, apply?, rw?, hint]
    solution: |
      field_simp
      ring
  - id: after-intro
    kind: predict
    title: What is left to bound
    says: The derivative of x² at a is 2a. After ε, its δ and the positivity of δ, take x.
    statement: "(a : ℝ) : DerivAt (fun x => x ^ 2) (2 * a) a"
    before: |
      intro ε hε
      use ε
      constructor
      · exact hε
    move: intro x hx0 hx
    options:
      - "a ε : ℝ\nhε : ε > 0\nx : ℝ\nhx0 : 0 < |x - a|\nhx : |x - a| < ε\n⊢ |(x ^ 2 - a ^ 2) / (x - a) - 2 * a| < ε"
      - "a ε : ℝ\nhε : ε > 0\nx : ℝ\nhx0 : 0 < |x - a|\nhx : |x - a| < ε\n⊢ |x ^ 2 - a ^ 2| < ε"
      - "a ε : ℝ\nhε : ε > 0\nx : ℝ\nhx : |x - a| < ε\n⊢ |(x ^ 2 - a ^ 2) / (x - a) - 2 * a| < ε"
    solution: "a ε : ℝ\nhε : ε > 0\nx : ℝ\nhx0 : 0 < |x - a|\nhx : |x - a| < ε\n⊢ |(x ^ 2 - a ^ 2) / (x - a) - 2 * a| < ε"
  - id: x-squared
    title: The derivative of x²
    mode: typed
    says: The derivative of x² at a is 2a.
    statement: "(a : ℝ) : DerivAt (fun x => x ^ 2) (2 * a) a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, polyrith, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      intro ε hε
      use ε
      constructor
      · exact hε
      intro x hx0 hx
      show |(x ^ 2 - a ^ 2) / (x - a) - 2 * a| < ε
      have hne : x - a ≠ 0 := abs_pos.mp hx0
      have hq : (x ^ 2 - a ^ 2) / (x - a) = x + a := by
        field_simp
        ring
      rw [hq]
      have e : x + a - 2 * a = x - a := by ring
      rw [e]
      exact hx
  - id: constant
    title: A constant
    mode: typed
    says: A function whose value is always c has derivative 0 at every point a.
    statement: "(a c : ℝ) : DerivAt (fun _ => c) 0 a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      intro ε hε
      use 1
      constructor
      · norm_num
      intro x hx0 hx
      show |(c - c) / (x - a) - 0| < ε
      rw [sub_self, zero_div, sub_zero, abs_zero]
      exact hε
  - id: line
    title: A straight line
    mode: typed
    says: The line m x + b has derivative m, its slope, at every point a.
    statement: "(m b a : ℝ) : DerivAt (fun x => m * x + b) m a"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*", "*eriv*", "*slope*"]
    solution: |
      intro ε hε
      use 1
      constructor
      · norm_num
      intro x hx0 hx
      show |(m * x + b - (m * a + b)) / (x - a) - m| < ε
      have hne : x - a ≠ 0 := abs_pos.mp hx0
      have hq : (m * x + b - (m * a + b)) / (x - a) = m := by
        field_simp
        ring
      rw [hq, sub_self, abs_zero]
      exact hε
  - id: differentiable-continuous
    kind: fill
    title: A derivative makes it continuous
    says: If f has derivative f prime at a, then f is continuous at a.
    statement: "(f : ℝ → ℝ) (f' a : ℝ) (hf : DerivAt f f' a) : ContAt f a"
    proof: |
      intro ε hε
      obtain ⟨δ₁, hδ₁, h₁⟩ := hf 1 (by norm_num)
      use min δ₁ (<gap>)
      constructor
      · positivity
      intro x hx
      by_cases hxa : x = a
      · rw [hxa, sub_self, abs_zero]
        exact hε
      have hne : x - a ≠ 0 := sub_ne_zero.mpr hxa
      have hq := h₁ x (abs_pos.mpr hne) (lt_of_lt_of_le hx (min_le_left _ _))
      have hb : |(f x - f a) / (x - a)| < |f'| + 1 := by
        calc |(f x - f a) / (x - a)| = |((f x - f a) / (x - a) - f') + f'| := by ring_nf
          _ ≤ |(f x - f a) / (x - a) - f'| + |f'| := abs_add_le _ _
          _ < |f'| + 1 := by linarith
      have e : f x - f a = (f x - f a) / (x - a) * (x - a) := by field_simp
      rw [e, abs_mul]
      have hx2 := lt_of_lt_of_le hx (min_le_right _ _)
      rw [lt_div_iff₀ (by positivity)] at hx2
      calc |(f x - f a) / (x - a)| * |x - a| ≤ (|f'| + 1) * |x - a| := by gcongr
        _ = |x - a| * (|f'| + 1) := by ring
        _ < ε := hx2
    options:
      - "ε / (|f'| + 1)"
      - "ε / |f'|"
      - "ε"
    solution: "ε / (|f'| + 1)"
  - id: corner
    kind: fill
    title: A corner
    says: The absolute value has no derivative at 0, whatever number L is offered for it.
    statement: "(L : ℝ) : ¬ DerivAt (fun x => |x|) L 0"
    proof: |
      intro h
      obtain ⟨δ, hδ, hs⟩ := h <gap> (by norm_num)
      have hpos : |δ / 2| = δ / 2 := abs_of_pos (by positivity)
      have hneg : |-(δ / 2)| = δ / 2 := by rw [abs_neg, hpos]
      have hr := hs (δ / 2) (by rw [sub_zero, hpos]; positivity) (by rw [sub_zero, hpos]; linarith)
      have hl := hs (-(δ / 2)) (by rw [sub_zero, hneg]; positivity) (by rw [sub_zero, hneg]; linarith)
      change |(|δ / 2| - |0|) / (δ / 2 - 0) - L| < _ at hr
      change |(|-(δ / 2)| - |0|) / (-(δ / 2) - 0) - L| < _ at hl
      have hd : δ / 2 ≠ 0 := by positivity
      rw [hpos, abs_zero, sub_zero, div_self hd, abs_lt] at hr
      rw [hneg, abs_zero, sub_zero, sub_zero, div_neg, div_self hd, abs_lt] at hl
      linarith
    options:
      - "1"
      - "2"
      - "3"
    solution: "1"
---

A straight line has a slope: how far it rises for each step to the right. A curve does not, not one slope for all of it. But near a single point a smooth curve looks more and more like a straight line, and that line's slope is the curve's **derivative** there. *Epsilon and delta* gave the words to say "near a point" exactly. This lesson uses them to say what the derivative is.

## Secants and the tangent

Take f x = x² and the point a. A **secant** is the line through two points of the curve: (a, f a) and a second one, (a + h, f (a + h)), a distance h along. Its slope is the rise over the run:

(f (a + h) − f a) divided by h.

Move the second point toward the first and the secant turns, settling on the line that only touches the curve at a, the **tangent**. Drag h toward 0 from either side and watch the slope.

```widget
type: secant-tangent
function: "x^2"
at: 1
h: 1.5
caption: "x² at 1. The secant's slope is 2 + h. As h shrinks to 0, from the right or the left, it settles on 2."
```

For x² the slope can be worked out for every h. Decide whether this is right.

```exercise
id: secant-slope
```

So the slope is 2a + h, and as h goes to 0 it goes to 2a. h itself is never 0: at h = 0 there is no second point and no line, and the formula would divide by 0. That is exactly the situation of *Epsilon and delta*: a limit at a point, which never looks at the point.

## The definition

Write x for the second point, a + h, so that h is x − a. The slope of the secant through a and x is the **difference quotient**: (f x − f a) divided by (x − a).

f has **derivative** `f'`{say: f prime} at a if the difference quotient tends to `f'`{say: f prime} as x tends to a. In Lean the lesson writes it `DerivAt`{say: deriv at}, a `LimAt`{say: lim at} of the difference quotient:

```lean say: Deriv at f, f prime, a means: the function taking x to f x minus f a, over x minus a, tends to f prime as x tends to a.
def DerivAt (f : ℝ → ℝ) (f' a : ℝ) : Prop :=
  LimAt (fun x => (f x - f a) / (x - a)) a f'
```

The prime mark is part of the name: `f'`{say: f prime} is just a number. Unfolded, `DerivAt f f' a`{say: deriv at f, f prime, a} says: for every ε greater than 0 there is a δ greater than 0 such that every x within δ of a, other than a, has the difference quotient within ε of `f'`{say: f prime}. The lesson carries `LimAt`{say: lim at} from *Epsilon and delta*, and `ContAt`{say: cont at} from *Continuity*.

## The derivative of x²

At x ≠ a the difference quotient of x², (x² − a²) divided by (x − a), is x + a, because x² − a² is (x − a)(x + a). Then |(x + a) − 2a| is |x − a|, which is less than ε when |x − a| is. So δ is ε itself.

The proof starts as every limit proof does: `intro ε hε`{say: intro epsilon, h epsilon}, `use ε`, `constructor`, and the positivity of δ. Then x comes in. Predict what is left.

```exercise
id: after-intro
```

That is how the app prints the goal. Lean keeps it in an unsimplified form, with the `fun` from the definition still applied to x, so `rw` cannot find (x² − a²) divided by (x − a) in it yet. Restate it first with `show`, as in *Sets are predicates*: `show |(x ^ 2 - a ^ 2) / (x - a) - 2 * a| < ε`{say: show the absolute value of x squared minus a squared over x minus a, minus 2 a, is less than epsilon}.

Then the quotient. As in *Solving equations*, `field_simp` clears a division only when it knows the divisor is not 0, so give it `have hne : x - a ≠ 0 := abs_pos.mp hx0`{say: have h n e, x minus a is not 0, from abs pos m p, h x 0}. With that, `have hq : (x ^ 2 - a ^ 2) / (x - a) = x + a`{say: have h q, x squared minus a squared over x minus a equals x plus a} is `field_simp` then `ring`. Rewrite with it, turn x + a − 2a into x − a with `ring`, and finish with `hx`{say: h x}.

```exercise
id: x-squared
```

## Constants and lines

A constant function has derivative 0: its difference quotient is (c − c) divided by (x − a), which is 0 for every x. Any δ will do; take 1, as in *Epsilon and delta*. After `show |(c - c) / (x - a) - 0| < ε`{say: show the absolute value of c minus c over x minus a, minus 0, is less than epsilon}, the rewrites `sub_self`, `zero_div`, `sub_zero` and `abs_zero` bring it down to 0 < ε.

```exercise
id: constant
```

A line m x + b has derivative m, its slope, everywhere. Its difference quotient is (m x + b − (m a + b)) divided by (x − a), which is m whenever x ≠ a, by `field_simp` and `ring` as for x². So the quotient is not just close to m, it is m, and again any δ will do.

```exercise
id: line
```

## A derivative makes it continuous

If f has a derivative at a, then f is continuous at a. Near a, f x − f a is the difference quotient times (x − a):

|f x − f a| is the size of the difference quotient times |x − a|.

The difference quotient tends to f prime, so near a it stays within 1 of f prime (ask the derivative for ε = 1), and its size is less than |f prime| + 1. Then |f x − f a| is less than |x − a| times the number |f prime| + 1, and that is small when x is close to a.

So δ has two jobs, as for x² in *Epsilon and delta*: keep x close enough for the bound on the quotient, and close enough that |x − a| times the number |f prime| + 1 is below ε. Take the smaller of the two. And x = a itself, which a limit leaves out but continuity does not, is split off: `by_cases hxa : x = a`{say: by cases, h x a, x equals a} gives two cases, one where x = a and one where x ≠ a. In the first, |f a − f a| is 0.

Fill in the second job's δ. It has to be positive whatever f prime is, 0 included.

```exercise
id: differentiable-continuous
```

The other way does not hold: a continuous function need not have a derivative.

## A corner

|x| is continuous at 0, but it has a corner there. To the right of 0 its graph is the line x, slope 1; to the left it is the line −x, slope −1. Every secant from 0 has slope 1 or −1, depending on the side, and the two never meet.

```widget
type: secant-tangent
function: "|x|"
at: 0
h: 1
x: [-2, 2]
y: [-0.5, 2]
caption: "|x| at 0. For h greater than 0 the slope is 1; for h less than 0 it is −1. No single number is the limit."
```

To prove no number L is the derivative, play the other side, as with the step in *Continuity*: assume it is, with `intro h`, and choose ε. Whatever δ comes back, x = δ divided by 2 and x = −δ divided by 2 are both within it. At the first the difference quotient is 1, at the second it is −1, and both would have to be within ε of L. So L would be within ε of 1 and within ε of −1, two numbers 2 apart.

Choose ε so that no L can do both. The proof below is complete except for that choice. Reading it: each `(by rw [sub_zero, hpos]; positivity)`{say: by rewrite sub zero, h pos, then positivity} proves a side fact on one line, the `;`{say: semicolon} running one tactic after another; `change … at`{say: change, at} does for a fact what `show` does for the goal, writing the quotient out; `positivity` also proves δ divided by 2 is not 0, which `div_self` needs; and `div_neg` moves a minus sign out of the bottom of a fraction. At the end, `linarith` must find a contradiction in the two facts about L.

```exercise
id: corner
```

## What you used

- The derivative of f at a is the limit of the difference quotient, (f x − f a) divided by (x − a), as x tends to a: the slopes of secants, closing in on the tangent.
- For x², the quotient is x + a when x ≠ a, so its limit is 2a. A constant has derivative 0, a line m x + b has derivative m.
- In Lean, `show` restates the goal with the definition's `fun` applied, and `field_simp`, given x − a ≠ 0, clears the quotient.
- A function with a derivative at a is continuous at a. A continuous function need not have a derivative: |x| at 0.
- Mathlib has its own derivative, `HasDerivAt`{say: has deriv at}. The lessons after this one carry a bridge between it and `DerivAt`{say: deriv at}, proved once, so that they can use Mathlib's theorems about derivatives.
