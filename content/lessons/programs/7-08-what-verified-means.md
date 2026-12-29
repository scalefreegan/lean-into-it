---
id: programs-7-what-verified-means
title: What verified means
track: programs
level: 7
order: 8
concepts: [verified-promises]
summary: The proof covers the specification and the model of the machine, and nothing outside them.
given: |
  def sorted : List ℕ → Bool
    | [] => true
    | [_] => true
    | a :: b :: rest => a ≤ b && sorted (b :: rest)

  def count (n : ℕ) : List ℕ → ℕ
    | [] => 0
    | x :: xs => if x = n then count n xs + 1 else count n xs

  def same (xs ys : List ℕ) : Prop := ∀ n, count n xs = count n ys

  def ins (a : ℕ) : List ℕ → List ℕ
    | [] => [a]
    | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs

  def isort : List ℕ → List ℕ
    | [] => []
    | x :: xs => ins x (isort xs)
exercises:
  - id: read-promise
    kind: read
    title: What the theorem promises
    statement: "(xs : List ℕ) : sorted (isort xs) = true ∧ same (isort xs) xs"
    options:
      - "For every list of natural numbers, isort gives back a list in order, with each number in it as many times as in the list it was given."
      - "For every list of natural numbers, isort gives back a list in order, though it may drop a number that is repeated."
      - "isort gives back a list in order, and takes at most n² steps on a list of length n."
      - "Compiled and run on any computer, isort prints its input in order."
    solution: "For every list of natural numbers, isort gives back a list in order, with each number in it as many times as in the list it was given."
    why: |
      sorted says the order, and same says every number is kept as many times as it came. The theorem says nothing about time, and nothing about a compiled program on a machine: it is about the function isort as Lean defines it, on Lean's natural numbers.
  - id: nat-bigger
    title: In ℕ, one more is more
    mode: typed
    says: For every natural number n, n < n + 1.
    statement: "(n : ℕ) : n < n + 1"
    solution: |
      omega
  - id: uint8-wraps
    title: In eight bits, one more is 0
    mode: typed
    says: In an 8-bit number, 255 + 1 is 0.
    statement: ": (255 : UInt8) + 1 = 0"
    solution: |
      decide
  - id: uint8-not-bigger
    kind: truefalse
    title: One more, in eight bits
    says: For every 8-bit number x, x < x + 1.
    statement: "(x : UInt8) : x < x + 1"
    truth: false
    why: |
      At x = 255, x + 1 is 0, and 255 < 0 is false. The same sentence is a theorem about ℕ and false about UInt8: which numbers a proof is about is part of what it says.
    counterexample: "255"
    close: decide
  - id: nat-sub
    kind: truefalse
    title: Take away, then add back
    says: For all natural numbers a and b, a − b + b = a.
    statement: "(a b : ℕ) : a - b + b = a"
    truth: false
    why: |
      Subtraction on ℕ stops at 0: 0 − 1 is 0, and 0 + 1 is 1, not 0. It holds when b ≤ a. A proof about ℕ is about this subtraction, which is not the integers' subtraction and not a machine's either.
    counterexample: "0, 1"
  - id: uint8-add
    title: The machine's addition, stated
    mode: typed
    says: For all 8-bit numbers a and b, the value of a + b is the sum of their values, remainder after dividing by 256.
    statement: "(a b : UInt8) : (a + b).toNat = (a.toNat + b.toNat) % 256"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      rw [UInt8.toNat_add]
  - id: overclaim
    kind: flaw
    title: A claim past its theorem
    says: "The server's sort is proved correct. One step does not follow from the steps before it."
    steps:
      - "In Lean we proved: for every list xs of natural numbers, isort xs is sorted and has the same elements as xs."
      - "So isort, as Lean defines it, gives the right answer on every list of natural numbers."
      - "The server's sort is a C program that its authors say follows the same steps, on 64-bit numbers."
      - "So the server's sort is proved to give the right answer on every input."
    flaw: 4
    why: |
      The theorem is about Lean's isort on Lean's ℕ. Even granting that the C follows the same steps, it is another program: no theorem is about it, its numbers are 64-bit, not ℕ, and its compiler and the machine under it are not in the proof either. Step 3 is a fact about the server; it does not carry the theorem over.
