---
id: programs-7-binary-search
title: Binary search
track: programs
level: 7
order: 5
concepts: [binary-search]
summary: The invariant that the answer, if any, lies between the two ends, and why the ends meet.
given: |
  def bsearch (f : ℕ → ℕ) (t lo hi : ℕ) : ℕ :=
    if h : lo < hi then
      let mid := (lo + hi) / 2
      if f mid < t then bsearch f t (mid + 1) hi else bsearch f t lo mid
    else lo
  termination_by hi - lo
  decreasing_by all_goals omega
exercises:
  - id: bsearch-runs
    title: Searching the even numbers
    mode: typed
    says: Searching the even numbers 0, 2, 4, and on, between positions 0 and 10, for the first one at least 7, gives position 4.
    statement: ": bsearch (fun i => 2 * i) 7 0 10 = 4"
    solution: |
      simp [bsearch]
  - id: read-weak-spec
    kind: read
    title: What it promises
    statement: "(f : ℕ → ℕ) (t lo hi : ℕ) : bsearch f t lo hi < hi → t ≤ f (bsearch f t lo hi)"
    options:
      - "If the search stops before hi, the value where it stops is at least t."
      - "The search finds the first position whose value is at least t."
      - "If some value between lo and hi is at least t, the search finds it."
      - "The search always stops before hi."
    solution: "If the search stops before hi, the value where it stops is at least t."
    why: |
      It is an implication, and only about a result before hi. A search that always gave back hi would meet it, and so would one that stopped at a large enough value that is not the first. It needs its other half: everything before the result is too small.
  - id: off-by-one
    kind: truefalse
    title: Going right without the + 1
    says: For all natural numbers lo and hi, if lo is less than hi, then hi minus the middle is less than hi minus lo, where the middle is lo plus hi over 2.
    statement: "(lo hi : ℕ) : lo < hi → hi - (lo + hi) / 2 < hi - lo"
    truth: false
    why: |
      With lo = 0 and hi = 1 the middle is 0, which is lo itself: the call on mid and hi is the call it started from, and it would never stop. Only mid + 1 is sure to move.
    counterexample: "0, 1"
    close: decide
  - id: ge-lo
    title: Never before lo
    mode: typed
    says: For every f, t, lo and hi, the search's result is at least lo.
    statement: "(f : ℕ → ℕ) (t lo hi : ℕ) : lo ≤ bsearch f t lo hi"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      fun_induction bsearch f t lo hi with
      | case1 lo hi h mid hlt ih => omega
      | case2 lo hi h mid hlt ih => exact ih
      | case3 lo hi h => rfl
  - id: le-hi
    title: Never past hi
    mode: typed
    says: If lo is at most hi, the search's result is at most hi.
    statement: "(f : ℕ → ℕ) (t lo hi : ℕ) (h : lo ≤ hi) : bsearch f t lo hi ≤ hi"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      fun_induction bsearch f t lo hi with
      | case1 lo hi h' mid hlt ih => exact ih (by omega)
      | case2 lo hi h' mid hlt ih =>
        have h2 := ih (by omega)
        omega
      | case3 lo hi h' => exact h
  - id: found
    title: Large enough
    mode: typed
    says: If the search's result is before hi, the value there is at least t.
    statement: "(f : ℕ → ℕ) (t lo hi : ℕ) (h : bsearch f t lo hi < hi) : t ≤ f (bsearch f t lo hi)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem le_hi (f : ℕ → ℕ) (t lo hi : ℕ) (h : lo ≤ hi) : bsearch f t lo hi ≤ hi := by
        fun_induction bsearch f t lo hi with
        | case1 lo hi h' mid hlt ih => exact ih (by omega)
        | case2 lo hi h' mid hlt ih =>
          have h2 := ih (by omega)
          omega
        | case3 lo hi h' => exact h
    solution: |
      fun_induction bsearch f t lo hi with
      | case1 lo hi h' mid hlt ih => exact ih h
      | case2 lo hi h' mid hlt ih =>
        have hle := le_hi f t lo mid (by omega)
        rcases Nat.lt_or_ge (bsearch f t lo mid) mid with hm | hm
        · exact ih hm
        · have heq : bsearch f t lo mid = mid := by omega
          rw [heq]
          omega
      | case3 lo hi h' => omega
  - id: below
    kind: fill
    title: Everything before is too small
    says: If the values never go down, every position from lo to just before the result has a value below t.
    statement: "(f : ℕ → ℕ) (hf : ∀ i j, i ≤ j → f i ≤ f j) (t lo hi i : ℕ) (h1 : lo ≤ i) (h2 : i < bsearch f t lo hi) : f i < t"
    proof: |
      fun_induction bsearch f t lo hi generalizing i with
      | case1 lo hi h' mid hlt ih =>
        rcases Nat.lt_or_ge i (mid + 1) with hi' | hi'
        · <gap>
        · exact ih i hi' h2
      | case2 lo hi h' mid hlt ih => exact ih i h1 h2
      | case3 lo hi h' => omega
    solution: "exact lt_of_le_of_lt (hf i mid (by omega)) hlt"
    options:
      - "exact lt_of_le_of_lt (hf i mid (by omega)) hlt"
      - "exact hlt"
      - "exact ih i hi' h2"
      - "omega"
---

Insertion sort put a list in order. Once it is in order you can find things fast: look in the middle, and throw away the half that cannot hold what you want. That is **binary search**, a short program famous for being easy to get wrong by one.

## The program

