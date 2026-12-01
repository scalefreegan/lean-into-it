---
id: math-4-composition-inverses
title: Composition and inverses
track: math
level: 4
order: 6
concepts: [composition-inverses]
summary: Composing injections and surjections, and why a bijection has an inverse; funext proves two functions equal.
exercises:
  - id: read-composition
    kind: read
    title: What g ∘ f does
    statement: "(f g : ℕ → ℕ) (x : ℕ) : (g ∘ f) x = g (f x)"
    options:
      - Apply f to x, then apply g to the result.
      - Apply g to x, then apply f to the result.
      - Apply f and g to x, and multiply the results.
      - Apply g to x, and keep it only if it equals f x.
    solution: Apply f to x, then apply g to the result.
    why: "g ∘ f is read \"g after f\": f acts first, g second. The name nearest x acts first, as in g (f x). The second option is f ∘ g, which is usually a different function."
  - id: composition-injective
    title: Injections compose
    mode: typed
    says: If f and g are injective, so is g ∘ f.
    statement: "{α β γ : Type} (f : α → β) (g : β → γ) : Function.Injective f → Function.Injective g → Function.Injective (g ∘ f)"
    forbid: &ops ["*jective*", norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, tauto_set, solve_by_elim, observe, exact?, apply?, rw?, hint, apply_assumption, apply_rules, itauto, linarith, nlinarith, positivity]
    theorems: &arith ["Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim]
    solution: |
      intro f_inj g_inj
      unfold Function.Injective at *
      intro x y h
      apply f_inj
      apply g_inj
      exact h
  - id: composition-surjective
    title: Surjections compose
    mode: typed
    says: If f and g are surjective, so is g ∘ f.
    statement: "{α β γ : Type} (f : α → β) (g : β → γ) : Function.Surjective f → Function.Surjective g → Function.Surjective (g ∘ f)"
    forbid: *ops
    theorems: *arith
    solution: |
      intro f_surj g_surj
      unfold Function.Surjective at *
      intro z
      obtain ⟨y, hy⟩ := g_surj z
      obtain ⟨x, hx⟩ := f_surj y
      use x
      show g (f x) = z
      rw [hx, hy]
  - id: funext-equal
    title: Equal at every input
    mode: typed
    says: If f x = g x for every x, then f = g.
    statement: "(f g : ℕ → ℕ) : (∀ x, f x = g x) → f = g"
    forbid: *ops
    theorems: [funext]
    solution: |
      intro h
      funext x
      exact h x
  - id: shift-inverse
    title: Subtracting three undoes adding three
    mode: typed
    says: On ℤ, n − 3 is an inverse of n + 3, on both sides.
    statement: ": (fun n : ℤ => n - 3) ∘ (fun n : ℤ => n + 3) = id ∧ (fun n : ℤ => n + 3) ∘ (fun n : ℤ => n - 3) = id"
    forbid: *ops
    theorems: ["Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim, funext]
    solution: |
      constructor
      · funext n
        show n + 3 - 3 = n
        omega
      · funext n
        show n - 3 + 3 = n
        omega
---

Two functions can be chained when the outputs of the first are inputs of the second. If f goes from A to B and g from B to C, the **composition** g ∘ f goes from A to C: it sends x to g(f(x)). Read g ∘ f as "g after f". The function written nearest x acts first.

```exercise
id: read-composition
```

## Injections compose, and so do surjections

Suppose f and g are both injective, and g(f(x)) = g(f(y)). Since g is injective, f(x) = f(y). Since f is injective, x = y. So g ∘ f is injective.

In Lean the same argument runs backwards from the goal. To show x = y, `apply f_inj`{say: apply f inj} says it is enough to show f x = f y. Then `apply g_inj`{say: apply g inj} says it is enough to show g (f x) = g (f y), which is exactly h.

```widget
type: informal-formal
exercise: composition-injective
steps:
  - "1-2: Suppose f and g are injective, and unfold what injective means."
  - "3: Take x and y with g(f(x)) = g(f(y)). We show x = y."
  - "4: Since f is injective, it is enough to show f(x) = f(y)."
  - "5: Since g is injective, it is enough to show g(f(x)) = g(f(y))."
  - "6: And that is what we were given."
caption: The page goes forwards from what is given; the Lean goes backwards from the goal. Both use g's injectivity and f's.
```

```exercise
id: composition-injective
```

For surjections the argument goes the other way along the arrows. Given any z in C, g reaches it from some y in B, and f reaches that y from some x in A. Then g(f(x)) = g(y) = z. In Lean, `obtain`{say: obtain} takes the y and then the x out of the two "there exists" facts, and `use x`{say: use x} offers x as the input.

```exercise
id: composition-surjective
```

## Two functions are equal when their values are

Two functions with the same inputs are equal exactly when they give the same output at every input. This is **function extensionality**. In Lean the move is `funext x`{say: fun ext x}: it turns the goal f = g into f x = g x, for an x you know nothing about.

```exercise
id: funext-equal
```

## Inverses

Reverse every arrow of a function and you may get another function, its **inverse**. An inverse g of f undoes f on both sides: g ∘ f = id and f ∘ g = id, where id sends each input to itself.

```widget
type: function-arrows
from: ["1", "2", "3"]
to: [a, b, c]
arrows: ["1 -> a", "2 -> b", "3 -> c"]
caption: "A bijection. Reverse each arrow and every member on the right has exactly one arrow out: that is the inverse."
```

Reversal only works for a bijection. Where two arrows meet, the reversed picture has a member with two arrows out, so it is not a function. Where a member is never reached, the reversed picture has a member with no arrow out.

```widget
type: function-arrows
from: ["1", "2", "3"]
to: [a, b, c]
arrows: ["1 -> a", "2 -> a", "3 -> b"]
caption: Not a bijection. Reversed, a would have two arrows out and c none, so there is no inverse.
```

That is why a bijection has an inverse. Surjective means every y is reached by some x, so g(y) has a value. Injective means that x is the only one, so g(y) has exactly one value. Then g(f(x)) = x and f(g(y)) = y.

For adding three on the integers, the inverse is subtracting three. Each side is an equation between functions, so each starts with `funext n`. After that the goal is about one integer n. Restate it with `show`{say: show} before `omega`, which does not look inside a `fun`.

```exercise
id: shift-inverse
```
