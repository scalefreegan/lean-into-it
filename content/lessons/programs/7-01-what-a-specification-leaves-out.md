---
id: programs-7-specifications
title: What a specification leaves out
track: programs
level: 7
order: 1
concepts: [specification-limits]
summary: A sort that returns the empty list is sorted; what a specification has to add to rule it out.
given: |
  def Sorted : List ℕ → Prop
    | [] => True
    | [_] => True
    | a :: b :: rest => a ≤ b ∧ Sorted (b :: rest)

  def ins (a : ℕ) : List ℕ → List ℕ
    | [] => [a]
    | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs

  def isort : List ℕ → List ℕ
    | [] => []
    | x :: xs => ins x (isort xs)

  def emptySort (_ : List ℕ) : List ℕ := []

  def insU (a : ℕ) : List ℕ → List ℕ
    | [] => [a]
    | b :: bs => if a < b then a :: b :: bs else if a = b then b :: bs else b :: insU a bs

  def usort : List ℕ → List ℕ
    | [] => []
    | x :: xs => insU x (usort xs)
exercises:
  - id: empty-sorted
    title: The empty sort is sorted
    mode: typed
    says: For every list xs, emptySort xs is sorted.
    statement: "(xs : List ℕ) : Sorted (emptySort xs)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      unfold emptySort Sorted
      trivial
  - id: usort-runs
    title: What usort does to one list
    mode: typed
    says: usort of the list 3, 1, 3 is the list 1, 3.
    statement: ": usort [3, 1, 3] = [1, 3]"
    solution: |
      rfl
  - id: usort-sorted-here
    title: And its answer is sorted
    mode: typed
    says: usort of the list 3, 1, 3 is sorted.
    statement: ": Sorted (usort [3, 1, 3])"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      simp [usort, insU, Sorted]
  - id: usort-is-not-a-sort
    title: Not a sort
    mode: typed
    says: There is a list on which usort and insertion sort give different answers.
    statement: ": ∃ xs : List ℕ, usort xs ≠ isort xs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      use [1, 1]
      decide
  - id: sorted-is-not-enough
    kind: truefalse
    title: Is sorted enough?
    says: Every function from lists to lists whose output is always sorted gives a one-element list [n] back unchanged.
    statement: "(n : ℕ) : ∀ f : List ℕ → List ℕ, (∀ xs, Sorted (f xs)) → f [n] = [n]"
    truth: false
    witness: proof
    why: |
      emptySort's output is always sorted, and it turns [n] into [], whatever n is. Any n will do as the counterexample; what refutes the claim is the function.
    counterexample: "0"
    solution: |
      have h := hc emptySort (fun xs => by unfold emptySort Sorted; trivial)
      simp [emptySort] at h
  - id: empty-loses-length
    title: Length rules out the empty sort
    mode: typed
    says: There is a list xs whose emptySort has a different length from xs.
    statement: ": ∃ xs : List ℕ, (emptySort xs).length ≠ xs.length"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      use [0]
      decide
  - id: read-usort-spec
    kind: read
    title: What usort's specification promises
    statement: "(xs : List ℕ) : Sorted (usort xs) ∧ ∀ x, x ∈ usort xs ↔ x ∈ xs"
    options:
      - The output is sorted, and a number is in it exactly when it is in the input, however many times.
      - The output is sorted, and it has each element of the input as many times as the input does.
      - The output is the input sorted.
      - The output is sorted, and every element of it is in the input.
    solution: The output is sorted, and a number is in it exactly when it is in the input, however many times.
    why: |
      x ∈ ys only asks whether x is in ys at all, not how often. So the statement is true of usort, which keeps one copy of each number, and says nothing about how many copies there are. The last option is only half of the ↔.
  - id: flaw-same-elements
    kind: flaw
    title: A proof that usort sorts
    says: An argument that usort is a correct sort.
    steps:
      - "usort's output is always sorted."
      - "Every number in usort's output is in its input: insU only ever puts in the number it was given and the numbers already there."
      - "Every number in the input is in the output: insU leaves out the number it was given only when that number is already there."
      - "So the output has the same elements as the input, and it is sorted: it is the input, sorted."
    flaw: 4
    why: |
      Steps 2 and 3 say that a number is in the output exactly when it is in the input. They do not say it is there as many times. The input [1, 1] has 1 twice, usort's output [1] once: same elements as a set, a different list. A sort's specification has to count.
---

In Level 2 you pinned down `rev` completely: two statements that only one function satisfies, so there was nowhere for a bug to hide. Most specifications are not like that. They say something true about the right program, and the question is what else they are true of.

