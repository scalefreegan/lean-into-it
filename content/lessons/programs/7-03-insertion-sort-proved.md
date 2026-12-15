---
id: programs-7-insertion-sort
title: Insertion sort, proved
track: programs
level: 7
order: 3
concepts: [insertion-sort]
summary: Insert keeps a list sorted and keeps every element; induction finishes the job.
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
  - id: ins-runs
    title: Insert 3
    mode: typed
    says: Inserting 3 into the list 1, 2, 4, 5 gives the list 1, 2, 3, 4, 5.
    statement: ": ins 3 [1, 2, 4, 5] = [1, 2, 3, 4, 5]"
    solution: |
      decide
  - id: predict-unfold
    kind: predict
    title: What unfold leaves
    says: If a is at most b, inserting a into b followed by bs puts a in front.
    statement: "(a b : ℕ) (bs : List ℕ) (h : a ≤ b) : ins a (b :: bs) = a :: b :: bs"
    move: unfold ins
    options:
      - "a b : ℕ\nbs : List ℕ\nh : a ≤ b\n⊢ (if a ≤ b then a :: b :: bs else b :: ins a bs) = a :: b :: bs"
      - "a b : ℕ\nbs : List ℕ\nh : a ≤ b\n⊢ a :: b :: bs = a :: b :: bs"
      - "a b : ℕ\nbs : List ℕ\nh : a ≤ b\n⊢ b :: ins a bs = a :: b :: bs"
    solution: |
      a b : ℕ
      bs : List ℕ
      h : a ≤ b
      ⊢ (if a ≤ b then a :: b :: bs else b :: ins a bs) = a :: b :: bs
  - id: ins-front
    title: In front
    mode: typed
    says: If a is at most b, inserting a into b followed by bs puts a in front.
    statement: "(a b : ℕ) (bs : List ℕ) (h : a ≤ b) : ins a (b :: bs) = a :: b :: bs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?, simp, norm_num, split_ifs, if_pos, reduceIte, dite_eq_left, ite_eq_left_of_eq_true, ite_cond_eq_true, ite_eq_left_iff]
    solution: |
      unfold ins
      split
      · rfl
      · contradiction
  - id: count-ins
    title: Insert keeps every element
    mode: typed
    says: For all a and n and every list xs, n occurs in ins a xs as often as in a followed by xs.
    statement: "(a n : ℕ) (xs : List ℕ) : count n (ins a xs) = count n (a :: xs)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction xs with
      | nil => rfl
      | cons b bs ih =>
        unfold ins
        split
        · rfl
        · simp only [count] at ih ⊢
          rw [ih]
          split_ifs <;> omega
  - id: ins-unsorted
    kind: truefalse
    title: Into any list
    says: For all natural numbers a, b and c, inserting a into the list b, c gives a sorted list.
    statement: "(a b c : ℕ) : sorted (ins a [b, c]) = true"
    truth: false
    why: |
      ins only looks for a's place; it does not sort what is already there. Inserting 0 into the list 2, 1 gives 0, 2, 1, which is not sorted.
    counterexample: "0, 2, 1"
    close: decide
  - id: ins-sorted-under
    title: The element before
    mode: typed
    says: For every a and every list xs, and every b at most a, if b followed by xs is sorted, so is b followed by ins a xs.
    statement: "(a : ℕ) (xs : List ℕ) : ∀ b, b ≤ a → sorted (b :: xs) = true → sorted (b :: ins a xs) = true"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction xs with
      | nil =>
        intro b hb h
        simp [ins, sorted, hb]
      | cons c cs ih =>
        intro b hb h
        unfold ins
        split
        · simp_all [sorted]
        · simp_all [sorted]
          exact ih c (by omega) h.2
  - id: ins-sorted
    title: Insert keeps a list sorted
    mode: typed
    says: If xs is sorted, so is ins a xs.
    statement: "(a : ℕ) (xs : List ℕ) (h : sorted xs = true) : sorted (ins a xs) = true"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem ins_sorted_under (a : ℕ) (xs : List ℕ) :
          ∀ b, b ≤ a → sorted (b :: xs) = true → sorted (b :: ins a xs) = true := by
        induction xs with
        | nil =>
          intro b hb h
          simp [ins, sorted, hb]
        | cons c cs ih =>
          intro b hb h
          unfold ins
          split
          · simp_all [sorted]
          · simp_all [sorted]
            exact ih c (by omega) h.2
    solution: |
      cases xs with
      | nil => rfl
      | cons b bs =>
        unfold ins
        split
        · simp_all [sorted]
        · exact ins_sorted_under a bs b (by omega) h
  - id: isort-sorted
    title: The output is sorted
    mode: typed
    says: For every list xs, isort xs is sorted.
    statement: "(xs : List ℕ) : sorted (isort xs) = true"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem ins_sorted_under (a : ℕ) (xs : List ℕ) :
          ∀ b, b ≤ a → sorted (b :: xs) = true → sorted (b :: ins a xs) = true := by
        induction xs with
        | nil =>
          intro b hb h
          simp [ins, sorted, hb]
        | cons c cs ih =>
          intro b hb h
          unfold ins
          split
          · simp_all [sorted]
          · simp_all [sorted]
            exact ih c (by omega) h.2

      theorem ins_sorted (a : ℕ) (xs : List ℕ) (h : sorted xs = true) : sorted (ins a xs) = true := by
        cases xs with
        | nil => rfl
        | cons b bs =>
          unfold ins
          split
          · simp_all [sorted]
          · exact ins_sorted_under a bs b (by omega) h
    solution: |
      induction xs with
      | nil => rfl
      | cons x xs ih =>
        unfold isort
        exact ins_sorted x (isort xs) ih
  - id: isort-same
    title: The output has the input's elements
    mode: typed
    says: For every list xs, isort xs has the same elements as xs.
    statement: "(xs : List ℕ) : same (isort xs) xs"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem count_ins (a n : ℕ) (xs : List ℕ) : count n (ins a xs) = count n (a :: xs) := by
        induction xs with
        | nil => rfl
        | cons b bs ih =>
          unfold ins
          split
          · rfl
          · simp only [count] at ih ⊢
            rw [ih]
            split_ifs <;> omega
    solution: |
      induction xs with
      | nil =>
        intro n
        rfl
      | cons x xs ih =>
        intro n
        unfold isort
        rw [count_ins]
        simp only [count]
        rw [ih n]
