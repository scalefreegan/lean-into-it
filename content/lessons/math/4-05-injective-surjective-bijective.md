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
      - If f a = f b, then a = b.
      - If a = b, then f a = f b.
      - Every y has some x with f x = y.
      - f x ≠ x for every x.
    solution: If f a = f b, then a = b.
    why: "Injective means no two inputs share an output: if two inputs give the same value, they were the same input. The second option holds for every function, since equal inputs always give equal values; it is the converse, and it says nothing."
  - id: halve-injective
    kind: truefalse
    title: Is halving injective?
    says: "Let f send n to n / 2, rounded down. For all a and b, if f a = f b then a = b."
    statement: "(a b : ℕ) : a / 2 = b / 2 → a = b"
    truth: false
    why: "0 / 2 and 1 / 2 are both 0, rounded down, yet 0 ≠ 1. Two arrows meet at 0, so halving is not injective. One pair is enough to break a \"for all\"."
    counterexample: "0, 1"
  - id: intro-injective
    kind: predict
    title: What intro leaves
    says: Adding one is injective.
    statement: ": Function.Injective (fun n : ℕ => n + 1)"
    move: intro a b h
    options:
      - "a b : ℕ\nh : a + 1 = b + 1\n⊢ a = b"
      - "a b : ℕ\nh : a = b\n⊢ a + 1 = b + 1"
      - "a b : ℕ\n⊢ a + 1 = b + 1 → a = b"
    solution: "a b : ℕ\nh : a + 1 = b + 1\n⊢ a = b"
  - id: succ-injective
    title: Adding one is injective
    mode: typed
    says: If a + 1 = b + 1, then a = b.
    statement: ": Function.Injective (fun n : ℕ => n + 1)"
    forbid: &ops ["*jective*", norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, tauto_set, solve_by_elim, observe, exact?, apply?, rw?, hint, inter_subset_left, inter_subset_right, subset_union_left, subset_union_right, inter_comm, union_comm, inter_subset_inter, union_subset_union, diff_subset, compl_union, compl_inter, inter_compl_self, compl_inter_self, subset_compl_compl, compl_compl, inf_le_left, inf_le_right, le_sup_left, le_sup_right, inf_comm, sup_comm, and_comm, or_comm, And.comm, Or.comm, And.symm, Or.symm, And.swap, Or.swap, not_or, compl_sup, disjoint_compl_right, inter_union_distrib_left, subset_inter, union_subset, le_inf, sup_le, le_of_eq, inf_compl_eq_bot, inf_compl_self, compl_inf, inf_compl_le_bot, mem_union_left, mem_union_right, mem_of_mem_inter_left, mem_of_mem_inter_right, push_neg, push, order, inf_le_of_left_le, le_sup_of_le_left, subset_union_of_subset_left, isCompl_compl, disjoint_compl_left, disjoint_iff, compl_sup_distrib, compl_subset_compl, compl_le_compl, subset_inter_iff, union_subset_iff, aesop_graph, aesop_graph_nonterminal, aesop_mat, aesop_cat_nonterminal, simp_intro, simp_wf, measurability, continuity, cfc_tac, cfc_zero_tac, decreasing_tactic, decreasing_trivial, get_elem_tactic, get_elem_tactic_extensible, ac_nf, ac_rfl, closedness, compactness, nofun, restrict_tac, mfld_set_tac, sep_subset, sup_le_iff, le_inf_iff, and_not_self, sdiff_self, or_imp, itauto, lia, cutsat, grobner, grind_order, grind_linarith, comm, symm_of, diff_self, and_not_self_iff, inf_compl_eq_bot', le_hnot_inf_hnot, membership, arith_mult, basify, apply_assumption, apply_rules, gcongr, mono, vcgen, comm_of, Symm, Symmetric, symm_op, inf_himp_le, sup_himp_distrib, and_self, or_self, inter_self, union_self, inf_idem, sup_idem, antisymm, le_antisymm, ge_antisymm, subset_antisymm, eq_of_subset_of_subset, and_or_left, and_or_right, or_and_left, or_and_right, inf_sup_left, inf_sup_right, sup_inf_left, sup_inf_right, inter_union_distrib_right, union_inter_distrib_left, union_inter_distrib_right, diff_eq, inter_distrib_left, inter_distrib_right, union_distrib_left, union_distrib_right, calc, Trans, image_subset, image_mono, image_union, image_inter_subset, image_preimage_subset, subset_preimage_image, preimage_inter, preimage_union, preimage_compl, preimage_mono, mem_image_of_mem, mem_image, mem_preimage, monotone_image, image_preimage_eq, preimage_image_eq, linarith, nlinarith, positivity, Function.Injective.comp, Function.Surjective.comp, add_left_injective, add_right_injective, add_left_surjective, add_right_surjective, add_left_bijective, add_right_bijective, AddGroup.addRight_bijective, AddGroup.addLeft_bijective, mul_right_injective, mul_left_injective, mul_right_injective₀, mul_left_injective₀, Nat.succ_injective, Nat.succ.inj, Nat.succ_inj, Nat.add_right_cancel, Nat.add_left_cancel, add_right_cancel, add_left_cancel, add_left_inj, add_right_inj, Nat.eq_of_mul_eq_mul_left, Nat.mul_left_cancel, mul_left_cancel₀, Nat.two_mul_ne_two_mul_add_one, Function.Injective.eq_iff, Equiv.addRight, Equiv.addLeft, Equiv.injective, Equiv.surjective, Equiv.bijective, Function.bijective_iff_has_inverse, Function.bijective_iff_existsUnique, add_one_inj, Nat.succ_inj, mul_right_inj', mul_left_inj', mul_right_inj, mul_left_inj, sub_add_cancel, add_sub_cancel, Int.sub_add_cancel, add_left_surjective, add_right_surjective, Function.injective_id, Function.surjective_id, Function.bijective_id, Nat.even_or_odd, Nat.not_even_one, Nat.even_mul]
    theorems: &arith ["Nat.*", "Int.*", "Lean.Omega.*", "Mathlib.Tactic.*", "Mathlib.Meta.*", le_of_le_of_eq, of_decide_eq_true, Exists.elim]
    solution: |
      intro a b h
      have h' : a + 1 = b + 1 := h
      omega
  - id: double-injective
    title: Doubling is injective
    mode: typed
    says: If 2a = 2b, then a = b.
    statement: ": Function.Injective (fun n : ℕ => 2 * n)"
    forbid: *ops
    theorems: *arith
    solution: |
      intro a b h
      have h' : 2 * a = 2 * b := h
      omega
  - id: read-surjective
    kind: read
    title: What surjective says
    statement: "(f : ℕ → ℕ) : Function.Surjective f"
    options:
      - Every y has some x with f x = y.
      - Every x has some y with f x = y.
      - If f a = f b, then a = b.
      - Some y has an x with f x = y.
    solution: Every y has some x with f x = y.
    why: "Surjective means every possible output is hit. The second option holds for every function, since f x is always some value; the order of \"every\" and \"some\" is the whole difference."
  - id: succ-surjective-nat
    kind: truefalse
    title: Is adding one onto ℕ?
    says: "Every natural number y is n + 1 for some natural number n."
    statement: "(y : ℕ) : ∃ n : ℕ, n + 1 = y"
    truth: false
    why: "n + 1 is at least 1 for every natural number n, so 0 is never reached. On the integers the same function is surjective, since there y − 1 always exists."
    counterexample: "0"
  - id: shift-surjective
    title: Adding one is onto ℤ
    mode: typed
    says: Every integer y is n + 1 for some integer n.
    statement: ": Function.Surjective (fun n : ℤ => n + 1)"
    forbid: *ops
    theorems: *arith
    solution: |
      intro y
      use y - 1
      have h : y - 1 + 1 = y := by omega
      exact h
  - id: double-not-surjective
    title: Doubling misses 1
    mode: typed
    says: Doubling is not surjective on ℕ.
    statement: ": ¬ Function.Surjective (fun n : ℕ => 2 * n)"
    forbid: *ops
    theorems: *arith
    solution: |
      intro h
      obtain ⟨n, hn⟩ := h 1
      have h' : 2 * n = 1 := hn
      omega
  - id: read-bijective
    kind: read
    title: What bijective says
    statement: "(f : ℕ → ℕ) : Function.Bijective f"
    options:
      - f is injective and f is surjective.
      - f is injective or f is surjective.
      - Every x has exactly one y with f x = y.
      - f is surjective, and f x ≠ x for every x.
    solution: f is injective and f is surjective.
    why: "Lean's definition is the pair: injective and surjective. The third option holds for every function. Pairing each output with exactly one input is what the two together give."
  - id: shift-bijective
    title: Adding three is bijective
    mode: typed
    says: Adding three is a bijection from ℤ to ℤ.
    statement: ": Function.Bijective (fun n : ℤ => n + 3)"
    forbid: *ops
    theorems: *arith
    solution: |
      constructor
      · intro a b h
        have h' : a + 3 = b + 3 := h
        omega
      · intro y
        use y - 3
        have h : y - 3 + 3 = y := by omega
        exact h
---

A function f from one set to another sends each input to one output. Two questions about it come up again and again. Do two inputs ever share an output? Is every output reached? A function where no two inputs share an output is **injective**; one where every output is reached is **surjective**; one that is both is **bijective**.

```widget
type: function-arrows
from: ["1", "2", "3"]
to: [a, b, c]
arrows: ["1 -> a", "2 -> a", "3 -> b"]
caption: Two arrows meet at a, and nothing reaches c. Select a member on the left, then a new target, to make every arrow land somewhere different.
```

## Injective: no two inputs share an output

On paper: f is injective when f(a) = f(b) only if a = b. In Lean, `Function.Injective f`{say: function dot injective f} says exactly that: for all a and b, if f a = f b then a = b. On a diagram, no two arrows meet.

```widget
type: function-arrows
from: ["1", "2", "3"]
to: [a, b, c, d]
arrows: ["1 -> a", "2 -> b", "3 -> d"]
show: injective
caption: Injective. No two arrows meet, though c is still missed. Aim 3 at a and watch it fail.
```

```exercise
id: read-injective
```

To show a function is **not** injective, one collision is enough: two different inputs with the same output.

```exercise
id: halve-injective
```

To show a function **is** injective, the statement is a "for all … if … then", so the moves of *If, then* and *For all* apply: `intro a b h`{say: intro a, b, h} takes two inputs and the fact that their outputs agree, and leaves the goal a = b.

```exercise
id: intro-injective
```

The goals panel shows h as a + 1 = b + 1, but underneath Lean still holds it as the function applied to a, `(fun n => n + 1) a`{say: fun n to n plus 1, applied to a}, and `omega`{say: omega} does not look inside a `fun`{say: fun}: try it and it fails. So say it plainly first: `have h' : a + 1 = b + 1 := h`{say: have h prime, a plus 1 equals b plus 1, from h}. Lean accepts h for it, since applying the function is only a matter of reading it out. Then `omega`{say: omega} finishes the arithmetic.

```exercise
id: succ-injective
```

```exercise
id: double-injective
```

## Surjective: every output is hit

On paper: f is surjective when every y in the target is f(x) for some x. In Lean, `Function.Surjective f`{say: function dot surjective f} says: for every y, there is an x with f x = y. On a diagram, every member on the right has an arrow into it.

```widget
type: function-arrows
from: ["1", "2", "3", "4"]
to: [a, b, c]
arrows: ["1 -> a", "2 -> b", "3 -> c", "4 -> c"]
show: surjective
caption: Surjective. Every member on the right is reached, though 3 and 4 share c. Aim 2 at a and watch b be missed.
```

```exercise
id: read-surjective
```

Whether a function is surjective depends on the target as much as on the rule. Adding one misses 0 among the natural numbers, but among the integers nothing is missed.

```exercise
id: succ-surjective-nat
```

To prove a function surjective, take any y with `intro y`{say: intro y}, then name the input that reaches it with `use`{say: use}, as for any "there exists". What is left is the arithmetic that this input really does land on y. Here too the goal holds the function applied to y − 1, so `omega`{say: omega} alone fails, even inside `exact ⟨y - 1, by omega⟩`{say: exact, in angle brackets y minus 1, by omega}; say it plainly with `have`{say: have}, as before.

```exercise
id: shift-surjective
```

To prove a function is **not** surjective, assume it is and find the output nobody reaches. The assumption h says every y is reached; `h 1`{say: h 1} is what it says about 1, and taking that apart gives an n with 2n = 1, which no natural number satisfies.

```exercise
id: double-not-surjective
```

## Bijective: both

A **bijective** function is injective and surjective: no two arrows meet and nothing is missed, so every output is reached by exactly one input. Graphs show the same thing for functions on numbers. A horizontal line meets the graph of a bijection from the reals to the reals exactly once, wherever it is drawn.

```widget
type: plot
functions: ["x + 3", "x^2"]
x: [-4, 4]
y: [-2, 8]
caption: The line y = x + 3 meets each height once. The parabola meets some heights twice, like 4 at x = −2 and x = 2, and misses every height below 0.
```

```exercise
id: read-bijective
```

In Lean `Function.Bijective f`{say: function dot bijective f} is the pair of the two, so `constructor`{say: constructor} splits it into a proof that f is injective and a proof that f is surjective, each done as above.

```exercise
id: shift-bijective
```

A bijection pairs the two sides off exactly, so it can be run backwards: from each output, the one input that reached it. That backward function, and what happens when functions are chained, is the next lesson.
