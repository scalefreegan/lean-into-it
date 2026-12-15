---
id: programs-7-termination
title: Why it stops
track: programs
level: 7
order: 4
concepts: [termination]
summary: A recursive definition Lean can reason about must make something shrink at each call; what to say when Lean cannot see what shrinks, and what a partial def gives up.
given: |
  def halvings (n : ℕ) : ℕ :=
    if h : n < 2 then 0 else 1 + halvings (n / 2)
  termination_by n
  decreasing_by omega

  def stepsF : ℕ → ℕ → ℕ
    | 0, _ => 0
    | fuel + 1, n => if n ≤ 1 then 0 else 1 + stepsF fuel (if n % 2 = 0 then n / 2 else 3 * n + 1)
exercises:
  - id: halvings-runs
    title: Halving 13
    mode: typed
    says: 13 can be halved 3 times before it is below 2.
    statement: ": halvings 13 = 3"
    solution: |
      simp [halvings]
  - id: halvings-step
    title: One halving
    mode: typed
    says: For every n at least 2, halvings of n is 1 plus halvings of n over 2.
    statement: "(n : ℕ) (h : 2 ≤ n) : halvings n = 1 + halvings (n / 2)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?, simp, norm_num, split_ifs]
    solution: |
      rw [halvings]
      split
      · omega
      · rfl
  - id: half-smaller
    title: The obligation
    mode: typed
    says: If n is not below 2, then n over 2 is less than n.
    statement: "(n : ℕ) (h : ¬ n < 2) : n / 2 < n"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      omega
  - id: half-not-always
    kind: truefalse
    title: Without the guard
    says: For every natural number n, n over 2 is less than n.
    statement: "(n : ℕ) : n / 2 < n"
    truth: false
    why: |
      0 over 2 is 0, which is not less than 0. That is why halvings stops below 2: the call is only made where the measure really goes down.
    counterexample: "0"
    close: decide
  - id: ends-meet
    title: Two ends
    mode: typed
    says: If lo is less than hi, then hi minus the middle plus 1 is less than hi minus lo, where the middle is lo plus hi over 2.
    statement: "(lo hi : ℕ) (h : lo < hi) : hi - ((lo + hi) / 2 + 1) < hi - lo"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      omega
  - id: pow-halvings
    title: Two to the halvings
    mode: typed
    says: For every n at least 1, 2 to the power halvings of n is at most n.
    statement: "(n : ℕ) (h : 1 ≤ n) : 2 ^ halvings n ≤ n"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction n using Nat.strong_induction_on with
      | ind n ih =>
        rw [halvings]
        split
        · simp
          omega
        · have h2 := ih (n / 2) (by omega) (by omega)
          rw [pow_add, pow_one]
          omega
  - id: fuel-runs
    title: Enough fuel
    mode: typed
    says: With 10 steps of fuel, the 3n plus 1 steps from 6 come to 8.
    statement: ": stepsF 10 6 = 8"
    solution: |
      decide
  - id: fuel-short
    kind: truefalse
    title: Any fuel
    says: For every amount of fuel, the steps from 6 come to 8.
    statement: "(fuel : ℕ) : stepsF fuel 6 = 8"
    truth: false
    why: |
      With too little fuel the count stops early and is wrong: stepsF 3 6 is 3, not 8. Fuel gives an answer you can trust only when the fuel was enough.
    counterexample: "3"
    close: decide
---

Every function so far called itself on the tail of a list, or on n from n + 1, and Lean accepted it without a word. This lesson is about recursion on something else, and why Lean then asks a question first.

## Why Lean asks

A definition is a promise that the function has a value at every input. Lean takes the equations of a definition as facts, so a definition that never returned would be a false fact, and from a false fact you can prove anything. Try this one:

```text
def bad (n : ℕ) : ℕ := bad n + 1
```

If Lean accepted it, `bad 0 = bad 0 + 1`{say: bad 0 equals bad 0 plus 1} would be a theorem, and no number is one more than itself: subtract `bad 0` from both sides and 0 = 1. So Lean refuses it:

```text
error: fail to show termination for
  bad
with errors
failed to infer structural recursion:
Not considering parameter n of bad:
  it is unchanged in the recursive calls
no parameters suitable for structural recursion

well-founded recursion cannot be used, `bad` does not take any (non-fixed) arguments
```

Lean accepts a recursive definition when it can see that every call is on something smaller, so the calls must run out. On the tail of a list, that is plain to see: it is **structural recursion**, and Lean needs nothing more.

## When the call is not on a tail

How many times can n be halved before it is below 2? That is a call on n / 2, which is not the tail of anything. Lean wants to be told what shrinks, and shown that it does:

```lean say: A definition of halvings n: if n is below 2, 0; otherwise 1 plus halvings of n over 2. Termination by n: n is what shrinks. Decreasing by omega: omega proves that it does.
def halvings (n : ℕ) : ℕ :=
  if h : n < 2 then 0 else 1 + halvings (n / 2)
termination_by n
decreasing_by omega
```

`termination_by n` names the **measure**, the number that goes down at every call. `decreasing_by` gives the proof that it does: at the call, Lean asks for `n / 2 < n`, knowing `h : ¬n < 2`{say: h, n is not below 2}. The proof needs that condition. Lean puts it in scope even unnamed (as `h✝`{say: an unnamed h}), and **omega** finds it there; naming it `h` lets you refer to it yourself. (Lean would have found this measure on its own; here it is written out, so you can see what it is.)