---

The last two lessons wrote down what a sort must do: give back its input **sorted**, and with **the same elements**. This lesson writes a sort and proves both.

## Insertion sort

Insertion sort is how you sort a hand of cards: take the cards one at a time, and put each into its place among the ones already sorted. Putting one number into its place is `ins`: walk along the list until the next element is at least a, and put a there.

```lean say: A definition of ins a, from lists to lists. The empty list gives the list a. And b followed by b's gives: if a is at most b, a followed by b followed by b's; otherwise b, followed by ins a of b's.
def ins (a : ℕ) : List ℕ → List ℕ
  | [] => [a]
  | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs
```

The sort inserts the first element into the sorted rest:

```lean say: A definition of isort, from lists to lists. The empty list gives the empty list. And x followed by x's gives ins x of isort of x's.
def isort : List ℕ → List ℕ
  | [] => []
  | x :: xs => ins x (isort xs)
```

Step through it. Each `isort` waits for the sorted rest, then an `ins` walks into it:

```widget
type: program-stepper
program: |
  def ins (a : ℕ) : List ℕ → List ℕ
    | [] => [a]
    | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs

  def isort : List ℕ → List ℕ
    | [] => []
    | x :: xs => ins x (isort xs)
call: "isort [3, 1, 2]"
follow: [isort, ins]
caption: "isort [2] is ins 2 []; then 1 goes in front of 2; then 3 walks past 1 and 2 to the end."
```

```exercise
id: ins-runs
```

## Two new moves: unfold, and split

To prove something about `ins a (b :: bs)` you need what it is. **unfold** `ins` replaces it by its definition, the case that matches. What does the goal become?

```exercise
id: predict-unfold
```

The `if` is still there: unfold says what `ins` does, not which way the `if` goes.

**split** takes an `if` in the goal apart: one goal where its condition holds, with that condition as a new fact, and one where it does not. Here the second case has both `a ≤ b` and `¬a ≤ b`{say: a is not at most b} among its facts, and **contradiction** closes it.

```exercise
id: ins-front
```

The same two moves, inside an induction, prove that inserting adds exactly one element. Select a call to see its case of the proof:

