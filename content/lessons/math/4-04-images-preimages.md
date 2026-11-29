---
id: math-4-images-preimages
title: Images and preimages
track: math
level: 4
order: 4
concepts: [images-preimages]
summary: Where a function sends a set, and where a set came from, and why the preimage behaves better.
exercises:
  - id: read-image
    kind: read
    title: What the image says
    statement: "(f : ℕ → ℕ) (A : Set ℕ) (y : ℕ) : y ∈ f '' A"
    options:
      - Some x in A has f x = y.
      - y is in A.
      - f y is in A.
      - Every x in A has f x = y.
    solution: Some x in A has f x = y.
    why: The image of A is everything f reaches from A. To be in it, y must be reached by some member of A, which is a "there exists". Lean's definition says exactly that.
  - id: read-preimage
    kind: read
    title: What the preimage says
    statement: "(f : ℕ → ℕ) (B : Set ℕ) (x : ℕ) : x ∈ f ⁻¹' B"
    options:
      - f x is in B.
      - x is in B.
      - Some y in B has f y = x.
      - f has an inverse, and it sends x into B.
    solution: f x is in B.
    why: The preimage of B is everything f sends into B. To be in it, x must land in B. No inverse function is involved; the notation only borrows the symbol.
  - id: into-image
    title: A value is in the image
    mode: typed
    says: If x is in A, then f x is in the image of A.
    statement: "(f : ℕ → ℕ) (A : Set ℕ) (x : ℕ) (hx : x ∈ A) : f x ∈ f '' A"
    forbid: &ops [norm_num, simp, simp_all, simpa, dsimp, decide, trivial, aesop, aesop_cat, cat_disch, grind, bound, tauto, tauto_set, solve_by_elim, observe, exact?, apply?, rw?, hint, inter_subset_left, inter_subset_right, subset_union_left, subset_union_right, inter_comm, union_comm, inter_subset_inter, union_subset_union, diff_subset, compl_union, compl_inter, inter_compl_self, compl_inter_self, subset_compl_compl, compl_compl, inf_le_left, inf_le_right, le_sup_left, le_sup_right, inf_comm, sup_comm, and_comm, or_comm, And.comm, Or.comm, And.symm, Or.symm, And.swap, Or.swap, not_or, compl_sup, disjoint_compl_right, inter_union_distrib_left, subset_inter, union_subset, le_inf, sup_le, le_of_eq, inf_compl_eq_bot, inf_compl_self, compl_inf, inf_compl_le_bot, mem_union_left, mem_union_right, mem_of_mem_inter_left, mem_of_mem_inter_right, push_neg, push, order, inf_le_of_left_le, le_sup_of_le_left, subset_union_of_subset_left, isCompl_compl, disjoint_compl_left, disjoint_iff, compl_sup_distrib, compl_subset_compl, compl_le_compl, subset_inter_iff, union_subset_iff, aesop_graph, aesop_graph_nonterminal, aesop_mat, aesop_cat_nonterminal, simp_intro, simp_wf, measurability, continuity, cfc_tac, cfc_zero_tac, decreasing_tactic, decreasing_trivial, get_elem_tactic, get_elem_tactic_extensible, ac_nf, ac_rfl, closedness, compactness, nofun, restrict_tac, mfld_set_tac, sep_subset, sup_le_iff, le_inf_iff, and_not_self, sdiff_self, or_imp, itauto, lia, cutsat, grobner, grind_order, grind_linarith, comm, symm_of, diff_self, and_not_self_iff, inf_compl_eq_bot', le_hnot_inf_hnot, membership, arith_mult, basify, apply_assumption, apply_rules, gcongr, mono, vcgen, comm_of, Symm, Symmetric, symm_op, inf_himp_le, sup_himp_distrib, and_self, or_self, inter_self, union_self, inf_idem, sup_idem, antisymm, le_antisymm, ge_antisymm, subset_antisymm, eq_of_subset_of_subset, and_or_left, and_or_right, or_and_left, or_and_right, inf_sup_left, inf_sup_right, sup_inf_left, sup_inf_right, inter_union_distrib_right, union_inter_distrib_left, union_inter_distrib_right, diff_eq, inter_distrib_left, inter_distrib_right, union_distrib_left, union_distrib_right, calc, Trans, image_subset, image_mono, image_union, image_inter_subset, image_preimage_subset, subset_preimage_image, preimage_inter, preimage_union, preimage_compl, preimage_mono, mem_image_of_mem, mem_image, mem_preimage, monotone_image, image_preimage_eq, preimage_image_eq]
    theorems: [Set.ext]
    solution: |
      exact ⟨x, hx, rfl⟩
  - id: image-mono
    title: The image of a subset
    mode: typed
    says: If A is a subset of B, then the image of A is a subset of the image of B.
    statement: "(f : ℕ → ℕ) (A B : Set ℕ) (hAB : A ⊆ B) : f '' A ⊆ f '' B"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      rintro y ⟨x, hx, rfl⟩
      exact ⟨x, hAB hx, rfl⟩
  - id: preimage-inter
    title: The preimage of an intersection
    mode: typed
    says: The preimage of B ∩ C is the intersection of the preimages of B and of C.
    statement: "(f : ℕ → ℕ) (B C : Set ℕ) : f ⁻¹' (B ∩ C) = f ⁻¹' B ∩ f ⁻¹' C"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      ext x
      exact Iff.rfl
  - id: preimage-compl
    title: The preimage of a complement
    mode: typed
    says: The preimage of the complement of B is the complement of the preimage of B.
    statement: "(f : ℕ → ℕ) (B : Set ℕ) : f ⁻¹' Bᶜ = (f ⁻¹' B)ᶜ"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      ext x
      exact Iff.rfl
  - id: image-union
    title: The image of a union
    mode: typed
    says: The image of A ∪ B is the union of the images of A and of B.
    statement: "(f : ℕ → ℕ) (A B : Set ℕ) : f '' (A ∪ B) = f '' A ∪ f '' B"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      ext y
      constructor
      · rintro ⟨x, hx | hx, rfl⟩
        · left
          exact ⟨x, hx, rfl⟩
        · right
          exact ⟨x, hx, rfl⟩
      · rintro (⟨x, hx, rfl⟩ | ⟨x, hx, rfl⟩)
        · exact ⟨x, Or.inl hx, rfl⟩
        · exact ⟨x, Or.inr hx, rfl⟩
  - id: image-inter
    title: The image of an intersection, one way
    mode: typed
    says: The image of A ∩ B is a subset of the intersection of the images of A and of B.
    statement: "(f : ℕ → ℕ) (A B : Set ℕ) : f '' (A ∩ B) ⊆ f '' A ∩ f '' B"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      rintro y ⟨x, ⟨ha, hb⟩, rfl⟩
      exact ⟨⟨x, ha, rfl⟩, ⟨x, hb, rfl⟩⟩
  - id: image-inter-back
    kind: truefalse
    title: And the other way?
    says: "Let f send m to m / 2, rounded down. Every number in both the image of {0} and the image of {1} is in the image of {0} ∩ {1}."
    statement: "(n : ℕ) : n ∈ (fun m : ℕ => m / 2) '' {0} ∩ (fun m : ℕ => m / 2) '' {1} → n ∈ (fun m : ℕ => m / 2) '' ({0} ∩ {1})"
    truth: false
    why: "f sends both 0 and 1 to 0, so 0 is in the image of {0} and in the image of {1}. But {0} ∩ {1} is empty, and the image of the empty set is empty. Two different members can land on the same value: that is the whole of the trouble."
    counterexample: "0"
  - id: back-and-forth
    title: There and back
    mode: typed
    says: The image of the preimage of B is a subset of B.
    statement: "(f : ℕ → ℕ) (B : Set ℕ) : f '' (f ⁻¹' B) ⊆ B"
    forbid: *ops
    theorems: [Set.ext]
    solution: |
      rintro y ⟨x, hx, rfl⟩
      exact hx
---

A function f takes each member of one set to a member of another. This lesson moves whole sets along it: forward, to the **image** of a set, everything f reaches from it; and back, to the **preimage** of a set, everything f sends into it. Each is defined by membership, so each proof is again a member chased from one set into another.

## The image: where a set goes

The **image** of A under f, written f(A) on paper and `f '' A`{say: f image of A} in Lean, is the set of values f takes on A: y ∈ f(A) means that y = f x for **some** x in A.

```widget
type: function-arrows
from: ["1", "2", "3", "4"]
to: [a, b, c, d]
arrows: ["1 -> a", "2 -> a", "3 -> b", "4 -> c"]
image: ["1", "2", "3"]
caption: Change the set on the left and watch where it goes. Two members can land on one value, and some values are reached by nothing.
```

```exercise
id: read-image
```

Membership in an image is a "there exists", so the moves of *There exists* apply. To prove f x ∈ f(A) you give the witness x and its two facts at once: `exact ⟨x, hx, rfl⟩`{say: exact, in angle brackets x, h x, r f l}. Here `hx`{say: h x} says x is in A, and `rfl`{say: r f l} says that f x = f x.

```exercise
id: into-image
```

To use a fact y ∈ f(A), take it apart: `obtain ⟨x, hx, hxy⟩ := hy`{say: obtain, in angle brackets x, h x, h x y, from h y} gives the member x, the fact x ∈ A and the equation f x = y. One shortcut is new. Writing `rfl`{say: r f l} in place of a name for the equation, as in `rintro y ⟨x, hx, rfl⟩`{say: R intro y, and in angle brackets x, h x, r f l}, does more than name it: it replaces y by f x everywhere, so y is gone and the goal is about f x.

```exercise
id: image-mono
```

## The preimage: where a set came from

The **preimage** of B under f, written f⁻¹(B) on paper and `f ⁻¹' B`{say: f preimage of B} in Lean, is the set of everything f sends into B: x ∈ f⁻¹(B) means f x ∈ B.

```widget
type: function-arrows
from: ["1", "2", "3", "4"]
to: [a, b, c, d]
arrows: ["1 -> a", "2 -> a", "3 -> b", "4 -> c"]
preimage: [a, d]
edit: false
caption: The preimage of {a, d} is {1, 2}. Nothing lands on d, so d adds nothing.
```

```exercise
id: read-preimage
```

The symbol is borrowed from inverse functions, but no inverse is needed. Every function has preimages, even one that sends two members to the same place.

## Why the preimage behaves better

Membership in a preimage is a plain statement about f x, with no "there exists" in it. So the preimage passes straight through ∩, ∪ and ᶜ. For an intersection: x ∈ f⁻¹(B ∩ C) means f x ∈ B ∩ C, which means f x ∈ B and f x ∈ C, which is exactly what x ∈ f⁻¹(B) ∩ f⁻¹(C) means. The two sides are the same statement by definition, so after `ext x`{say: e x t x}, `exact Iff.rfl`{say: exact iff dot r f l} closes it, as A \ B = A ∩ Bᶜ did in *Proving two sets equal*.

```exercise
id: preimage-inter
```

```exercise
id: preimage-compl
```

The image passes through a union too, but now it takes a proof: the "there exists" has to be taken apart on one side and built again on the other.

```exercise
id: image-union
```

## Where the image fails

Through an intersection, the image goes only one way. A member of A ∩ B lands in f(A) and in f(B), so f(A ∩ B) ⊆ f(A) ∩ f(B).

```exercise
id: image-inter
```

The other way can fail, and the reason is two members landing on one value. Here A = {1} and B = {2} share nothing, yet both go to a.

```widget
type: function-arrows
from: ["1", "2", "3"]
to: [a, b]
arrows: ["1 -> a", "2 -> a", "3 -> b"]
image: ["1"]
edit: false
caption: "f({1}) = {a}, and 2 goes to a as well, so f({2}) = {a}: a is in both images. But {1} ∩ {2} is empty, and so is its image."
```

```exercise
id: image-inter-back
```

This is what the preimage never suffers. A preimage asks one question about one member, "where does x land?", and so it keeps every connective. An image asks "does anything land here?", a "there exists", and two members answering for each other is how an intersection is lost. A function that never sends two members to one value, an **injective** one, has no such trouble: that is the next lesson.

## There and back

Go back along f and forward again, and you stay inside where you began. If you take the member apart with `obtain` rather than `rfl`{say: r f l}, note that hx says x ∈ f⁻¹(B), which is f x ∈ B only by definition: `have h : f x ∈ B := hx`{say: have h, f x in B, from h x} writes it out, and then the equation can rewrite it.

```exercise
id: back-and-forth
```

## What you used

- y ∈ f(A), `f '' A`{say: f image of A} in Lean, means y = f x for some x ∈ A: a "there exists". Prove it with `exact ⟨x, hx, rfl⟩`{say: exact, in angle brackets x, h x, r f l}.
- x ∈ f⁻¹(B), `f ⁻¹' B`{say: f preimage of B} in Lean, means f x ∈ B: no "there exists".
- `rintro y ⟨x, hx, rfl⟩`{say: R intro y, and in angle brackets x, h x, r f l} takes a member of an image apart and puts f x in place of y.
- The preimage keeps ∩, ∪ and ᶜ by definition. The image keeps ∪ and ⊆, but not ∩.