Think of the sorted values as a function f from positions to values, f 0 ≤ f 1 ≤ f 2 and so on. The search keeps two ends, lo and hi, and looks for the first position whose value is at least t:

```lean say: A definition of bsearch of f, t, lo and hi. If lo is less than hi: let mid be lo plus hi over 2; if f of mid is less than t, search from mid plus 1 to hi, otherwise from lo to mid. If lo is not less than hi, give back lo. Termination by hi minus lo, decreasing by omega in every case.
def bsearch (f : ℕ → ℕ) (t lo hi : ℕ) : ℕ :=
  if h : lo < hi then
    let mid := (lo + hi) / 2
    if f mid < t then bsearch f t (mid + 1) hi else bsearch f t lo mid
  else lo
termination_by hi - lo
decreasing_by all_goals omega
```

If the middle value is too small, so is everything before it, and the answer is after mid. Otherwise mid itself might be the answer, so it stays in: the search goes on from lo to mid. What shrinks is `hi - lo`{say: hi minus lo}, the stretch still unknown, as in the last lesson.

Here it is on a list, with the two ends at each call:

```widget
type: program-stepper
program: |
  def get : List ℕ → ℕ → ℕ
    | [], _ => 0
    | x :: _, 0 => x
    | _ :: xs, n + 1 => get xs n

  def search (xs : List ℕ) (t lo hi : ℕ) : ℕ :=
    if h : lo < hi then
      let mid := (lo + hi) / 2
      if get xs mid < t then search xs t (mid + 1) hi else search xs t lo mid
    else lo
  termination_by hi - lo
  decreasing_by all_goals omega
call: "search [1, 3, 5, 7, 9, 11, 13, 15] 11 0 8"
caption: "Looking for 11: position 4 holds 9, too small, so lo moves to 5; position 6 holds 13, so hi comes down to 6; position 5 holds 11, and the ends meet at 5."
```

Like `halvings`, it is not computed by `rfl` or `decide`; **simp** with its name runs it:

```exercise
id: bsearch-runs
```

## What it should do

Said exactly: when the values never go down and lo ≤ hi, the search returns a position r between lo and hi such that every value from lo to just before r is below t, and, if r is before hi, the value at r is at least t. So r is the first position from lo on with a value at least t, or hi when there is none before hi.

As the search goes, the same picture holds. Every position it has moved lo past is known to be too small, every position it has brought hi down past is known to be large enough, and only the stretch from lo up to hi is still unknown. (At the start nothing is known: the whole stretch is unknown.) Here it is halfway through the search for 11 in the list above, with lo = 5 and hi = 6:

```widget
type: number-line
range: [0, 8]
points: ["5: lo", "6: hi"]
intervals: ["[0, 5)", "[6, 8)"]
caption: "Positions 0 to 4 hold values below 11, positions 6 and 7 hold values at least 11; only position 5 is left."
```

That is the **invariant**, and each half of the specification is one side of it. Either half alone is weaker than it looks:

```exercise
id: read-weak-spec
```

## Why the ends meet

Each call makes hi − lo smaller. Going left, hi becomes mid, which is less than hi. Going right, lo becomes mid + 1, which is more than lo. The + 1 is the part that is easy to drop. Write the search on mid and hi in place of mid + 1 and hi, and Lean refuses it:

```text
error: failed to prove termination, possible solutions:
  - Use `have`-expressions to prove the remaining goals
  - Use `termination_by` to specify a different well-founded relation
  - Use `decreasing_by` to specify your own tactic for discharging this kind of goal
f : ℕ → ℕ
t lo hi : ℕ
h : lo < hi
mid : ℕ := (lo + hi) / 2
h✝ : f mid < t
⊢ hi - (lo + hi) / 2 < hi - lo
```

That goal is not just hard for Lean. It is false:

```exercise
id: off-by-one
```

In a program you could run, the bug is a search that loops forever once one position is left and its value is too small: the middle is lo, and going right to mid is going nowhere. Here it is a definition Lean will not accept.

## The proof

Each fact about `bsearch` is an induction that follows the program. Lean makes one for every recursive definition, and **fun_induction** uses it: one case for each way a call can go. Here `case1` is the call that goes right (with `hlt : f mid < t`{say: h l t, f of mid is less than t}), `case2` the call that goes left, and `case3` the call that stops. In the first two, `ih` is the statement for the call below.

The result is never before lo: going right it is at least mid + 1, going left it is at least lo, and stopping it is lo.

```exercise
id: ge-lo
```

And never past hi, if lo ≤ hi to begin with:

```exercise
id: le-hi
```

Now the second half of the specification: the result, if before hi, is large enough. Going right, the hypothesis says it already. Going left, to lo and mid, the result is at most mid: before mid the hypothesis applies, and at mid itself the value is at least t because the search went left. The fact just proved is given here as `le_hi`.

```exercise
id: found
```

The first half needs the values never to go down. Going right, a position i before mid + 1 has f i ≤ f mid < t; a position from mid + 1 on is the hypothesis's. Choose the step for the first:

```exercise
id: below
```

Together: the search returns the first position from lo on whose value is at least t, or hi when there is none before hi. Four inductions, each following the program, and the invariant is what they prove.

## What you used

- Binary search keeps two ends; the invariant says what is known outside them.
- Its specification is two halves: everything before the result is too small, and the result, if before hi, is large enough. Each alone is weaker.
- What shrinks is hi − lo, and only because the search goes right to mid + 1.
- **fun_induction** inducts the way the function recurses: one case per branch, with the hypothesis for the call below.
