---
id: programs-7-sorted-permutation
title: Sorted, and the same elements
track: programs
level: 7
order: 2
concepts: [sorted-permutation]
summary: The two halves of sorting's specification, each a definition about lists, each checked on examples first.
given: |
  def sorted : List ℕ → Bool
    | [] => true
    | [_] => true
    | a :: b :: rest => a ≤ b && sorted (b :: rest)

  def count (n : ℕ) : List ℕ → ℕ
    | [] => 0
    | x :: xs => if x = n then count n xs + 1 else count n xs

  def same (xs ys : List ℕ) : Prop := ∀ n, count n xs = count n ys
exercises:
  - id: sorted-yes
    title: A sorted list
    mode: typed
    says: The list 1, 2, 2, 5 is sorted.
    statement: ": sorted [1, 2, 2, 5] = true"
    solution: |
      decide
  - id: sorted-no
    title: A list that is not
    mode: typed
    says: The list 1, 3, 2, 4 is not sorted.
    statement: ": sorted [1, 3, 2, 4] = false"
    solution: |
      decide
  - id: same-example
    title: The same elements, rearranged
    mode: typed
    says: The list 1, 2, 2 and the list 2, 1, 2 have the same elements.
    statement: ": same [1, 2, 2] [2, 1, 2]"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      intro n
      simp only [count]
      split_ifs <;> omega
  - id: not-same
    title: Copies count
    mode: typed
    says: The list 1, 1 and the list 1 do not have the same elements.
    statement: ": ¬ same [1, 1] [1]"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      intro h
      have h1 := h 1
      simp [count] at h1
  - id: sorted-single
    title: One element is sorted
    mode: typed
    says: For every natural number a, the list a is sorted.
    statement: "(a : ℕ) : sorted [a] = true"
    solution: |
      rfl
  - id: sorted-tail
    title: The tail of a sorted list
    mode: typed
    says: If a followed by xs is sorted, then xs is sorted.
    statement: "(a : ℕ) (xs : List ℕ) (h : sorted (a :: xs) = true) : sorted xs = true"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      cases xs with
      | nil => rfl
      | cons b bs =>
        simp [sorted] at h
        exact h.2
  - id: same-refl
    title: A list has its own elements
    mode: typed
    says: Every list has the same elements as itself.
    statement: "(xs : List ℕ) : same xs xs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?, simp]
    solution: |
      intro n
      rfl
  - id: same-symm
    title: Either way round
    mode: typed
    says: If xs has the same elements as ys, then ys has the same elements as xs.
    statement: "(xs ys : List ℕ) (h : same xs ys) : same ys xs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?, simp]
    solution: |
      intro n
      exact (h n).symm
  - id: same-trans
    title: In a chain
    mode: typed
    says: If xs has the same elements as ys, and ys the same as zs, then xs has the same elements as zs.
    statement: "(xs ys zs : List ℕ) (h1 : same xs ys) (h2 : same ys zs) : same xs zs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?, simp]
    solution: |
      intro n
      rw [h1 n, h2 n]
  - id: sorted-is-not-same
    kind: truefalse
    title: Two sorted lists
    says: For all natural numbers a and b, if the list a and the list b are both sorted, they have the same elements.
    statement: "(a b : ℕ) : sorted [a] = true → sorted [b] = true → same [a] [b]"
    truth: false
    why: |
      Every one-element list is sorted, so the condition says nothing. The list 0 and the list 1 are both sorted, and 0 occurs once in the first and not at all in the second.
    counterexample: "0, 1"
    close: "exact fun h => by have h0 := h rfl rfl 0; simp [count] at h0"
  - id: match-the-halves
    kind: match
    title: Which half says it
    says: Each sentence, and the Lean that says it.
    given: |
      def ins (a : ℕ) : List ℕ → List ℕ
        | [] => [a]
        | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs

      def isort : List ℕ → List ℕ
        | [] => []
        | x :: xs => ins x (isort xs)
    english:
      - isort's output is always in order.
      - isort's output has its input's elements, each as many times.
      - isort's output is always sorted, and a rearrangement of its input.
      - 3 occurs in isort's output as often as in its input.
    lean:
      - "∀ xs, sorted (isort xs) = true"
      - "∀ xs, same (isort xs) xs"
      - "∀ xs, sorted (isort xs) = true ∧ same (isort xs) xs"
      - "∀ xs, count 3 (isort xs) = count 3 xs"
---

The last lesson ended with what a sort has to do: give back its input **sorted**, and with **the same elements**, each as many times. Each half is now a definition, something you can run on a list and reason about.