---

Level 7 has proved things about programs: that insertion sort sorts, that binary search finds what it is looking for, that a loop computes the sum. This lesson says exactly what those proofs bought, and where the promise stops.

## What was proved

A proof in this level says: **these definitions meet these specifications, in Lean's model of numbers and lists.** Every part of that sentence matters. Here is the insertion sort's theorem, said in full:

```exercise
id: read-promise
```

There are three places the promise stops: the specification, the model, and what runs.

## The specification

The theorem is as good as its statement. The first lesson of this level proved that a function returning the empty list is sorted on every input: true, proved, and useless as a sort. A specification that says too little is met by programs that do too little. A proof checks the program against the specification; nothing checks the specification against what you wanted, except you, reading it.

## The model

Lean's ℕ is the natural numbers of mathematics: every one has a successor, and no number is the largest.

```exercise
id: nat-bigger
```

A machine keeps a number in a fixed number of bits. Lean has those numbers too: `UInt8`{say: U int 8} holds 0 to 255, and adding past 255 wraps around to 0, as a machine's 8-bit addition does.

```exercise
id: uint8-wraps
```

So the same sentence is true of one kind of number and false of the other:

```exercise
id: uint8-not-bigger
```

ℕ is not the integers either. Level 3's lesson on number types met its subtraction, which stops at 0:

```exercise
id: nat-sub
```

None of this makes the proofs wrong. It says what they are about. A proof about ℕ says nothing about a program whose numbers wrap. To prove something about machine numbers, state it about machine numbers: Lean's library states the 8-bit addition exactly, as `UInt8.toNat_add`{say: U int 8 dot to nat add}, and with it the wrap-around becomes a theorem you can use.

```exercise
id: uint8-add
```

## What runs

A proof is about the definition in the proof. What runs on a computer is a compiled program, on hardware, inside other code. The step from one to the other is where a claim of "verified" most often outruns its theorem:

```exercise
id: overclaim
```

Real verified systems say where their proofs stop, and say it plainly:

- **CompCert** is a C compiler proved correct in the Coq proof assistant: the code it generates behaves in one of the ways the source program's meaning allows. Its authors list what the proof leaves out: about 90% of the compiler's algorithms are proved (including all optimizations and all code generation), and "the remaining 10% (including elaboration, presimplifications, assembling and linking) are not verified". On the same page they quote a 2011 study of C compilers: in the version of CompCert it tested, the middle-end bugs it found in all the other compilers were absent. (Source: the CompCert website, [its page on motivations](https://compcert.org/motivations.html).)
- **seL4** is an operating-system kernel with a mathematical proof, checked in Isabelle/HOL, that its C implementation adheres to its specification. Its authors list what the proof assumes: among other things, that the kernel's assembly code is correct, that the hardware behaves correctly, and that the boot code is correct. (Sources: the seL4 website, [its frequently asked questions](https://sel4.systems/About/FAQ.html) and [its page on the proof's assumptions](https://sel4.systems/Verification/assumptions.html).)

Neither says "bug-free". Each says: this, proved, under these assumptions. That is what verified means.

## What you used

- A proof says these definitions meet these specifications, in this model: read all three before saying what was proved.
- The specification can be thin; the model's numbers may not be the machine's; what runs may not be what was proved.
- Machine numbers can be modelled and proved about too (`UInt8`), when the statement is about them.

The kernel that checks every proof, and the axioms underneath, have their own questions: what you must trust for a proof to count at all. Level 8's lesson "What a formal proof establishes" takes those up.