```widget
type: program-stepper
program: |
  def len : List ℕ → ℕ
    | [] => 0
    | _ :: xs => len xs + 1

  def ins (a : ℕ) : List ℕ → List ℕ
    | [] => [a]
    | b :: bs => if a ≤ b then a :: b :: bs else b :: ins a bs
call: "ins 3 [1, 2, 4]"
follow: [ins]
property: "(a : ℕ) (xs : List ℕ) : len (ins a xs) = len xs + 1"
proof: |
  induction xs with
  | nil => rfl
  | cons b bs ih => unfold ins; split <;> simp [len, ih]
caption: "The call on 4 stops: 3 goes in front. The two calls before it each pass one element and keep it."
```

## Insert keeps every element

Inserting a into xs gives a list with a's elements and xs's, each as many times: every count is the count in `a :: xs`. By induction on xs. Into the empty list, `ins a []` is `[a]`, the same list. Into `b :: bs`, split on `a ≤ b`: either a goes in front and the list is `a :: b :: bs` itself, or b stays first and a goes into bs, where the induction hypothesis counts it.

```exercise
id: count-ins
```

```widget
type: informal-formal
exercise: count-ins
steps:
  - "1: By induction on xs."
  - "2: Into the empty list: ins a [] is [a], which is a :: [] itself."
  - "3: Now xs is b :: bs, and inserting a into bs keeps every count."
  - "4-5: Inserting a into b :: bs depends on whether a ≤ b."
  - "6: If it is, a goes in front, and the list is a :: b :: bs itself."
  - "7-8: If not, the list is b followed by ins a bs. b counts the same on both sides, and the rest count the same by the hypothesis."
  - "9: What is left is arithmetic, whether or not a and b are n."
caption: "The proof follows the definition: one case of the induction per case of ins, one case of split per branch of its if."
```

## Insert keeps a sorted list sorted

This half needs the list to be sorted to begin with. `ins` finds a's place; it does not fix what is out of order.

```exercise
id: ins-unsorted
```

Try the direct induction: if xs is sorted, so is `ins a xs`. In the step, `xs` is `c :: cs` and a goes past c, so the goal is that `c :: ins a cs` is sorted. The hypothesis gives `ins a cs` sorted, but says nothing about c against the first element of `ins a cs`, and that element may be a or the first of cs. You could take `ins a cs` apart case by case to find out, but there is a shorter way.

Strengthen the statement, as in Level 2: keep the element before in it. If `b :: xs` is sorted and b ≤ a, then `b :: ins a xs` is sorted. Now the step's induction hypothesis is about c with cs, which is exactly what the goal needs, and it holds for every b because the `∀ b`{say: for every b} stays in the goal.

The last new move does most of the work in each case. **simp_all** simplifies the goal and all the facts together, each using the others: here it unfolds `sorted` in the goal and in the fact h, turns each `&&`{say: boolean and} into an and, rewrites `¬a ≤ c`{say: a is not at most c} as `c < a`{say: c is less than a}, and closes whatever the facts settle. In the second case it leaves only `c :: ins a cs` sorted, which is the induction hypothesis at c.

```exercise
id: ins-sorted-under
```

Then the statement you wanted takes no induction: a list is empty, or it is `b :: bs`, and then a goes in front of b or past it, where the lemma applies with b ≤ a.

```exercise
id: ins-sorted
```

## The sort, proved

Each half of the sort's specification is an induction on the input, and each step is one of the facts about `ins`, given to these two exercises as `ins_sorted` and `count_ins`. **unfold** `isort` turns `isort (x :: xs)` into `ins x (isort xs)`.

```exercise
id: isort-sorted
```

```exercise
id: isort-same
```

Insertion sort is correct: its output is sorted, and it has the input's elements, each as many times. Mathlib has it too, for any order: `List.insertionSort`, built on `List.orderedInsert`, with these two facts as `List.sortedLE_insertionSort` and `List.perm_insertionSort`.

## What you used

- **unfold** f replaces f by its definition, the case that matches. It does not decide an `if`.
- **split** takes an `if` in the goal into two goals, the condition as a fact in one and its negation in the other.
- **simp_all** simplifies the goal and every fact together.
- A lemma by need: when the induction hypothesis is too weak for the step, put what the step needs into the statement, here the element before.
- Insertion sort is sorted and has its input's elements: two inductions, each resting on one fact about `ins`.
