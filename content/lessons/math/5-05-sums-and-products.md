---
id: math-5-sums-products
title: Sums and products of limits
track: math
level: 5
order: 5
concepts: [limit-algebra]
summary: The ε/2 trick for sums, and the bound that products need first; choose names an N for every ε.
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: past-the-larger
    title: Past the larger, past each
    mode: typed
    says: If n is at least the larger of N and K, then n is at least N.
    statement: "(N K n : ℕ) (hn : n ≥ max N K) : n ≥ N"
    forbid: [grind, aesop, exact?, apply?, hint]
    solution: |
      exact le_of_max_le_left hn
  - id: sum
    title: The limit of a sum
    mode: typed
    says: If a tends to L and b tends to M, then the sequence whose terms are a n + b n tends to L + M.
    statement: "(a b : ℕ → ℝ) (L M : ℝ) (ha : TendsTo a L) (hb : TendsTo b M) : TendsTo (fun n => a n + b n) (L + M)"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist_*", "*edist*", "*nndist*", "*tendsto*", "*Tendsto*"]
    solution: |
      intro ε hε
      specialize ha (ε / 2) (by linarith)
      obtain ⟨N, hN⟩ := ha
      specialize hb (ε / 2) (by linarith)
      obtain ⟨K, hK⟩ := hb
      use max N K
      intro n hn
      specialize hN n (le_of_max_le_left hn)
      specialize hK n (le_of_max_le_right hn)
      calc |a n + b n - (L + M)| = |(a n - L) + (b n - M)| := by ring_nf
        _ ≤ |a n - L| + |b n - M| := abs_add_le (a n - L) (b n - M)
        _ < ε := by linarith
  - id: divide-by-c
    kind: flaw
    title: Where it breaks
    says: A proof that if a tends to L, then for any real number c the sequence c · a n tends to c · L.
    steps:
      - "Let ε > 0. We need an N such that |c · a n − c · L| < ε for every n ≥ N."
      - "For every n, |c · a n − c · L| = |c| · |a n − L|."
      - "Since a tends to L, there is an N such that |a n − L| < ε/|c| for every n ≥ N."
      - "So, by step 3, for every n ≥ N, |c| · |a n − L| < |c| · (ε/|c|) = ε."
    flaw: 3
    why: "A limit answers only a positive ε, and ε/|c| is not one when c is 0: nothing may be divided by 0. Either treat c = 0 on its own (every term is then 0), or ask for ε/(|c| + 1), which is positive whatever c is and still small enough. The last step rests on this one and falls with it."
  - id: bounded
    title: Bounded from some place on
    mode: typed
    says: If a tends to L, then there are a number B and a place N such that |a n| ≤ B for every n ≥ N.
    statement: "(a : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) : ∃ B : ℝ, ∃ N : ℕ, ∀ n ≥ N, |a n| ≤ B"
    forbid: [grind, aesop, bound, polyrith, exact?, apply?, rw?, hint, "*dist_*", "*edist*", "*nndist*", "*tendsto*", "*Tendsto*", "*ounded*"]
    solution: |
      specialize ha 1 (by norm_num)
      obtain ⟨N, hN⟩ := ha
      use |L| + 1, N
      intro n hn
      specialize hN n hn
      calc |a n| = |(a n - L) + L| := by ring_nf
        _ ≤ |a n - L| + |L| := abs_add_le (a n - L) L
        _ ≤ |L| + 1 := by linarith
  - id: product-split
    kind: fill
    title: Split a product
    says: For any real numbers x, y, L and M, |xy − LM| ≤ |x| · |y − M| + |M| · |x − L|.
    statement: "(x y L M : ℝ) : |x * y - L * M| ≤ |x| * |y - M| + |M| * |x - L|"
    proof: |
      calc |x * y - L * M| = |<gap>| := by ring_nf
        _ ≤ |x * (y - M)| + |M * (x - L)| := abs_add_le (x * (y - M)) (M * (x - L))
        _ = |x| * |y - M| + |M| * |x - L| := by rw [abs_mul, abs_mul]
    options:
      - "x * (y - M) + M * (x - L)"
      - "x * (y - M) + L * (x - M)"
      - "(x - L) * (y - M)"
    solution: "x * (y - M) + M * (x - L)"
  - id: product
    kind: fill
    title: The limit of a product
    says: If a tends to L and b tends to M, then the sequence whose terms are a n · b n tends to L · M.
    statement: "(a b : ℕ → ℝ) (L M : ℝ) (ha : TendsTo a L) (hb : TendsTo b M) : TendsTo (fun n => a n * b n) (L * M)"
    given: |
      theorem bounded_pos (a : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) :
          ∃ B > 0, ∃ N : ℕ, ∀ n ≥ N, |a n| ≤ B := by
        specialize ha 1 (by norm_num)
        obtain ⟨N, hN⟩ := ha
        use |L| + 1
        constructor
        · positivity
        use N
        intro n hn
        specialize hN n hn
        calc |a n| = |(a n - L) + L| := by ring_nf
          _ ≤ |a n - L| + |L| := abs_add_le (a n - L) L
          _ ≤ |L| + 1 := by linarith
      theorem product_split (x y L M : ℝ) :
          |x * y - L * M| ≤ |x| * |y - M| + |M| * |x - L| := by
        calc |x * y - L * M| = |x * (y - M) + M * (x - L)| := by ring_nf
          _ ≤ |x * (y - M)| + |M * (x - L)| := abs_add_le (x * (y - M)) (M * (x - L))
          _ = |x| * |y - M| + |M| * |x - L| := by rw [abs_mul, abs_mul]
      theorem small_product (x y L M B ε : ℝ) (hB : 0 < B) (hx : |x| ≤ B)
          (hy : |y - M| < ε / (2 * B)) (hxL : |x - L| < ε / (2 * (|M| + 1))) :
          |x * y - L * M| < ε := by
        have h1 : |x| * |y - M| ≤ B * |y - M| := by gcongr
        have h2 : B * |y - M| < B * (ε / (2 * B)) := by gcongr
        have h3 : B * (ε / (2 * B)) = ε / 2 := by field_simp
        have h4 : |M| * |x - L| ≤ |M| * (ε / (2 * (|M| + 1))) := by gcongr
        have h5 : |M| * (ε / (2 * (|M| + 1))) ≤ (|M| + 1) * (ε / (2 * (|M| + 1))) := by
          have h0 : 0 ≤ ε / (2 * (|M| + 1)) := le_trans (abs_nonneg (x - L)) hxL.le
          nlinarith
        have h6 : (|M| + 1) * (ε / (2 * (|M| + 1))) = ε / 2 := by field_simp
        linarith [product_split x y L M]
    proof: |
      intro ε hε
      obtain ⟨B, hB, J, hJ⟩ := bounded_pos a L ha
      specialize ha (ε / (2 * (|M| + 1))) (by positivity)
      obtain ⟨N, hN⟩ := ha
      <gap>
      obtain ⟨K, hK⟩ := hb
      use max J (max N K)
      intro n hn
      specialize hJ n (le_of_max_le_left hn)
      specialize hN n (le_of_max_le_left (le_of_max_le_right hn))
      specialize hK n (le_of_max_le_right (le_of_max_le_right hn))
      exact small_product (a n) (b n) L M B ε hB hJ hK hN
    options:
      - "specialize hb (ε / 2) (by positivity)"
      - "specialize hb (ε / (2 * B)) (by positivity)"
      - "specialize hb (ε / (2 * (|M| + 1))) (by positivity)"
    solution: "specialize hb (ε / (2 * B)) (by positivity)"
  - id: after-choose
    kind: predict
    title: One for each, all at once
    says: Suppose that for every natural number n there is an m with f(m) greater than n. Choose one such m for every n.
    statement: "(f : ℕ → ℕ) (h : ∀ n, ∃ m, f m > n) : ∃ g : ℕ → ℕ, ∀ n, f (g n) > n"
    move: choose g hg using h
    options:
      - "f g : ℕ → ℕ\nhg : ∀ (n : ℕ), f (g n) > n\n⊢ ∃ g, ∀ (n : ℕ), f (g n) > n"
      - "f : ℕ → ℕ\ng : ℕ\nhg : ∀ (n : ℕ), f g > n\n⊢ ∃ g, ∀ (n : ℕ), f (g n) > n"
      - "f g : ℕ → ℕ\nh : ∀ (n : ℕ), ∃ m, f m > n\nhg : ∀ (n : ℕ), f (g n) > n\n⊢ ∃ g, ∀ (n : ℕ), f (g n) > n"
    solution: "f g : ℕ → ℕ\nhg : ∀ (n : ℕ), f (g n) > n\n⊢ ∃ g, ∀ (n : ℕ), f (g n) > n"
  - id: a-place-for-each
    title: A place for every band
    mode: typed
    says: If a tends to L, there is a function N such that for every natural number k, every term from place N(k) on is within 1/(k + 1) of L.
    statement: "(a : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) : ∃ N : ℕ → ℕ, ∀ k : ℕ, ∀ n ≥ N k, |a n - L| < 1 / ((k : ℝ) + 1)"
    forbid: [grind, aesop, exact?, apply?, hint, Exists.choose_spec, Classical.choose, "*choice*", "*Choice*", "*skolem*", "*Skolem*"]
    solution: |
      have h : ∀ k : ℕ, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < 1 / ((k : ℝ) + 1) := by
        intro k
        apply ha
        positivity
      choose N hN using h
      use N
