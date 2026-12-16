---
id: programs-7-loops
title: Loops and invariants
track: programs
level: 7
order: 7
concepts: [loop-invariants]
summary: A loop with mutable state, written in Lean's do notation, and the invariant that proves what it computes.
given: |
  def sumTo (n : ℕ) : ℕ := Id.run do
    let mut s := 0
    for i in List.range n do
      s := s + i
    return s

  def sumRec : ℕ → ℕ
    | 0 => 0
    | n + 1 => sumRec n + n

  def fib : ℕ → ℕ
    | 0 => 0
    | 1 => 1
    | n + 2 => fib n + fib (n + 1)

  def fibLoop (n : ℕ) : ℕ := Id.run do
    let mut a := 0
    let mut b := 1
    for _ in List.range n do
      (a, b) := (b, a + b)
    return a
exercises:
  - id: sum-fold
    title: The loop is a fold
    mode: typed
    says: For every n, sumTo n is the fold that starts at 0 and adds each of 0, 1, …, n − 1.
    statement: "(n : ℕ) : sumTo n = (List.range n).foldl (fun s i => s + i) 0"
    solution: |
      simp [sumTo]
  - id: sum-agrees
    title: The loop and the recursion agree
    mode: typed
    says: For every n, the loop sumTo n and the recursive sumRec n give the same number.
    statement: "(n : ℕ) : sumTo n = sumRec n"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem sumTo_fold (n : ℕ) : sumTo n = (List.range n).foldl (fun s i => s + i) 0 := by
        simp [sumTo]
    solution: |
      rw [sumTo_fold]
      induction n with
      | zero => rfl
      | succ n ih =>
        rw [List.range_succ, List.foldl_append, ih]
        rfl
  - id: sum-pass
    title: One pass keeps it
    mode: typed
    says: If 2s = k(k − 1), then after the pass that adds k, twice the total is (k + 1)k.
    statement: "(s k : ℕ) (h : 2 * s = k * (k - 1)) : 2 * (s + k) = (k + 1) * k"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      rw [Nat.mul_add, h]
      cases k with
      | zero => rfl
      | succ k =>
        simp only [Nat.add_sub_cancel]
        ring
  - id: sum-inv
    title: The invariant, after every pass
    mode: typed
    says: For every k, after k passes twice the total is k(k − 1).
    statement: "(k : ℕ) : 2 * (List.range k).foldl (fun s i => s + i) 0 = k * (k - 1)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem sum_pass (s k : ℕ) (h : 2 * s = k * (k - 1)) : 2 * (s + k) = (k + 1) * k := by
        rw [Nat.mul_add, h]
        cases k with
        | zero => rfl
        | succ k =>
          simp only [Nat.add_sub_cancel]
          ring
    solution: |
      induction k with
      | zero => rfl
      | succ k ih =>
        rw [List.range_succ, List.foldl_append]
        exact sum_pass _ _ ih
  - id: sum-spec
    title: What the loop computes
    mode: typed
    says: For every n, twice sumTo n is n(n − 1).
    statement: "(n : ℕ) : 2 * sumTo n = n * (n - 1)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem sumTo_fold (n : ℕ) : sumTo n = (List.range n).foldl (fun s i => s + i) 0 := by
        simp [sumTo]

      theorem sum_inv (k : ℕ) : 2 * (List.range k).foldl (fun s i => s + i) 0 = k * (k - 1) := by
        induction k with
        | zero => rfl
        | succ k ih =>
          rw [List.range_succ, List.foldl_append]
          simp only [List.foldl_cons, List.foldl_nil]
          rw [Nat.mul_add, ih]
          cases k with
          | zero => rfl
          | succ k =>
            simp only [Nat.add_sub_cancel]
            ring
    solution: |
      rw [sumTo_fold, sum_inv]
  - id: pass-not-kept
    kind: truefalse
    title: True at the start
    says: For all natural numbers s and k, if 2s = k², then after the pass that adds k, 2s = (k + 1)².
    statement: "(s k : ℕ) : 2 * s = k * k → 2 * (s + k) = (k + 1) * (k + 1)"
    truth: false
    why: |
      If 2s = k², then after the pass 2s is k² + 2k, one less than (k + 1)². So 2s = k² holds before the first pass, at s = 0 and k = 0, and is lost at that very pass: it is not an invariant.
    counterexample: "0, 0"
  - id: useless-invariant
    kind: flaw
    title: An invariant that proves nothing
    says: "sumTo n is n(n − 1)/2, by an invariant. One step does not follow from the steps before it."
    steps:
      - "Take as the invariant: after k passes, s ≥ 0."
      - "Before the first pass s is 0, and 0 ≥ 0, so it holds at the start."
      - "A pass adds i to s, and a number at least 0 plus i is still at least 0, so each pass keeps it."
      - "So it holds after all n passes."
      - "At the end, the invariant gives s = n(n − 1)/2."
    flaw: 5
    why: |
      s ≥ 0 holds at the start and every pass keeps it: it is an invariant, and a true one. But every natural number is at least 0, so it says nothing about which number s is, and at the end it gives nothing more. An invariant proves only what it says. 2s = k(k − 1) says exactly which number s is after k passes.
  - id: fib-runs
    title: Running the loop
    mode: typed
    says: After ten passes, a is 55.
    statement: ": fibLoop 10 = 55"
    solution: |
      rfl
  - id: fib-inv
    title: The stronger invariant
    mode: typed
    says: For every k, after k passes the pair (a, b) is (fib k, fib (k + 1)).
    statement: "(k : ℕ) : (List.range k).foldl (fun p _ => (p.2, p.1 + p.2)) (0, 1) = (fib k, fib (k + 1))"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction k with
      | zero => rfl
      | succ k ih =>
        rw [List.range_succ, List.foldl_append, ih]
        rfl
  - id: fib-spec
    title: The loop computes fib
    mode: typed
    says: For every n, fibLoop n is fib n.
    statement: "(n : ℕ) : fibLoop n = fib n"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem fibLoop_fold (n : ℕ) : fibLoop n = ((List.range n).foldl (fun p _ => (p.2, p.1 + p.2)) (0, 1)).1 := by
        simp [fibLoop]

      theorem fib_inv (k : ℕ) : (List.range k).foldl (fun p _ => (p.2, p.1 + p.2)) (0, 1) = (fib k, fib (k + 1)) := by
        induction k with
        | zero => rfl
        | succ k ih =>
          rw [List.range_succ, List.foldl_append, ih]
          rfl
    solution: |
      rw [fibLoop_fold, fib_inv]
