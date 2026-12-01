---
id: math-4-equivalence-relations
title: Equivalence relations
track: math
level: 4
order: 7
concepts: [equivalence-relations]
summary: Reflexive, symmetric, transitive, and the classes such a relation cuts a set into.
given: |
  def SameRem (a b : ℕ) : Prop := a % 3 = b % 3
exercises:
  - id: match-properties
    kind: match
    title: Four things a relation might do
    says: Each sentence is about the relation "a and b leave the same remainder on division by 3".
    english:
      - Every number is related to itself.
      - If a is related to b, then b is related to a.
      - If a is related to b and b to c, then a is related to c.
      - Any two numbers are related.
    lean:
      - "∀ a : ℕ, SameRem a a"
      - "∀ a b : ℕ, SameRem a b → SameRem b a"
      - "∀ a b c : ℕ, SameRem a b → SameRem b c → SameRem a c"
      - "∀ a b : ℕ, SameRem a b"
  - id: same-rem-refl
    title: Reflexive
    mode: typed
    says: Every number leaves the same remainder as itself.
    statement: ": ∀ a : ℕ, SameRem a a"
    forbid: &ops ["*ModEq*", norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, solve_by_elim, observe, exact?, apply?, rw?, hint, apply_assumption, apply_rules, itauto, linarith, nlinarith, positivity]
    theorems: &arith ["Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim]
    solution: |
      intro a
      unfold SameRem
      rfl
  - id: same-rem-symm
    title: Symmetric
    mode: typed
    says: If a leaves the same remainder as b, then b leaves the same remainder as a.
    statement: ": ∀ a b : ℕ, SameRem a b → SameRem b a"
    forbid: *ops
    theorems: *arith
    solution: |
      intro a b h
      unfold SameRem at *
      omega
  - id: same-rem-trans
    title: Transitive
    mode: typed
    says: If a and b leave the same remainder, and b and c do, then a and c do.
    statement: ": ∀ a b c : ℕ, SameRem a b → SameRem b c → SameRem a c"
    forbid: *ops
    theorems: *arith
    solution: |
      intro a b c hab hbc
      unfold SameRem at *
      omega
  - id: le-not-symmetric
    kind: truefalse
    title: Is ≤ symmetric?
    says: "For all natural numbers a and b, if a ≤ b then b ≤ a."
    statement: "(a b : ℕ) : a ≤ b → b ≤ a"
    truth: false
    why: |
      0 ≤ 1, but 1 ≤ 0 is false. The relation ≤ is reflexive and transitive, but not symmetric, so it is not an equivalence relation.
    counterexample: "0, 1"
  - id: same-rem-equivalence
    title: All three at once
    mode: typed
    says: Leaving the same remainder on division by 3 is an equivalence relation.
    statement: ": Equivalence SameRem"
    forbid: *ops
    theorems: *arith
    solution: |
      refine ⟨?_, ?_, ?_⟩
      · intro a
        unfold SameRem
        rfl
      · intro a b h
        unfold SameRem at *
        omega
      · intro a b c hab hbc
        unfold SameRem at *
        omega
  - id: class-equal
    title: Related numbers have the same class
    mode: typed
    says: If a and b leave the same remainder, the numbers related to a are exactly the numbers related to b.
    statement: "(a b : ℕ) : SameRem a b → {x | SameRem x a} = {x | SameRem x b}"
    forbid: *ops
    theorems: ["Set.ext", "Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim]
    solution: |
      intro h
      ext x
      show SameRem x a ↔ SameRem x b
      unfold SameRem at *
      constructor
      · intro hx
        omega
      · intro hx
        omega
  - id: flaw-reflexive-free
    kind: flaw
    title: Reflexive for free?
    says: "A relation that is symmetric and transitive is also reflexive."
    steps:
      - Let R be a symmetric and transitive relation on a set, and let a be any member of the set.
      - Take a member b with a R b.
      - Since R is symmetric, b R a.
      - Since R is transitive, a R b and b R a give a R a.
      - So every member is related to itself, and R is reflexive.
    flaw: 2
    why: |
      Nothing says a is related to anything, so there may be no such b. The relation that relates nothing to anything is symmetric and transitive, since neither condition ever has a case to check, and on any set with a member it is not reflexive. Steps 3 to 5 are right whenever a b exists.
---

A **relation** on a set says, of any two members a and b, whether a is related to b. "a ≤ b" is one; "a and b leave the same remainder on division by 3" is another. In Lean a relation on the natural numbers is a function `ℕ → ℕ → Prop`{say: from natural numbers to natural numbers to propositions}: given a and b, it gives the claim that they are related. This lesson's relation is called `SameRem`{say: same rem}, and `SameRem a b`{say: same rem a b} unfolds to a % 3 = b % 3.

Three properties together make a relation behave like "is the same as, in some respect":

- **reflexive**: every a is related to itself;
- **symmetric**: if a is related to b, then b is related to a;
- **transitive**: if a is related to b and b to c, then a is related to c.

A relation with all three is an **equivalence relation**.

```exercise
id: match-properties
```

## Proving the three properties

Each property is a "for all", so each proof starts with `intro`. `unfold SameRem at *`{say: unfold same rem at everything} then says what `SameRem`{say: same rem} means everywhere: `at *`{say: at everything} unfolds it in the facts as well as the goal, and plain `unfold SameRem`{say: unfold same rem} would leave the facts as they were. Then everything is about remainders, and `omega` knows how remainders on division by a fixed number behave.

```exercise
id: same-rem-refl
```

```exercise
id: same-rem-symm
```

```exercise
id: same-rem-trans
```

Not every familiar relation has all three. ≤ is reflexive and transitive, but one case is enough to break symmetry.

```exercise
id: le-not-symmetric
```

## All three at once

Mathlib calls an equivalence relation `Equivalence`{say: equivalence}: a bundle of three proofs, one for each property. The move `refine ⟨?_, ?_, ?_⟩`{say: refine, with three gaps} builds the bundle and leaves a goal for each `?_`{say: gap}, in order: reflexive, symmetric, transitive. Each is proved as before, under its own bullet. Mathlib writes the second and third goals with braces, as in `∀ {x y : ℕ}, SameRem x y → SameRem y x`{say: for all x and y, natural numbers, same rem x y implies same rem y x}: braces read like any other "for all", and `intro` takes them the same way. (`constructor` makes the same three goals.)

```exercise
id: same-rem-equivalence
```

## Equivalence classes

The **class** of a is the set of everything related to a: `{x | SameRem x a}`{say: the set of x with same rem x a}. For remainders on division by 3 there are three classes: the numbers that leave 0, those that leave 1, and those that leave 2. Every number is in exactly one.

That is what an equivalence relation always does: it cuts the set into classes that do not overlap and together cover everything. Two numbers that are related have the same class, which is the next proof. Two that are not related have classes with nothing in common.

```widget
type: set-diagram
formula: "A ∪ B"
empty: "A ∩ B"
caption: "Two different classes of one equivalence relation: nothing is in both."
```

To prove two sets equal, `ext x` turns the goal into "x is in one exactly when it is in the other", as in "Proving two sets equal". Then `show` says what membership means here.

```exercise
id: class-equal
```

Reflexive matters for the classes too: it puts a in its own class, so every member is in at least one. It does not follow from the other two, whatever this argument says.

```exercise
id: flaw-reflexive-free
```