---

Proving a limit from the definition, one sequence at a time, is slow. Nobody does it for long. Limits are found from other limits by a few laws: the limit of a sum is the sum of the limits, and the same for a product. Each law is proved once from the definition, and after that the definition can mostly stay shut. This lesson proves the two.

Both proofs take two limits as facts, as in *Only one limit*, and you choose what ε to ask each for.

## Two sequences and their sum

Here is a sequence that tends to 1 and one that tends to 2. Set each band to the same half-width, and note the N the picture finds for each.

```widget
type: sequence-limit
term: "1 + 1/(n+1)"
limit: 1
epsilon: 0.1
start: 0
count: 40
caption: "a n = 1 + 1/(n + 1) tends to 1."
```

```widget
type: sequence-limit
term: "2 + (-1)^n/(n+1)"
limit: 2
epsilon: 0.1
start: 0
count: 40
caption: "b n = 2 + (−1)ⁿ/(n + 1) tends to 2, from both sides."
```

Their sum, term by term, should tend to 3. Its band below is twice as wide as the two above.

```widget
type: sequence-limit
term: "3 + 1/(n+1) + (-1)^n/(n+1)"
limit: 3
epsilon: 0.2
start: 0
count: 40
caption: "a n + b n. Its distance from 3 is at most the two distances above added together."
```

