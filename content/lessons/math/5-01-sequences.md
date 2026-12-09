---
id: math-5-sequences
title: Sequences and their graphs
track: math
level: 5
order: 1
concepts: [sequences]
summary: A sequence is a function from the natural numbers; drawn as dots, some settle and some do not.
given: |
  noncomputable def a (n : ℕ) : ℝ := 1 / ((n : ℝ) + 1)
  def b (n : ℕ) : ℝ := (-1) ^ n
  def c (n : ℕ) : ℝ := (n : ℝ) ^ 2
exercises:
  - id: a-term
    title: One term
    mode: typed
    says: The term of a numbered 3 is one quarter.
    statement: ": a 3 = 1 / 4"
    solution: |
      unfold a
      norm_num
  - id: say-it-in-lean
    kind: match
    title: Sentences about a sequence
    says: Each sentence is about the sequence a. Pair it with its Lean.
    english:
      - Every term is positive.
      - Each term is at most the one before it.
      - There is a number that no term goes above.
      - Some term is less than one half.
      - From some term on, every term is less than one half.
    lean:
      - "∀ n, 0 < a n"
      - "∀ n, a (n + 1) ≤ a n"
      - "∃ M : ℝ, ∀ n, a n ≤ M"
      - "∃ n, a n < 1 / 2"
      - "∃ N : ℕ, ∀ n ≥ N, a n < 1 / 2"
  - id: positive
    title: Every term is positive
    mode: typed
    says: Every term of a is positive.
    statement: ": ∀ n, 0 < a n"
    forbid: [aesop, grind, bound, exact?, apply?, hint]
    solution: |
      intro n
      unfold a
      positivity
  - id: decreasing
    title: Each term below the last
    mode: typed
    says: Each term of a is at most the one before it.
    statement: ": ∀ n, a (n + 1) ≤ a n"
    forbid: [aesop, grind, bound, exact?, apply?, hint]
    solution: |
      intro n
      unfold a
      gcongr
      norm_num
  - id: bounded
    title: A ceiling
    mode: typed
    says: There is a number M that no term of a goes above.
    statement: ": ∃ M : ℝ, ∀ n, a n ≤ M"
    forbid: [aesop, grind, bound, exact?, apply?, hint]
    solution: |
      use 1
      intro n
      unfold a
      apply div_le_one_of_le₀
      norm_num
      positivity
  - id: two-steps-on
    title: Back where it was
    mode: typed
    says: Every term of b is equal to the term two places later.
    statement: ": ∀ n, b (n + 2) = b n"
    forbid: [simp, simp_all, simpa, norm_num, aesop, grind, exact?, apply?, rw?, hint]
    solution: |
      intro n
      unfold b
      ring
  - id: b-increasing
    kind: truefalse
    title: Does b ever come down?
    says: Each term of b is at most the next one.
    statement: "(n : ℕ) : b n ≤ b (n + 1)"
    truth: false
    why: "At n = 0 the term is 1 and the next is −1. The sequence goes down at every even n and up at every odd n, so it is neither increasing nor decreasing."
    counterexample: "0"
    close: "norm_num [b]"
  - id: c-under-a-hundred
    kind: truefalse
    title: A ceiling for the squares?
    says: Every term of c is at most 100.
    statement: "(n : ℕ) : c n ≤ 100"
    truth: false
    why: "The term numbered 11 is 121. The same happens with any ceiling: a square gets past it. The first eleven terms, 0 to 100, do stay under."
    counterexample: "11"
    close: "norm_num [c]"
  - id: from-some-term-on
    kind: read
    title: From some term on
    statement: ": ∃ N : ℕ, ∀ n ≥ N, 100 < c n"
    options:
      - From some term on, every term of c is more than 100.
      - Some term of c is more than 100.
      - Every term of c is more than 100.
      - From some term on, every term of c is less than 100.
    solution: From some term on, every term of c is more than 100.
    why: "There is an N: a place in the sequence. For every n ≥ N: all the terms from that place on, not just one of them. Here N = 11 will do. The terms before N are not mentioned, and the first eleven are in fact not more than 100."
---

Level 3 drew functions on the real numbers as graphs. This level is about a simpler kind of function, and about one question to ask of it: where is it heading?

## A function on the natural numbers

A **sequence** is an unending list of numbers, one for each natural number: a first, a second, a third, and so on for ever. Lean counts from 0, so the places in the list are numbered 0, 1, 2, …, and the number at each place is called a **term**.

A list like that is a function. Give it a place n and it gives back the term at that place. So in Lean a sequence of real numbers has the kind `ℕ → ℝ`{say: function from the natural numbers to the real numbers}, and the term at place n is written `a n`, as for any function.

Here is the sequence this level comes back to most often. Its terms are 1, 1/2, 1/3, 1/4, …: the term at place n is 1/(n + 1).

```lean
noncomputable def a (n : ℕ) : ℝ := 1 / ((n : ℝ) + 1)
```

Two things in that line are new. `(n : ℝ)`{say: n as a real number} says that n, a natural number, is to be used as a real number here. That matters: *Which numbers?* showed that division among the natural numbers rounds down, and this division must not. When Lean shows such a number back to you, it marks it with a small arrow, `↑n`{say: n as a real number}. And `noncomputable` only tells Lean not to try to run the definition as a program. Division of real numbers is something Lean reasons about, not something it carries out.

The bottom of the fraction is n + 1 and not n, so that no term divides by 0.

