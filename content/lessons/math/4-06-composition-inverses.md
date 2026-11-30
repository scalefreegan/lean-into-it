---
id: math-4-composition-inverses
title: Composition and inverses
track: math
level: 4
order: 6
concepts: [composition-inverses]
summary: Composing injections and surjections, and why a bijection has an inverse; funext proves two functions equal.
exercises:
  - id: composition-injective
    title: Composition of injections is injective
    mode: typed
    says: If f and g are injective, so is their composition.
    statement: ": Function.Injective f → Function.Injective g → Function.Injective (g ∘ f)"
    forbid: &ops ["*jective*", norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, tauto_set, solve_by_elim, observe, exact?, apply?, rw?, hint]
    theorems: &arith ["Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim]
    solution: |
      intro f_inj g_inj
      unfold Function.Injective at *
      intro x y h
      apply f_inj
      apply g_inj
      exact h
  - id: composition-surjective
    title: Composition of surjections is surjective
    mode: typed
    says: If f and g are surjective, so is their composition.
    statement: ": Function.Surjective f → Function.Surjective g → Function.Surjective (g ∘ f)"
    forbid: *ops
    theorems: *arith
    solution: |
      intro f_surj g_surj
      unfold Function.Surjective at *
      intro z
      obtain ⟨y, hy⟩ := g_surj z
      obtain ⟨x, hx⟩ := f_surj y
      use x
      exact hy ▸ hx ▸ rfl
  - id: funext-equal
    title: Two functions are equal by funext
    mode: typed
    says: If f and g agree on all inputs, they are equal.
    statement: ": (f g : ℕ → ℕ) → (∀ x, f x = g x) → f = g"
    forbid: *ops
    theorems: [funext]
    solution: |
      intro f g h
      funext x
      exact h x
---

A **composition** chains two functions: g ∘ f applied to x gives g(f(x)). The notation reads right-to-left, so you apply f first, then g.

## Composing injections and surjections

Compositions preserve the key properties of functions. If f and g are both injective, their composition is too: if g(f(a)) = g(f(b)), then f(a) = f(b) by g's injectivity, then a = b by f's injectivity. The same reasoning chains for surjectivity: if z is in the codomain of g ∘ f, then some y is in the codomain of g (by g's surjectivity), and some x maps to y under f (by f's surjectivity), so z = g(f(x)).

## Why bijections have inverses

A function f has an **inverse** g if g ∘ f is the identity on the domain and f ∘ g is the identity on the codomain. Only bijections have inverses. 

Given a bijection f, we can define an inverse g as follows: for each y in the codomain, f's surjectivity says some x maps to y. Since f is also injective, this x is unique. So g(y) = that unique x. This inverse satisfies both directions: g(f(x)) = x because g undoes f, and f(g(y)) = y because y was chosen as f(x) for the unique x.

## Functions as proofs of equality

Two functions f and g from α to β are equal if they give the same output for each input. The tactic **funext** (function extensionality) lets you prove this: after `funext x`, the goal becomes `f x = g x`.

If this holds for every x, then the two functions must be equal, since they behave identically everywhere. This is what function extensionality expresses: a function is determined entirely by its behavior on inputs.

## From words to Lean

Here is how the composition of two injections becomes a proof:

```widget
type: informal-formal
exercise: composition-injective
steps:
  - "1-2: Suppose f and g are both injective."
  - "3: To show that g ∘ f is injective, take any two inputs x and y."
  - "4: Unfold what injective means: if g(f(x)) = g(f(y)), we must show x = y."
  - "5: Since g is injective, g(f(x)) = g(f(y)) means f(x) = f(y)."
  - "6: Since f is injective, f(x) = f(y) means x = y."
caption: Unfolding the definition lets us use injectivity of g, then of f.
```