A term of the sum misses 3 by at most what a n misses 1 by plus what b n misses 2 by. So once both of those are below 0.1, the sum is within 0.2 of 3. With the bands as they start, the picture finds the place 10 for each part and 9 for the sum. It looks for the first place that works, and the sum happens to get there one term sooner. The larger of the two places for the parts always works for the sum, and that is the one a proof gives. That is the whole idea, and it is the triangle inequality again.

## The sum, proved

Say it with ε. We want |(a n + b n) − (L + M)| < ε. Regroup, and the triangle inequality splits it:

|(a n + b n) − (L + M)| = |(a n − L) + (b n − M)| ≤ |a n − L| + |b n − M|

So ask each limit for ε/2. The first answers with an N and the second with a K, and the place to give is the larger of them, `max N K`. This time the larger number is your answer to the goal, so it goes in with `use`.

After `use max N K` and `intro n hn`, the fact about n is `hn : n ≥ max N K`. The two facts from the limits want n ≥ N and n ≥ K. The library goes from the one to the others with `le_of_max_le_left`{say: l e of max l e left} and `le_of_max_le_right`{say: l e of max l e right}: give either of them `hn`.

```exercise
id: past-the-larger
```

One thing to expect on the screen. The sequence in the goal is written `fun n => a n + b n`{say: the function taking n to a n plus b n}, which is how Lean writes "the sequence whose term at place n is a n + b n". After `intro n hn` the goal shows that function applied to n. Read it as a n + b n: Lean treats the two as the same, and your `calc` can start from `|a n + b n - (L + M)|`.

The plan:

1. `intro ε hε`{say: intro epsilon, h epsilon}.
2. Specialize `ha` at ε/2 and `obtain` its N. The same for `hb`, with K.
3. `use max N K`, then `intro n hn`.
4. Specialize `hN` at n, with `le_of_max_le_left hn`{say: l e of max l e left, h n} as the proof that n ≥ N. The same for `hK`, with the right-hand fact.
5. A `calc` of three links: regroup with `ring_nf`, split with `abs_add_le`{say: abs add L E}, and finish with `linarith`, which adds the two halves.

```exercise
id: sum
```

The N for the sum came from the two N's for the parts. The proof never looked at what a and b are.

## A constant multiple

Multiplying every term by a fixed number c multiplies the limit by c. The scratch work is short: |c · a n − c · L| = |c| · |a n − L|, so to get that below ε, ask a for ε/|c|. Here is that proof written out.

