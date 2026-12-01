---
id: logic-4-cantor
title: Cantor's diagonal argument
track: logic
level: 4
order: 1
concepts: [cantor-diagonal]
summary: No function from a set onto its subsets, by building the one subset it misses.
exercises:
  - id: read-cantor
    kind: read
    title: What the theorem says
    statement: "{α : Type} (f : α → Set α) : ¬ Function.Surjective f"
    options:
      - However f is chosen, some set of members of α is not f a for any a.
      - No set of members of α is f a for any a.
      - Some set of members of α is f a for two different a.
      - f sends every a to the empty set.
    solution: However f is chosen, some set of members of α is not f a for any a.
    why: "Surjective means every set is f a for some a; not surjective means at least one set is missed. It says nothing about the other sets, which f may well reach."
  - id: no-liar
    title: A claim cannot be its own negation
    mode: typed
    says: No statement P is true exactly when it is false.
    statement: "(P : Prop) : ¬ (P ↔ ¬ P)"
    forbid: &ops ["*cantor*", "*jective*", norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, tauto_set, solve_by_elim, observe, exact?, apply?, rw?, hint, apply_assumption, apply_rules, itauto, linarith, nlinarith, positivity, omega]
    theorems: [Set.ext_iff]
    solution: |
      intro h
      have hn : ¬ P := by
        intro hp
        exact h.mp hp hp
      exact hn (h.mpr hn)
  - id: singleton-injective
    title: Each member to the set of just itself
    mode: typed
    says: The function sending x to {x} is injective.
    statement: "{α : Type} : Function.Injective (fun x : α => ({x} : Set α))"
    forbid: *ops
    theorems: [Set.ext_iff]
    solution: |
      intro a b h
      change ({a} : Set α) = {b} at h
      have ha : a ∈ ({a} : Set α) := rfl
      rw [h] at ha
      exact ha
  - id: diagonal-misses
    title: The diagonal set is not f a
    mode: typed
    says: "For any f from α to sets of members of α, and any a, f a is not the set of x with x ∉ f x."
    statement: "{α : Type} (f : α → Set α) (a : α) : f a ≠ {x | x ∉ f x}"
    forbid: *ops
    theorems: [Set.ext_iff]
    solution: |
      intro h
      have ha : a ∈ f a ↔ a ∉ f a := by
        rw [Set.ext_iff] at h
        exact h a
      have hn : a ∉ f a := by
        intro hin
        exact ha.mp hin hin
      exact hn (ha.mpr hn)
  - id: cantor
    title: Cantor's theorem
    mode: typed
    says: No function from α to the sets of members of α reaches every set.
    statement: "{α : Type} (f : α → Set α) : ¬ Function.Surjective f"
    forbid: *ops
    theorems: [Set.ext_iff]
    solution: |
      intro hf
      obtain ⟨a, ha⟩ := hf {x | x ∉ f x}
      have h : a ∈ f a ↔ a ∉ f a := by
        rw [Set.ext_iff] at ha
        exact ha a
      have hn : a ∉ f a := by
        intro hin
        exact h.mp hin hin
      exact hn (h.mpr hn)
  - id: flaw-no-injection
    kind: flaw
    title: No injection either?
    says: "There is no injective function from a set α to the sets of members of α."
    steps:
      - Let g be an injective function from α to the sets of members of α.
      - Let D be the set of the x with x ∉ g x.
      - Since g is injective, D = g a for some a.
      - Then a ∈ D exactly when a ∉ g a, that is, exactly when a ∉ D.
      - That is a contradiction, so no such g exists.
    flaw: 3
    why: |
      Injective says different inputs give different sets. It does not say every set is reached, so nothing makes D one of the g a. And injections exist: x ↦ {x} is one, as an exercise above showed.
---

A function from a set to its subsets sends each member a to a set f(a). Could such a function reach every subset? For a finite set the answer is plainly no: a set with 3 members has 8 subsets. Georg Cantor showed in 1891 that the answer is no for every set, infinite ones included. So the subsets of the natural numbers cannot be listed f(0), f(1), f(2), … with none left out: there are more of them than there are numbers.

```exercise
id: read-cantor
```

## A claim that says it is false

The proof ends in a contradiction of one particular shape: some statement holds exactly when it does not. Nothing can be like that. If P held, then ¬P would hold too, which is impossible; so ¬P. But then P holds after all.

In Lean, `h.mp` and `h.mpr` are the two directions of `h : P ↔ ¬ P`{say: h, P if and only if not P}. The first step proves ¬P inside a `have`, and the last line uses it twice: once as the fact `hn`, and once to get P from `h.mpr`.

```exercise
id: no-liar
```

## An injection is easy

Plenty of functions from α to its subsets are injective. The simplest sends each x to {x}, the set of just x. To prove it, unfold what equal outputs say with `change`, then follow a into {b}: membership in {b} means equal to b.

```exercise
id: singleton-injective
```

## The diagonal set

Here is the subset that f misses. Ask, for each a, whether a is in its own set f(a), and collect the a for which the answer is no:

`D = {x | x ∉ f x}`{say: D is the set of the x with x not in f x}.

D differs from every f(a) at a itself. If a ∈ f(a), then a ∉ D; if a ∉ f(a), then a ∈ D. So D is not f(a), whatever a is. The name comes from the table with a row for each f(a) and a column for each member: D is built by going down the diagonal and flipping each answer.

If f(a) = D, then a ∈ f(a) exactly when a ∈ D, which is exactly when a ∉ f(a): the claim that says it is false. In Lean, `Set.ext_iff`{say: set ext iff} turns the equation of sets into "the same members", and `h a` takes that at a.

```exercise
id: diagonal-misses
```

## Cantor's theorem

Now the whole argument. Suppose f is surjective. Then D is f(a) for some a, and the last proof's contradiction follows.

```widget
type: informal-formal
exercise: cantor
steps:
  - "1: Suppose f reaches every subset."
  - "2: Then it reaches D, the set of the x with x ∉ f(x): say f(a) = D."
  - "3-5: So a is in f(a) exactly when a is in D, that is, exactly when a is not in f(a)."
  - "6-8: That cannot be: if a were in f(a) it would not be, so a ∉ f(a)."
  - "9: But then a is in f(a) after all, a contradiction."
caption: The words and the Lean make the same two moves, building D and asking where a is.
```

```exercise
id: cantor
```

The argument needs surjective, every set reached, and nothing less. An argument that only has injective cannot make D one of the f(a).

```exercise
id: flaw-no-injection
```
