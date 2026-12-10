---
id: math-6-epsilon-delta
title: Epsilon and delta
track: math
level: 6
order: 1
concepts: [function-limits]
summary: The limit of a function at a point, the same game as ε and N with δ in place of N.
given: |
  def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
    ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
  noncomputable def h (x : ℝ) : ℝ := (x ^ 2 - 1) / (x - 1)
exercises:
  - id: side-by-side
    kind: match
    title: N for a sequence, δ for a function
    says: Each sentence is about h, the function with a hole at 1. Pair it with its Lean.
    english:
      - h x tends to 2 as x tends to 1.
      - h at 1 + 1/(n + 1) tends to 2 as n grows.
      - One δ serves for every ε.
      - Every x near 1, 1 itself included, has h x near 2.
    lean:
      - "∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - 1| → |x - 1| < δ → |h x - 2| < ε"
      - "∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |h (1 + 1 / ((n : ℝ) + 1)) - 2| < ε"
      - "∃ δ > 0, ∀ ε > 0, ∀ x, 0 < |x - 1| → |x - 1| < δ → |h x - 2| < ε"
      - "∀ ε > 0, ∃ δ > 0, ∀ x, |x - 1| < δ → |h x - 2| < ε"
  - id: after-use
    kind: predict
    title: A δ, and a promise
    says: 3x + 1 tends to 7 as x tends to 2. Let ε be given; offer ε/3 as δ.
    statement: ": LimAt (fun x => 3 * x + 1) 2 7"
    before: |
      intro ε hε
    move: use ε / 3
    options:
      - "ε : ℝ\nhε : ε > 0\n⊢ ε / 3 > 0 ∧ ∀ (x : ℝ), 0 < |x - 2| → |x - 2| < ε / 3 → |3 * x + 1 - 7| < ε"
      - "ε : ℝ\nhε : ε > 0\n⊢ ∀ (x : ℝ), 0 < |x - 2| → |x - 2| < ε / 3 → |3 * x + 1 - 7| < ε"
      - "ε : ℝ\nhε : ε > 0\n⊢ ∃ δ > 0, ∀ (x : ℝ), 0 < |x - 2| → |x - 2| < δ → |3 * x + 1 - 7| < ε / 3"
    solution: "ε : ℝ\nhε : ε > 0\n⊢ ε / 3 > 0 ∧ ∀ (x : ℝ), 0 < |x - 2| → |x - 2| < ε / 3 → |3 * x + 1 - 7| < ε"
  - id: three-x-plus-one
    title: 3x + 1 at 2
    mode: typed
    says: 3x + 1 tends to 7 as x tends to 2.
    statement: ": LimAt (fun x => 3 * x + 1) 2 7"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*"]
    solution: |
      intro ε hε
      use ε / 3
      constructor
      · positivity
      intro x hx0 hx
      rw [abs_lt] at hx ⊢
      constructor
      · linarith
      · linarith
  - id: constant
    title: A constant function
    mode: typed
    says: The function whose value is always c tends to c at every point a.
    statement: "(a c : ℝ) : LimAt (fun _ => c) a c"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*"]
    solution: |
      intro ε hε
      use 1
      constructor
      · norm_num
      intro x hx0 hx
      rw [sub_self, abs_zero]
      exact hε
  - id: value-in-the-hole
    kind: truefalse
    title: What Lean puts in the hole
    says: In Lean, h at 1 is 0.
    statement: ": h 1 = 0"
    truth: true
    why: "h 1 is (1² − 1)/(1 − 1), which is 0/0, and in Lean x/0 is 0 (Which numbers?). The limit is 2 all the same: it never looks at x = 1."
    solution: |
      norm_num [h]
  - id: the-hole
    title: A limit at a hole
    mode: typed
    says: (x² − 1)/(x − 1) tends to 2 as x tends to 1.
    statement: ": LimAt h 1 2"
    forbid: [simp, simp_all, simpa, aesop, grind, bound, exact?, apply?, rw?, hint, fun_prop, continuity, "*ontinuous*", "*Metric*", "*dist_*", "*edist*", "*nndist*", "*opolog*", "*tendsto*", "*Tendsto*", "*nhds*"]
    solution: |
      intro ε hε
      use ε
      constructor
      · exact hε
      intro x hx0 hx
      have hne : x - 1 ≠ 0 := abs_pos.mp hx0
      have hx' : h x = x + 1 := by
        unfold h
        field_simp
        ring
      rw [hx']
      have e : x + 1 - 2 = x - 1 := by ring
      rw [e]
      exact hx
  - id: delta-after-x
    kind: flaw
    title: Too late to choose
    says: A proof that x² tends to a² as x tends to a.
    steps:
      - "Let ε > 0."
      - "Take δ = ε / (|x + a| + 1). It is positive."
      - "Let x be within δ of a, and not a."
      - "Then |x² − a²| = |x − a| · |x + a| < δ · (|x + a| + 1) = ε."
    flaw: 2
    why: "δ has to be chosen before x is given: the definition says there is a δ, and then for every x. This δ is made from x, which does not exist yet. A δ that worked would have to serve every x near a at once, and |x + a| changes with x. The fix is to keep x near a first (δ at most 1), so that |x + a| is at most 2|a| + 1 whichever x it is."
  - id: x-squared
    kind: fill
    title: Two conditions on δ
    says: x² tends to a² as x tends to a.
    statement: "(a : ℝ) : LimAt (fun x => x ^ 2) a (a ^ 2)"
    proof: |
      intro ε hε
      use min 1 (<gap>)
      constructor
      · positivity
      intro x hx0 hx
      have h1 := lt_of_lt_of_le hx (min_le_left _ _)
      have h2 := lt_of_lt_of_le hx (min_le_right _ _)
      have h3 : |x + a| < 2 * |a| + 1 := by
        calc |x + a| = |(x - a) + 2 * a| := by ring_nf
          _ ≤ |x - a| + |2 * a| := abs_add_le _ _
          _ = |x - a| + 2 * |a| := by rw [abs_mul, abs_two]
          _ < 2 * |a| + 1 := by linarith
      have h4 : x ^ 2 - a ^ 2 = (x - a) * (x + a) := by ring
      rw [h4, abs_mul]
      rw [lt_div_iff₀ (by positivity)] at h2
      calc |x - a| * |x + a| ≤ |x - a| * (2 * |a| + 1) := by gcongr
        _ < ε := h2
    options:
      - "ε / (2 * |a| + 1)"
      - "ε / (2 * |a|)"
      - "2 * |a| + 1"
    solution: "ε / (2 * |a| + 1)"
---

In Level 5 a sequence had a limit when its terms, from some place on, stayed within ε of it. A function on the real numbers has limits too, but there is no "from some place on" for x. What takes its place is "close enough to a point".

## For every ε, a δ

Say f is a function and a is a point. "f x tends to L as x tends to a" means that f x can be kept as close to L as anyone asks, by keeping x close enough to a:

> For every ε greater than 0 there is a δ greater than 0 such that every x within δ of a, other than a itself, has f x within ε of L.

It is the game of *Epsilon and N* again. Someone names ε, how close f x must be to L. You answer with δ, how close x must be to a. Where N said "far enough along", δ says "near enough to a".

In Lean the lesson writes it as `LimAt`{say: lim at}:

```lean say: Lim at f, a, L means: for every epsilon greater than 0, there is a delta greater than 0, such that for every x, if 0 is less than the distance from x to a, and that distance is less than delta, then the distance from f x to L is less than epsilon.
def LimAt (f : ℝ → ℝ) (a L : ℝ) : Prop :=
  ∀ ε > 0, ∃ δ > 0, ∀ x, 0 < |x - a| → |x - a| < δ → |f x - L| < ε
```

Read it as you read `TendsTo`. The three letters ε, δ and x come in that order, and the order matters: ε is given first, δ is chosen knowing ε, and only then does x come, any x at all within δ of a. The condition 0 < |x − a| says x is not a itself: the limit at a is about the points near a and never about a.

The picture below is the definition as a game. ε is how far the band reaches above and below L, δ how far the strip reaches either side of a. The box turns green when every x in the strip, a left out, has f x inside the band.

```widget
type: epsilon-delta
function: "x^2"
at: 2
epsilon: 1
delta: 0.5
caption: "x² at 2. Shrink ε, then find a δ that turns it green. The app decides by sampling the strip: a picture of the definition, not a proof."
```

Here is one function's limit four ways, beside a sequence's, to read before you prove any.

```exercise
id: side-by-side
```

## The first proof

Take f x = 3x + 1 at a = 2. Its limit should be 7. Scratch work first, backwards from what is wanted, as in *Proving a limit*:

|3x + 1 − 7| = |3x − 6| = 3 · |x − 2|.

That is less than ε when |x − 2| is less than ε divided by 3. So δ is ε divided by 3.

The first step of the proof is `intro ε hε`{say: intro epsilon, h epsilon}, as for a sequence. Then you give δ with `use`. But `∃ δ > 0`{say: there is a delta greater than 0} hides something: it says "there is a δ that is positive and does the job". Predict what is left after `use ε / 3`.

```exercise
id: after-use
```

So the goal is an "and": first that ε divided by 3 is positive, then the rest. `constructor` splits it, and `positivity` does the first half. For the second, take x and the two facts about it with `intro x hx0 hx`{say: intro x, h x 0, h x}. Then take the bars off: `rw [abs_lt] at hx ⊢`{say: rewrite abs L T at h x and the goal} turns the fact about |x − 2| and the goal into pairs of inequalities; `constructor` splits the goal, and `linarith` does each half.

```exercise
id: three-x-plus-one
```

The easiest limit of all is a constant function. Its value is c everywhere, so f x − c is 0, which is less than any ε. Any δ will do; take 1, split off the proof that 1 > 0 as before, and take x. Then `rw [sub_self, abs_zero]`{say: rewrite sub self, abs zero} turns |c − c| into 0.

```exercise
id: constant
```

## Why not a itself

Take h(x) = (x² − 1)/(x − 1). At x = 1 it is 0/0, which has no honest value. Everywhere else, x² − 1 = (x − 1)(x + 1), so h(x) = x + 1. Drawn, h is the line y = x + 1 with a hole at x = 1, and as x closes in on 1, h(x) closes in on 2.

```widget
type: epsilon-delta
function: "(x^2-1)/(x-1)"
at: 1
limit: 2
epsilon: 0.5
delta: 1
x: [-1, 3]
y: [0, 4]
caption: "A line with a hole at 1. The limit is 2 though nothing sits at 1. The app samples the strip, a left out: a picture, not a proof."
```

Lean has to give h 1 some value, and it does.

```exercise
id: value-in-the-hole
```

That value is 0, nowhere near 2. If the definition looked at x = a, the limit would be spoiled by a value that is an accident of how Lean divides. Leaving a out makes the limit about the shape of h near 1, which is what anyone means by it.

The proof uses the condition 0 < |x − 1| for the first time. To cancel x − 1 you need x − 1 ≠ 0, and the library fact `abs_pos`{say: abs pos} says 0 < |y| exactly when y ≠ 0: `have hne : x - 1 ≠ 0 := abs_pos.mp hx0`{say: have h n e, x minus 1 is not 0, from abs pos dot m p of h x 0}. With that among the facts, prove h x = x + 1 as a `have`: `unfold h`, then `field_simp` to clear the fraction, as in *Solving equations*, then `ring`. Rewrite the goal with it. Then x + 1 − 2 is x − 1: prove that with `ring` as a `have`, rewrite with it, and the goal is `hx`. So δ = ε works.

```exercise
id: the-hole
```

## When δ needs two conditions

For x² at a, the scratch work goes:

|x² − a²| = |x − a| · |x + a|.

The first factor is small when x is near a. The second is not small, and worse, it changes with x. It is tempting to divide by it.

```exercise
id: delta-after-x
```

The way round is to keep x near a first. If |x − a| < 1, then |x + a| = |(x − a) + 2a| ≤ |x − a| + 2|a| < 2|a| + 1, whatever x it is. Now |x² − a²| ≤ |x − a| · (2|a| + 1), and that is less than ε once |x − a| is less than ε divided by (2 times |a| plus 1).

So δ has two jobs: to be at most 1, and to be at most ε divided by (2 times |a| plus 1). The smaller of the two does both, and Lean writes it `min 1 (…)`{say: min of 1 and something}. The facts `min_le_left`{say: min l e left} and `min_le_right`{say: min l e right} say the minimum is at most each. Everything else in the proof is given; near the end, `lt_div_iff₀`{say: l t div iff zero} turns h2 from a division into a product. Choose the second condition.

```exercise
id: x-squared
```

ε divided by 2 times |a| is the bound without the margin. Within δ of a, |x + a| can be more than 2 times |a|, up to that plus δ, so the product can pass ε, for every a other than 0. At a = 0 it is worse still: ε divided by 0 is 0 in Lean, and no δ may be 0. That is where Lean stops, whatever a is: positivity cannot show it is positive, since a may be 0. The other wrong choice, 2 times |a| plus 1, has no ε in it at all, so it cannot shrink when ε does.

## What you used

- f x tends to L as x tends to a: for every positive ε there is a positive δ such that every x with 0 < |x − a| < δ gives |f x − L| < ε.
- The order: ε first, then δ, then x. δ may depend on ε and on a, never on x.
- x = a is left out, so a hole does not matter, and neither does Lean's value for it.
- `use δ` for "there is a positive δ" leaves an "and": that δ is positive, then the rest. `constructor` splits it.
- When one condition on x is not enough, δ is the smaller of two: `min 1 (…)`{say: min of 1 and something}.