Each call shows its measure going down:

```widget
type: program-stepper
program: |
  def halvings (n : ℕ) : ℕ :=
    if h : n < 2 then 0 else 1 + halvings (n / 2)
  termination_by n
  decreasing_by omega
call: "halvings 13"
caption: "13, 6, 3, 1: the measure goes down at every call, and below 2 there is no call."
```

The proof Lean asked for is an ordinary inequality:

```exercise
id: half-smaller
```

And the guard is what makes it true:

```exercise
id: half-not-always
```

Binary search, next lesson, keeps two ends lo and hi of a stretch and looks in one half. What shrinks there is `hi - lo`{say: hi minus lo}, the length of the stretch. When the search goes right of the middle, this is the obligation:

```exercise
id: ends-meet
```

## Reasoning about it

A definition with `termination_by` is not computed inside a proof: plain `rfl` and `decide` both fail on `halvings 13 = 3`. Its equation is there instead, and **simp** with the definition's name rewrites by it until only numbers are left.

```exercise
id: halvings-runs
```

For a general n, **rw** with the definition's name rewrites `halvings n` into its body once. (**unfold** would rewrite `halvings (n / 2)` on the right as well.) Then split the `if`:

```exercise
id: halvings-step
```

Now a property. 2 to the power `halvings n` is at most n: each halving loses at most a half. Ordinary induction gives the statement at n − 1, but `halvings n` is about n / 2. **Strong induction** (Level 2) gives it at every smaller number, n / 2 included, with n / 2 ≥ 1 because n ≥ 2. Then 2 to the power 1 + k is 2 times 2 to the k, which is at most 2 times n / 2, which is at most n.

```exercise
id: pow-halvings
```

## When nobody can see it stop

Here is a function nobody knows how to prove stops. From n, halve it if it is even, take 3n + 1 if it is odd, and count the steps to 1. From 6: 3, 10, 5, 16, 8, 4, 2, 1, eight steps. That every n reaches 1 is the **3n + 1 problem** (the Collatz conjecture), open since 1937. Lean cannot see a measure, and neither can anyone else:

```text
def steps (n : ℕ) : ℕ :=
  if n ≤ 1 then 0 else 1 + steps (if n % 2 = 0 then n / 2 else 3 * n + 1)
```

```text
error: fail to show termination for
  steps
with errors
failed to infer structural recursion:
Cannot use parameter n:
  failed to eliminate recursive application
    steps (if n % 2 = 0 then n / 2 else 3 * n + 1)


failed to prove termination, possible solutions:
  - Use `have`-expressions to prove the remaining goals
  - Use `termination_by` to specify a different well-founded relation
  - Use `decreasing_by` to specify your own tactic for discharging this kind of goal
n : ℕ
h✝ : ¬n ≤ 1
⊢ (if n % 2 = 0 then n / 2 else 3 * n + 1) < n
```

The last line is the obligation Lean could not prove, and it is false: for odd n, 3n + 1 is bigger.

There are two ways on. A **partial def** is accepted without a measure:

```lean say: A partial definition of collatz n: if n is at most 1, 0; otherwise 1 plus collatz of n over 2 if n is even, or of 3 n plus 1 if it is odd.
partial def collatz (n : ℕ) : ℕ :=
  if n ≤ 1 then 0 else 1 + collatz (if n % 2 = 0 then n / 2 else 3 * n + 1)
```

It runs (`collatz 27` is 111), but it gives up every proof. Lean keeps no equation for it, so not even `collatz 1 = 0` can be proved: `rfl`, `decide`, `unfold` and `simp` all fail.

The other way is **fuel**: an extra argument that goes down by one at each call, so the recursion is structural on it, and the answer gives up at 0.

```lean say: A definition of stepsF, from fuel and n. With no fuel, 0. With fuel plus 1, if n is at most 1, 0; otherwise 1 plus stepsF of the fuel and the next number.
def stepsF : ℕ → ℕ → ℕ
  | 0, _ => 0
  | fuel + 1, n => if n ≤ 1 then 0 else 1 + stepsF fuel (if n % 2 = 0 then n / 2 else 3 * n + 1)
```

```widget
type: program-stepper
program: |
  def stepsF : ℕ → ℕ → ℕ
    | 0, _ => 0
    | fuel + 1, n => if n ≤ 1 then 0 else 1 + stepsF fuel (if n % 2 = 0 then n / 2 else 3 * n + 1)
call: "stepsF 10 6"
caption: "The fuel goes 10, 9, …, 2 while n wanders 6, 3, 10, 5, 16, 8, 4, 2, 1. Two steps of fuel were left."
```

Lean runs it, inside a proof too:

```exercise
id: fuel-runs
```

What fuel gives up is the answer when the fuel runs out:

```exercise
id: fuel-short
```

## What you used

- Lean accepts recursion it can see stop. On a tail it sees it; otherwise `termination_by` names what shrinks, and `decreasing_by` proves it does.
- The obligation is an ordinary inequality, true only under the guard of the call (**omega**).
- A definition by `termination_by` is not computed by `rfl` or `decide`: **simp** or **rw** with its name uses its equation.
- A property of a function that recurses on n / 2 takes **strong induction**.
- A `partial def` runs and proves nothing. Fuel proves things, and is right only when the fuel is enough.
