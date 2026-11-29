---
id: math-4-injective-surjective
title: Injective, surjective, bijective
track: math
level: 4
order: 5
concepts: [injective-surjective]
summary: No two inputs share an output; every output is hit; both. Read off arrows, then proved.
exercises:
  - id: read-injective
    kind: read
    title: What injective says
    statement: "(f : ℕ → ℕ) : Function.Injective f"
    options:
      - If f x = f y, then x = y.
      - If x ≠ y, then f x ≠ f y.
      - No two inputs map to the same output.
      - Every output is mapped to by some input.
    solution: If f x = f y, then x = y.
    why: Injective means no collisions. Different inputs land on different outputs.
  - id: read-surjective
    kind: read
    title: What surjective says
    statement: "(f : ℕ → ℕ) : Function.Surjective f"
    options:
      - Every output is mapped to by some input.
      - If x is in the domain, then f x is in the codomain.
      - No two inputs map to the same output.
      - There is an inverse function.
    solution: Every output is mapped to by some input.
    why: Surjective means onto—f reaches every member of its codomain. For every y, there exists some x with f x = y.
  - id: read-bijective
    kind: read
    title: What bijective says
    statement: "(f : ℕ → ℕ) : Function.Bijective f"
    options:
      - f is both injective and surjective.
      - f is invertible.
      - No two inputs share an output, and every output is hit.
      - All of the above.
    solution: All of the above.
    why: Bijective combines the two properties. That is precisely what invertible means.
  - id: bij-double-or-not
    kind: truefalse
    title: Is doubling bijective?
    says: Let f send each natural number to its double. Is f bijective on all natural numbers?
    statement: "(x : ℕ) : (fun n => 2 * n) x = x"
    truth: false
    counterexample: "1"
    why: Doubling is injective but not surjective onto all naturals. One is never reached.
  - id: compose-inj
    title: Injections compose to injections
    mode: typed
    says: If f and g are both injective, then g ∘ f is injective.
    statement: "(α β γ : Type) (f : α → β) (g : β → γ) (hf : Function.Injective f) (hg : Function.Injective g) : Function.Injective (g ∘ f)"
    forbid: []
    theorems: []
    solution: |
      intro x y h
      exact hf (hg h)
  - id: compose-sur
    title: Surjections compose to surjections
    mode: typed
    says: If f and g are both surjective, then g ∘ f is surjective.
    statement: "(α β γ : Type) (f : α → β) (g : β → γ) (hf : Function.Surjective f) (hg : Function.Surjective g) : Function.Surjective (g ∘ f)"
    forbid: []
    theorems: []
    solution: |
      intro z
      obtain ⟨y, hy⟩ := hg z
      obtain ⟨x, hx⟩ := hf y
      exact ⟨x, by unfold Function.comp; rw [hx, hy]⟩
---

A function f is **injective** if no two inputs map to the same output: different inputs always land on different values. It is **surjective** if every output is hit: f reaches every member of its codomain. When both hold, f is **bijective**—a perfect one-to-one pairing between domain and codomain.

```widget
type: function-arrows
from: [a, b, c]
to: ["1", "2", "3"]
arrows: ["a -> 1", "b -> 2", "c -> 3"]
caption: A bijective function. Each arrow hits a different target, and every target is hit.
```

## Injective: no collisions

An **injective** function is one-to-one. If f(x) = f(y), then x = y. Visually, no two arrows from the domain point to the same value in the codomain.

```widget
type: function-arrows
from: [a, b, c]
to: ["1", "2", "3"]
arrows: ["a -> 1", "b -> 2", "c -> 2"]
show: injective
caption: Not injective. Both b and c map to 2. Click an arrow to re-aim it.
```

```exercise
id: read-injective
```

## Surjective: onto

A **surjective** function is onto: every member of the codomain is f(x) for some x. In other words, the image of f is the whole codomain. Visually, every value in the codomain has at least one arrow pointing to it.

```widget
type: function-arrows
from: [a, b, c]
to: ["1", "2", "3"]
arrows: ["a -> 1", "b -> 2", "c -> 2"]
show: surjective
caption: Not surjective. The value 3 has no arrow into it. Re-aim an arrow.
```

```exercise
id: read-surjective
```

## Bijective: both

A **bijective** function is both injective and surjective. Each input maps to a unique output, and each output is the image of exactly one input.

```widget
type: function-arrows
from: [a, b, c]
to: ["1", "2", "3"]
arrows: ["a -> 1", "b -> 2", "c -> 3"]
show: both
caption: Bijective. Each arrow is unique, and every target is hit.
```

```exercise
id: read-bijective
```

```exercise
id: bij-double-or-not
```

## Composition

When you chain two functions, what happens to injectivity and surjectivity?

**Injections compose.** If f is injective and g is injective, then g ∘ f is injective. The proof: suppose (g ∘ f)(x) = (g ∘ f)(y). Then g(f(x)) = g(f(y)). Since g is injective, f(x) = f(y). Since f is injective, x = y.

```exercise
id: compose-inj
```

**Surjections compose.** If f is surjective and g is surjective, then g ∘ f is surjective. The proof: for any z, we need an x with (g ∘ f)(x) = z. Use surjectivity of g to find y with g(y) = z. Use surjectivity of f to find x with f(x) = y. Then (g ∘ f)(x) = z.

```exercise
id: compose-sur
```

Bijective functions are precisely the ones that have inverses. The next lesson explores composition and inverses more.