```exercise
id: divide-by-c
```

The repair to remember is the second one: divide by |c| + 1. It costs nothing, and it never divides by 0. The product law needs it.

## Bounded from some place on

A product is harder than a sum, because the miss of a n · b n depends on how big the terms are, not only on how close they are. So first: a sequence with a limit cannot have large terms for ever.

> If a tends to L, then from some place on, |a n| ≤ |L| + 1.

Ask the limit for ε = 1. From some N on, every term is within 1 of L, and the triangle inequality, going from 0 to a n by way of L, gives

|a n| = |(a n − L) + L| ≤ |a n − L| + |L| ≤ |L| + 1

The goal asks for two things, a bound B and a place N. Give both in one line: `use |L| + 1, N`{say: use the size of L plus 1, and N}.

```exercise
id: bounded
```

The early terms, before N, may be as large as they like. The limit says nothing about them, and the product law will not need them.

## The product

Now suppose a tends to L and b tends to M. We want |a n · b n − L · M| small. The trick is the one from *Absolute value and distance*: take something away and add it back. Here it is a n · M. That turns the difference into a sum of two pieces, one that is small because b n is close to M and one that is small because a n is close to L.

Then the triangle inequality splits the sum, and the size of a product is the product of the sizes, which the library has as `abs_mul`{say: abs mul}. Write x for a n and y for b n. Which sum goes inside the bars?

```exercise
id: product-split
```

With a n · M taken away and added back,

a n · b n − L · M = a n · (b n − M) + M · (a n − L)

so the miss of the product is at most

|a n| · |b n − M| + |M| · |a n − L|

and each of the two pieces should be below ε/2.

- The second piece has the fixed number |M| in front. Ask a for ε/(2(|M| + 1)), with the + 1 for the same reason as before: M may be 0.
- The first piece has |a n| in front, which changes with n. That is what the bound is for: from some place J on, |a n| ≤ B. What should b be asked for, so that B times it is ε/2?

The Lean proof has the same shape as the sum's, with three places to get past, J, N and K, and so a `max` inside a `max`. The arithmetic of the last step is long and holds no new idea, so it is a theorem given to you, `small_product`{say: small product}. The bound is given too, in a form that also says B is positive. One line is left to you: the one that asks b for its band.

```exercise
id: product
```

That is the product law. The two together give the limit of any polynomial in sequences whose limits are known, with no ε in sight.

## Choose

The definition says: for every ε there is an N. A proof of a limit gives a recipe that turns ε into N. So a limit ought to hand you a function, and not only one N at a time. The move **choose** makes that function.

From a fact of the form "for every n there is an m such that …", `choose g hg using h`{say: choose g, h g, using h} gives a function g, which picks one such m for each n, and a fact `hg` saying that g n always is one.

```exercise
id: after-choose
```

The fact `h` has gone, and in its place are the function and what is known about it. This is how "for every … there is …" becomes "there is a function": all the choices are made at once.

Use it on a limit. Suppose a tends to L, and for each natural number k consider the band of half-width 1/(k + 1). The limit gives a place for each band. You are asked for all those places together, as one function N.

1. First state, with `have`, that for every k there is such a place. Prove it as you used a limit in *Epsilon and N*: take a k, hand the goal to the limit with `apply`, and what is left is that 1/(k + 1) is positive.
2. Turn that fact into a function with `choose`.
3. Give the function with `use`. Nothing is left to prove after that: the fact that came with the function is exactly what remains, and `use` finds it.

The statement after `have` is the goal with the function taken out. It is long to type, so here it is:

```lean
have h : ∀ k : ℕ, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < 1 / ((k : ℝ) + 1) := by
```

```exercise
id: a-place-for-each
```

A function like this, a place for every band, is what later proofs use to pick out terms of a sequence one after another.

## What you used

- For a sum, ask each limit for ε/2 and give `max N K`. `le_of_max_le_left`{say: l e of max l e left} and `le_of_max_le_right`{say: l e of max l e right} take n ≥ max N K back to n ≥ N and n ≥ K.
- Never divide by a number that might be 0: divide by |c| + 1.
- A sequence with a limit is bounded from some place on: ask for ε = 1.
- For a product, take away and add back a n · M, then use the bound on a n.
- `choose g hg using h`{say: choose g, h g, using h} turns "for every n there is an m" into a function g and a fact about it.