---

Every program so far called itself on something smaller. Most programs loop instead: a few variables, changed again and again. What a loop computes is proved by an **invariant**, a statement about its variables that is true before every pass.

## A loop

Here is a loop that adds up the numbers below n:

```lean say: A definition of sumTo, from n to a natural number, run as a do block. Let s be mutable, starting at 0. For each i in the range of n, set s to s plus i. Then return s.
def sumTo (n : ℕ) : ℕ := Id.run do
  let mut s := 0
  for i in List.range n do
    s := s + i
  return s
```

`let mut s := 0`{say: let mut s be 0} makes a variable that may change. `List.range n`{say: List dot range n} is the list 0, 1, …, n − 1, and the loop's body runs once for each, a **pass**. `Id.run do`{say: I d dot run do} lets the body be written as steps, one under another; what it gives is an ordinary value, here a number.

Before the first pass s is 0. After k passes it is 0 + 1 + … + (k − 1), and twice that is k(k − 1). That sentence is the invariant, and the stepper checks it before the first pass and after each one:

```widget
type: program-stepper
program: |
  def sumTo (n : ℕ) : ℕ := Id.run do
    let mut s := 0
    for i in List.range n do
      s := s + i
    return s
call: sumTo 5
invariant: "(n k s : ℕ) : 2 * s = k * (k - 1)"
caption: "After k passes (k counts the passes done), 2s = k(k − 1). It holds before the first pass, each pass keeps it, and after all five it says 2 · 10 = 5 · 4."
```

## A loop is a fold

To prove anything about the loop, Lean first turns it into a function it already knows how to reason about. `List.foldl`{say: List dot fold l} goes along a list from the left, carrying a value: start at 0, and at each element i, replace the value s by s + i. That is the loop, pass for pass, and `simp` unfolds the one into the other:

```exercise
id: sum-fold
```

Written by recursion, the same sum is:

```lean say: A definition of sumRec, from natural numbers to natural numbers. 0 gives 0. n plus 1 gives sumRec n plus n.
def sumRec : ℕ → ℕ
  | 0 => 0
  | n + 1 => sumRec n + n
```

The loop and the recursion agree. `List.range (n + 1)`{say: the range of n plus 1} is `List.range n` followed by n (`List.range_succ`{say: List dot range succ}), and a fold over two lists joined is the fold over the second, started where the first left off (`List.foldl_append`{say: List dot fold l append}). So the induction's step is the last pass:

```exercise
id: sum-agrees
```

## The invariant