Sorting is the example for the next few lessons. Here is what "sorted" means, written out case by case: the empty list and a one-element list are sorted, and a longer list is sorted when its first two numbers are in order and the list from the second on is sorted.

```lean say: A definition of Sorted, a property of lists of natural numbers, in three cases. The empty list is sorted. A list of one element is sorted. And a followed by b followed by the rest is sorted when a is at most b, and b followed by the rest is sorted.
def Sorted : List ℕ → Prop
  | [] => True
  | [_] => True
  | a :: b :: rest => a ≤ b ∧ Sorted (b :: rest)
```

This is a simple definition of our own, for this lesson. The next lesson defines it again, as something Lean can run, and names Mathlib's.

## A sort that is sorted

A sort should take a list and give it back in order. Here is a function that claims the first half of that job:

```lean say: A definition of empty sort: whatever list it is given, it gives the empty list.
def emptySort (_ : List ℕ) : List ℕ := []
```

Whatever it is given, it gives back the empty list. And the empty list is sorted. Prove it:

```exercise
id: empty-sorted
```

Here is that proof beside the sentence a mathematician would write. Notice how little there is to it.

```widget
type: informal-formal
exercise: empty-sorted
steps:
  - "1: Whatever list it is given, emptySort gives the empty list, and the empty list is sorted by the first case of the definition."
  - "2: That case asks for nothing at all."
caption: "A true theorem, proved: emptySort meets the specification \"the output is sorted\". It is not a sort."
```

So a specification that says only "the output is sorted" is met by a function that throws its input away. The proof is correct. The statement is too weak.

## A sort that is nearly right

`emptySort` is an obvious cheat. The next one is the kind of mistake a real program makes. `usort` works like insertion sort: it puts each number into place in a sorted list. But when the number is already there, it does not add a second copy.

```lean say: A definition of ins U, which puts a into a sorted list. Into the empty list, it gives the list a. Into b then the rest: if a is less than b, a goes in front; if a equals b, the list is left as it is; otherwise b stays first and a goes into the rest. And u sort of the empty list is empty, while u sort of x then the rest puts x, with ins U, into u sort of the rest.
def insU (a : ℕ) : List ℕ → List ℕ
  | [] => [a]
  | b :: bs => if a < b then a :: b :: bs else if a = b then b :: bs else b :: insU a bs

def usort : List ℕ → List ℕ
  | [] => []
  | x :: xs => insU x (usort xs)
```

Run it on a list:

```exercise
id: usort-runs
```

Its answer is sorted:

```exercise
id: usort-sorted-here
```

In fact `usort`'s output is sorted on every input, but that proof takes a lemma about `insU` first, which is the kind of proof the coming lessons build. For now, compare it with real insertion sort, `isort`, whose `ins` keeps every copy (that it is correct is a later lesson's theorem). One list is enough to tell them apart:

```exercise
id: usort-is-not-a-sort
```

## Is sorted enough?

Put the two functions together and the general question answers itself. A sort must give back a one-element list unchanged. Does "the output is always sorted" guarantee even that? Decide, and if the claim is false, refute it: you will need to name a function whose output is always sorted, as well as a value for n.

```exercise
id: sorted-is-not-enough
```

## What is missing

What `emptySort` and `usort` both get wrong is the same thing: their output is not the input's elements, each as many times as in the input. `emptySort` loses the elements; `usort` keeps every element and loses the copies. The cheap repair is to add "and the output is as long as the input". That does rule out `emptySort`:

```exercise
id: empty-loses-length
```

But length alone is not the missing half either: a function that returns `[0, 1, 2, …]`, as long as its input, is sorted and the right length, and has nothing to do with the input. A repair has to talk about the elements themselves. Here is a specification that does, and `usort` meets it. Read what it says:

```exercise
id: read-usort-spec
```

And an argument that goes one step too far with it:

```exercise
id: flaw-same-elements
```

The missing half has a name: the output is a **permutation** of the input, the same elements, each as many times. "Sorted, and a permutation of the input" is the whole of sorting's specification. Exactly one list satisfies it for each input, so like `rev`'s two statements it leaves nowhere for a bug to hide. The next lesson defines both halves.

## What you used

- A specification is a statement about a program. A proof shows that the statement holds, and nothing more.
- "The output is sorted" is met by a function that returns the empty list. A specification can be true of programs that do not do the job.
- To test a specification, look for the cheapest wrong program that meets it.
- "Has the same elements" is weaker than "is a permutation": it does not count copies.