In *Functions, increasing and bounded* the graph of a function was a curve. A sequence has a value only at 0, 1, 2, …, so its graph is a row of dots. The dots of a sit on this curve, above the whole numbers. Move the point to 0, 1, 2 and 3 and read off the terms.

```widget
type: plot
functions: ["1/(x+1)"]
x: [0, 10]
y: [0, 1.2]
domain: [0, 10]
trace: 3
caption: "The curve 1/(x + 1). The sequence a is this curve read only at x = 0, 1, 2, 3, …"
```

To prove what a term is, open the definition with `unfold a`, as you did with a relation's name in *Equivalence relations*. What is left is arithmetic, and `norm_num` does it. Lean shows the goal with an arrow on the 3 as well, `↑3`{say: 3 as a real number}: it too is a natural number used as a real one.

```exercise
id: a-term
```

## Statements about every term

One term is a calculation. The statements that matter about a sequence are about all its terms at once, or about all of them from some place on. They are written with the quantifiers of Level 1, over n. Before proving any, read some.

```exercise
id: say-it-in-lean
```

Now the proofs. Each begins the same way: `intro n`, to take an arbitrary place, then `unfold a`, to see the term. A fraction with a positive top and a positive bottom is positive, and `positivity` knows that. It also knows that a natural number is not negative.

```exercise
id: positive
```

A sequence is **decreasing** when each term is at most the one before it, and **increasing** when each term is at most the one after it. For a, the two terms to compare are 1/((n + 1) + 1) and 1/(n + 1). They have the same form and differ in one place: where the first has n + 1, the second has n. That is the situation `gcongr` was made for in *Chains*. It knows that a larger bottom makes a smaller fraction, and leaves you the comparison of the two places: n ≤ n + 1, which `norm_num` will close.

```exercise
id: decreasing
```

A sequence is **bounded above** when there is one number M that no term goes above. As with functions, M is named first, and then has to serve for every n. The first term of a is 1 and the terms only go down, so use 1.

After `unfold a` the goal says that a fraction is at most 1. The library has the fact for that, `div_le_one_of_le₀`{say: div le one of le zero}: a fraction is at most 1 when its top is at most its bottom and its bottom is not negative. The small 0 that ends its name is typed `\0`{say: backslash zero} then a space. It is a fact about the ceiling 1 and no other. `apply` it and two goals come back, one for each condition, to be closed in turn. `norm_num` closes the first, and the second is a job for `positivity`.

```exercise
id: bounded
```

So the terms of a are all positive, never rise, and never pass 1. None of that says where they are heading. That needs a sharper tool, and it is the next lesson.

## Sequences that do not settle

Not every sequence heads anywhere. Take b, whose term at place n is −1 to the power n:

```lean
def b (n : ℕ) : ℝ := (-1) ^ n
```

Its terms are 1, −1, 1, −1, … for ever. The picture below draws a band round 1: everything within some distance of 1. The slider sets that distance, which the picture calls ε. Half the dots are inside the band. The other half never will be, however far along you look.

```widget
type: sequence-limit
term: "(-1)^n"
limit: 1
epsilon: 0.5
start: 0
count: 30
caption: "The dots of b jump between 1 and −1. Take ε above 2 and the band holds them all. Below 2, every other dot is outside, for ever."
```

That the pattern never changes is a statement about every n: go two places on and the term is the same. After `unfold b` it is an equation between powers, and `ring` knows that the power n + 2 is the power n times (−1)², and that (−1)² is 1.

```exercise
id: two-steps-on
```

```exercise
id: b-increasing
```

A sequence can also fail to settle by running away. Take c, the squares:

```lean
def c (n : ℕ) : ℝ := (n : ℝ) ^ 2
```

Its terms are 0, 1, 4, 9, 16, … A claim that all of them stay under some ceiling is a "for every n", and one term refutes it.

```exercise
id: c-under-a-hundred
```

What is true of c is a statement of another shape. It does not speak of every term. It speaks of every term from some place on.

```exercise
id: from-some-term-on
```

"From some term on" is the phrase to take away from this lesson. What a sequence does in its first ten terms, or its first million, has no bearing on where it is heading. Only what it does from some place on, for ever, counts.

## Settling

Back to a. Here are its dots, with a band drawn round 0.

```widget
type: sequence-limit
term: "1/(n+1)"
limit: 0
epsilon: 0.2
start: 0
count: 60
caption: "The dots of 1/(n + 1). Make the band narrower and more of the first dots are left outside, while the later ones stay inside. Narrow it far enough and the picture runs out of dots. The sequence does not."
```

No term of a is 0: you proved that every one is positive. Yet the dots sink toward 0 and seem to settle there, in a way that the dots of b round 1, and the dots of c round anything, do not. "Seem to settle" is a statement about a picture. The next lesson turns it into a statement about numbers.

## What you used

- A sequence is a function `a : ℕ → ℝ`{say: a, from the natural numbers to the real numbers}, and `a n` is its term at place n. `unfold` opens its definition.
- `(n : ℝ)`{say: n as a real number}, shown by Lean as `↑n`{say: n as a real number}, is a natural number used as a real number.
- Decreasing: for every n, a (n + 1) ≤ a n. Bounded above: there is an M with a n ≤ M for every n.
- "From some term on": there is an N such that every n ≥ N …
- A picture suggests where a sequence is heading. It proves nothing about the terms it does not draw.