## Sorted

A list is sorted when each element is at most the next. Written by cases: the empty list and a one-element list are sorted, and `a :: b :: rest` is sorted when `a ≤ b` and `b :: rest` is sorted.

```lean say: A definition of sorted, from lists to true or false, in three cases. The empty list gives true. A list of one element gives true. And a followed by b followed by the rest gives: a is at most b, and sorted of b followed by the rest.
def sorted : List ℕ → Bool
  | [] => true
  | [_] => true
  | a :: b :: rest => a ≤ b && sorted (b :: rest)
```

This time `sorted` gives `true` or `false` (a `Bool`) rather than a statement, so Lean can run it, and so can you. Step through it on a list that goes wrong in the middle:

```widget
type: program-stepper
program: |
  def sorted : List ℕ → Bool
    | [] => true
    | [_] => true
    | a :: b :: rest => a ≤ b && sorted (b :: rest)
call: "sorted [1, 3, 2, 4]"
caption: "1 ≤ 3, so it goes on; 3 ≤ 2 is false, and && stops there: the rest of the list is never looked at."
```

**decide** runs it and reports the answer:

```exercise
id: sorted-yes
```

```exercise
id: sorted-no
```

## The same elements

"The same elements, each as many times" is a statement about counting. `count n xs` is how many times n occurs in xs:

```lean say: A definition of count n, from lists to natural numbers. The empty list gives 0. And x followed by x's gives: if x equals n, count n of x's plus 1, and otherwise count n of x's.
def count (n : ℕ) : List ℕ → ℕ
  | [] => 0
  | x :: xs => if x = n then count n xs + 1 else count n xs
```

```widget
type: program-stepper
program: |
  def count (n : ℕ) : List ℕ → ℕ
    | [] => 0
    | x :: xs => if x = n then count n xs + 1 else count n xs
call: "count 2 [2, 1, 2]"
caption: "Each call looks at one element: a 2 adds one to what the rest gives."
```

Two lists have the same elements when every number occurs as often in one as in the other:

```lean say: same x's y's means: for every n, count n of x's equals count n of y's.
def same (xs ys : List ℕ) : Prop := ∀ n, count n xs = count n ys
```

This one is a statement about every n, so it cannot simply be run. To prove it for two particular lists, take any n, unfold `count`, and split on each `if`: whichever numbers are equal to n, the totals agree.

```exercise
id: same-example
```

And this is where `usort` failed in the last lesson. Counting sees the copy it dropped:

```exercise
id: not-same
```

Mathlib has both notions, under other names. Its sorted list is `List.SortedLE` (or `List.Pairwise (· ≤ ·)`: every element at most every later one). Its "the same elements" is `List.Perm`, written `xs ~ ys`{say: x's is a permutation of y's}, and Mathlib proves that it holds exactly when every count agrees (`List.perm_iff_count`). This level uses its own definitions, so that the proofs about sorting are yours to write rather than a library's to look up.

## First facts

A list with one element is sorted, whatever the element:

```exercise
id: sorted-single
```

If a whole list is sorted, so is everything after its first element. Split on what comes after `a`: nothing, or some `b` and more. In the second case the definition says exactly `a ≤ b` and the rest is sorted.

```exercise
id: sorted-tail
```

"The same elements" behaves like equality. It is an equivalence relation, as in Level 4: reflexive, symmetric and transitive. Each is the same fact about numbers, applied at every n.

```exercise
id: same-refl
```

```exercise
id: same-symm
```

```exercise
id: same-trans
```

## Two halves, both needed

Neither half implies the other. Sorted lists need not have the same elements:

```exercise
id: sorted-is-not-same
```

And `[2, 1]` has the same elements as `[1, 2]` without being sorted. So a sort's specification is both, side by side. Here they are for `isort`, the insertion sort of the last lesson (open the definitions to see it). Match each sentence to its Lean:

```exercise
id: match-the-halves
```

The next lesson writes a sort, insertion sort, and proves both halves of it.

## What you used

- `sorted` gives true or false, so **decide** can run it on a list.
- `count n xs` counts the copies of n; `same xs ys` says every count agrees. A copy dropped is a count changed.
- To prove `same` for two lists: **intro** n, unfold `count`, then **split_ifs** and **omega**.
- `same` is reflexive, symmetric and transitive, each from the same fact about `=` at every n.
- Sorted, and the same elements: the whole of sorting's specification. In Mathlib, `List.SortedLE` and `List.Perm`.