To prove 2 · sumTo n = n(n − 1), prove three things about the invariant 2s = k(k − 1):

1. It holds at the start: with k = 0 and s = 0, it says 0 = 0.
2. One pass keeps it: if it holds after k passes, it holds after k + 1.
3. At the end, after n passes, it is the specification.

Those are an induction on the number of passes. The first is the base case, the second the step, and the invariant after k passes is the induction hypothesis.

The step on its own is arithmetic. Pass k + 1 adds k. One catch: k − 1 is 0 when k is 0, as subtraction on ℕ goes, so split k into 0 and a successor before `ring`:

```exercise
id: sum-pass
```

Now the induction, with that step given to you as `sum_pass`:

```exercise
id: sum-inv
```

```widget
type: informal-formal
exercise: sum-inv
steps:
  - "1: By induction on k, the number of passes done."
  - "2: Before the first pass s is 0, and 2 · 0 = 0 · (0 − 1): the invariant holds at the start."
  - "3: Suppose it holds after k passes. That is the hypothesis ih."
  - "4: The first k + 1 passes are the first k, then one more, which adds k."
  - "5: One pass keeps the invariant, so it holds after k + 1 passes."
caption: "The invariant is the induction hypothesis: one sentence for the start, one for the pass."
```

At the end, put the loop and the invariant together:

```exercise
id: sum-spec
```

## Not every true statement is an invariant

An invariant has to be kept by **every** pass. A statement can be true before the first pass and still not be kept:

```exercise
id: pass-not-kept
```

And a statement can be kept by every pass and still prove nothing:

```exercise
id: useless-invariant
```

## A stronger invariant

A loop with two variables computes the Fibonacci numbers:

```lean say: A definition of fib, from natural numbers to natural numbers. 0 gives 0. 1 gives 1. n plus 2 gives fib n plus fib of n plus 1.
def fib : ℕ → ℕ
  | 0 => 0
  | 1 => 1
  | n + 2 => fib n + fib (n + 1)
```

```lean say: A definition of fibLoop, from n to a natural number, run as a do block. Let a be mutable, starting at 0, and b be mutable, starting at 1. For each pass in the range of n, set the pair a, b to the pair b, a plus b. Then return a.
def fibLoop (n : ℕ) : ℕ := Id.run do
  let mut a := 0
  let mut b := 1
  for _ in List.range n do
    (a, b) := (b, a + b)
  return a
```

`(a, b) := (b, a + b)`{say: the pair a, b becomes the pair b, a plus b} changes both at once, from their old values. The loop never looks at the element, so it is written `_`.

```exercise
id: fib-runs
```

The first invariant to try is the one the specification asks for: after k passes, a = fib k. It is true after every pass. But the induction does not go through. Here is the attempt, with the pair (a, b) written as p:

```text
theorem weak (k : ℕ) :
    ((List.range k).foldl (fun p _ => (p.2, p.1 + p.2)) (0, 1)).1 = fib k := by
  induction k with
  | zero => rfl
  | succ k ih =>
    rw [List.range_succ, List.foldl_append]
    simp only [List.foldl_cons, List.foldl_nil]
    rw [ih]
```

Lean refuses the last line, and shows why:

```text
case succ
k : ℕ
ih : (List.foldl (fun p x => (p.2, p.1 + p.2)) (0, 1) (List.range k)).1 = fib k
⊢ (List.foldl (fun p x => (p.2, p.1 + p.2)) (0, 1) (List.range k)).2 = fib (k + 1)
```

A pass sets a to the old b, so after it the goal is about b, written `.2`{say: dot 2}. The hypothesis is about a, written `.1`{say: dot 1}, and says nothing about b. So the weak invariant is true after every pass of the real loop, yet a pass does not keep it: from a = fib k alone, b could be anything, and so could the new a. It is not a hypothesis the step can use. This is Level 2's lesson again (prove more to prove less). Make the invariant say what the pass needs, both numbers: after k passes, (a, b) = (fib k, fib (k + 1)).

```exercise
id: fib-inv
```

With the stronger invariant proved, the specification is its first half:

```exercise
id: fib-spec
```

## What you used

- A loop in Lean: `Id.run do`, `let mut` variables, `for … in List.range n do`, and `return`.
- A `for` loop over a list is a fold, and `simp` unfolds the loop into it.
- An **invariant**: true at the start, kept by every pass, and at the end the specification. Proving it is an induction on the passes, with the invariant as the hypothesis.
- A statement true on every run may still not be kept by a pass, and a kept one may say too little. When the step needs more than the invariant says, make the invariant stronger.
