---
id: lean-5-tendsto
title: Limits in Mathlib
track: lean
level: 5
order: 1
concepts: [filters]
summary: The ε-N definition beside Mathlib's Tendsto, and filter_upwards for "eventually".
given: |
  def TendsTo (a : ℕ → ℝ) (L : ℝ) : Prop :=
    ∀ ε > 0, ∃ N : ℕ, ∀ n ≥ N, |a n - L| < ε
exercises:
  - id: after-unfold
    kind: predict
    title: Open the library's definition
    says: The sequence a tends to L, in the library's words. Rewrite it into ε and N.
    statement: "(a : ℕ → ℝ) (L : ℝ) : Filter.Tendsto a Filter.atTop (nhds L)"
    move: rw [Metric.tendsto_atTop]
    options:
      - "a : ℕ → ℝ\nL : ℝ\n⊢ ∀ ε > 0, ∃ N, ∀ n ≥ N, dist (a n) L < ε"
      - "a : ℕ → ℝ\nL : ℝ\n⊢ ∀ ε > 0, ∃ N, ∀ n ≥ N, |a n - L| < ε"
      - "a : ℕ → ℝ\nL : ℝ\n⊢ ∃ N, ∀ ε > 0, ∀ n ≥ N, dist (a n) L < ε"
    solution: "a : ℕ → ℝ\nL : ℝ\n⊢ ∀ ε > 0, ∃ N, ∀ n ≥ N, dist (a n) L < ε"
  - id: the-bridge
    title: Two spellings, one meaning
    mode: typed
    says: The lesson's TendsTo a L and the library's Filter.Tendsto a Filter.atTop (nhds L) say the same.
    statement: "(a : ℕ → ℝ) (L : ℝ) : TendsTo a L ↔ Filter.Tendsto a Filter.atTop (nhds L)"
    forbid: [norm_num, simp, simp_all, simpa, simp_arith, simp_rw, dsimp, decide, trivial, aesop, grind, bound, tauto, solve_by_elim, "rfl'", exact?, apply?, rw?, hint]
    solution: |
      rw [Metric.tendsto_atTop]
      rfl
  - id: one-over
    title: A limit from the library
    mode: typed
    says: The sequence whose term at place n is 1/(n + 1) tends to 0.
    statement: ": TendsTo (fun n => 1 / ((n : ℝ) + 1)) 0"
    given: |
      theorem tendsTo_iff (a : ℕ → ℝ) (L : ℝ) :
          TendsTo a L ↔ Filter.Tendsto a Filter.atTop (nhds L) := by
        rw [Metric.tendsto_atTop]
        rfl
    # The instances the library's theorem needs are reported with it; nothing else is allowed.
    # These lists follow how Mathlib finds instances: after a Mathlib update, npm run check:content says if one changed.
    theorems: [tendsto_one_div_add_atTop_nhds_zero_nat, FloorSemiring.instCharZero, IsScalarTower.nnrat, NNRat.instContinuousSMulOfIsScalarTowerOfRat, NNRat.instContinuousSMulRatReal, Rat.instCharZero]
    solution: |
      rw [tendsTo_iff]
      exact tendsto_one_div_add_atTop_nhds_zero_nat
  - id: only-one
    title: Only one limit, in one line
    mode: typed
    says: If a tends to L and a tends to M, then L = M.
    statement: "(a : ℕ → ℝ) (L M : ℝ) (hL : TendsTo a L) (hM : TendsTo a M) : L = M"
    given: |
      theorem tendsTo_iff (a : ℕ → ℝ) (L : ℝ) :
          TendsTo a L ↔ Filter.Tendsto a Filter.atTop (nhds L) := by
        rw [Metric.tendsto_atTop]
        rfl
    theorems: [tendsto_nhds_unique, EMetricSpace.metrizableSpace, Filter.atTop_neBot, Nat.instStarOrderedRing, StarOrderedRing.toIsOrderedRing, TopologicalSpace.t2Space_of_metrizableSpace, instArchimedeanNat, instIsDirectedOrder, instNonemptyOfInhabited]
    solution: |
      rw [tendsTo_iff] at hL hM
      exact tendsto_nhds_unique hL hM
  - id: squeeze
    title: The squeeze, in one line
    mode: typed
    says: If a and c both tend to L, and a n ≤ b n ≤ c n for every n, then b tends to L.
    statement: "(a b c : ℕ → ℝ) (L : ℝ) (ha : TendsTo a L) (hc : TendsTo c L) (hab : ∀ n, a n ≤ b n) (hbc : ∀ n, b n ≤ c n) : TendsTo b L"
    given: |
      theorem tendsTo_iff (a : ℕ → ℝ) (L : ℝ) :
          TendsTo a L ↔ Filter.Tendsto a Filter.atTop (nhds L) := by
        rw [Metric.tendsto_atTop]
        rfl
    theorems: [tendsto_of_tendsto_of_tendsto_of_le_of_le, instOrderTopologyReal]
    solution: |
      rw [tendsTo_iff] at ha hc ⊢
      exact tendsto_of_tendsto_of_tendsto_of_le_of_le ha hc hab hbc
  - id: library-names
    kind: match
    title: The level, in the library's words
    says: Each sentence is something Level 5 proved. Pair it with the library's statement of it, for sequences a, b, c of real numbers.
    english:
      - A sequence has at most one limit.
      - If a tends to L and b tends to M, then a n + b n tends to L + M.
      - A sequence caught between two with the same limit has that limit too.
      - 1/(n + 1) tends to 0.
    lean:
      - "∀ (a : ℕ → ℝ) (L M : ℝ), Filter.Tendsto a Filter.atTop (nhds L) → Filter.Tendsto a Filter.atTop (nhds M) → L = M"
      - "∀ (a b : ℕ → ℝ) (L M : ℝ), Filter.Tendsto a Filter.atTop (nhds L) → Filter.Tendsto b Filter.atTop (nhds M) → Filter.Tendsto (fun n => a n + b n) Filter.atTop (nhds (L + M))"
      - "∀ (a b c : ℕ → ℝ) (L : ℝ), Filter.Tendsto a Filter.atTop (nhds L) → Filter.Tendsto c Filter.atTop (nhds L) → (∀ n, a n ≤ b n) → (∀ n, b n ≤ c n) → Filter.Tendsto b Filter.atTop (nhds L)"
      - "Filter.Tendsto (fun n : ℕ => 1 / ((n : ℝ) + 1)) Filter.atTop (nhds 0)"
  - id: after-eventually
    kind: predict
    title: What "eventually" says
    says: From some place on, every term has the property p. Open "eventually" into a place and the terms after it.
    statement: "(p : ℕ → Prop) : ∀ᶠ n in Filter.atTop, p n"
    move: rw [Filter.eventually_atTop]
    options:
      - "p : ℕ → Prop\n⊢ ∃ a, ∀ (b : ℕ), a ≤ b → p b"
      - "p : ℕ → Prop\n⊢ ∀ (b : ℕ), ∃ a, a ≤ b → p b"
      - "p : ℕ → Prop\n⊢ ∃ a, ∀ (b : ℕ), b ≤ a → p b"
    solution: "p : ℕ → Prop\n⊢ ∃ a, ∀ (b : ℕ), a ≤ b → p b"
  - id: both-eventually
    title: Eventually this, and eventually that
    mode: typed
    says: If from some place on every term of f is positive, and from some place on every term is less than 1, then from some place on every term is both.
    statement: "(f : ℕ → ℝ) (h1 : ∀ᶠ n in Filter.atTop, 0 < f n) (h2 : ∀ᶠ n in Filter.atTop, f n < 1) : ∀ᶠ n in Filter.atTop, 0 < f n ∧ f n < 1"
    forbid: [simp, simp_all, simpa, aesop, grind, exact?, apply?, rw?, hint, Filter.Eventually.and, "*eventually_and*", "*eventually_atTop*"]
    solution: |
      filter_upwards [h1, h2] with n hn1 hn2
      exact ⟨hn1, hn2⟩
---

Everything in Level 5 so far used the lesson's own definition, `TendsTo`{say: tends to}, with ε and N in plain sight. Mathlib, the library Lean's mathematicians share, has limits too, and every theorem of this level is in it, under another name and in another spelling. This lesson is about reading that spelling, and crossing over to it.

## The library's spelling

Mathlib writes "a tends to L" as

```lean say: Filter dot tends to a, filter dot at top, n h d s L.
Filter.Tendsto a Filter.atTop (nhds L)
```

Read it in three parts:

- `Filter.atTop`{say: filter dot at top} is "as n grows": the places far along the sequence.
- `nhds L`{say: n h d s L}, short for neighbourhoods, is "near L".
- `Filter.Tendsto a … …`{say: filter dot tends to} says: as n grows, a n ends up near L.

The two middle words are **filters**. A filter is a way of saying "eventually", or "close enough", that the library uses for every kind of limit at once: sequences, functions as x goes to a point, x going to infinity. You will not need the general idea here. For a sequence of real numbers, the library has a theorem, `Metric.tendsto_atTop`{say: metric dot tends to at top}, that opens the spelling back into ε and N. It is under Metric because it is stated for any space where points have a distance, and it speaks of that distance.

```exercise
id: after-unfold
```

Almost your definition. The one difference is `dist (a n) L`{say: dist of a n and L}, the distance from a n to L, where the lesson wrote |a n − L|. For real numbers the library defines that distance as |a n − L|, so the two are the same by definition.

## The bridge

So the two say the same, and Lean can prove it. After the rewrite, the two sides differ only by that definition of distance. `rfl`{say: r f l} closes the goal. In *Sets are predicates* it proved an ↔ whose two sides were the same proposition written two ways. Here too, once the definitions are opened, `TendsTo` and `dist` included, the two sides are the same statement, and `rfl` opens them itself. Nothing about the real numbers has to be computed.

```exercise
id: the-bridge
```

From here on the lesson carries this under the name `tendsTo_iff`{say: tends to iff}. Rewriting with it turns a goal or a fact about `TendsTo` into the library's spelling:

```widget
type: proof-state
state: |
  a b c : ℕ → ℝ
  L : ℝ
  ha : TendsTo a L
  hc : TendsTo c L
  hab : ∀ (n : ℕ), a n ≤ b n
  hbc : ∀ (n : ℕ), b n ≤ c n
  ⊢ TendsTo b L
caption: "The squeeze theorem, stated as in the lesson of that name."
```

After `rw [tendsTo_iff] at ha hc ⊢`{say: rewrite tends to iff at h a, h c and the goal}:

```widget
type: proof-state
state: |
  a b c : ℕ → ℝ
  L : ℝ
  ha : Filter.Tendsto a Filter.atTop (nhds L)
  hc : Filter.Tendsto c Filter.atTop (nhds L)
  hab : ∀ (n : ℕ), a n ≤ b n
  hbc : ∀ (n : ℕ), b n ≤ c n
  ⊢ Filter.Tendsto b Filter.atTop (nhds L)
caption: "The same state in the library's spelling. Now the library's theorems apply."
```

## The level's theorems, by name

Every limit you proved by hand is in the library. Over the bridge, each is one line.

In *Proving a limit* you found an N for 1/(n + 1) and proved it tends to 0. The library calls that fact `tendsto_one_div_add_atTop_nhds_zero_nat`{say: tends to, one div add, at top, n h d s zero, nat}. The name is long, but it is the statement read aloud: tends to; one div add, which is 1 / (n + 1); at the top; near zero; for natural numbers n. Rewrite the goal over the bridge and give that name.

```exercise
id: one-over
```

In *Only one limit* you proved that a sequence has at most one limit, with ε/2 and two N's. The library's name is `tendsto_nhds_unique`{say: tends to n h d s unique}. It takes the two facts, a tends to L and a tends to M, both in the library's spelling, and gives L = M. This time it is the facts that go over the bridge, so rewrite `at hL hM`{say: at h L, h M}.

```exercise
id: only-one
```

The squeeze theorem is `tendsto_of_tendsto_of_tendsto_of_le_of_le`{say: tends to of tends to of tends to of l e of l e}. Its name says what it gives, and then, after each "of", what it needs, in order: a tends to L, c tends to L, a ≤ b, b ≤ c. For two sequences the library's a ≤ b means a n ≤ b n for every n, which is exactly `hab`{say: h a b}. Put the facts and the goal over the bridge, as in the picture above, and give it all four.

```exercise
id: squeeze
```

The library also has the sum, as `Filter.Tendsto.add`{say: filter dot tends to dot add}, and the theorem of *Bounded and monotone*, as `tendsto_atTop_ciSup`{say: tends to at top c i sup}, which says an increasing sequence with an upper bound tends to its least upper bound. The names are worth reading even when you do not use them.

```exercise
id: library-names
```

## Eventually

A limit is about what happens from some place on. That phrase came up in every lesson of this level: from N on, every term is within ε. The library has its own spelling for it:

```lean say: For all n eventually, in filter dot at top, p n.
∀ᶠ n in Filter.atTop, p n
```

Read it as "for all n far enough along, p n", or "eventually, p n". The small f, for filter, says the "for all" is taken along the filter named after `in`: with `Filter.atTop`{say: filter dot at top}, it counts only from some place on. The theorem `Filter.eventually_atTop`{say: filter dot eventually at top} opens it into the form you know.

```exercise
id: after-eventually
```

So "eventually" is exactly the ∃ N, ∀ n ≥ N of the definition, with the letters a and b where you would write N and n. (Lean writes a ≤ b, which is b ≥ a read from the other side.)

The reason to have a word for it is what it saves. Suppose two facts each hold eventually, from different places on. Then both hold from the larger of the two places. You did that by hand in *Sums and products of limits*, with `max N K` and `le_of_max_le_left`. The move **filter_upwards** does it for you: `filter_upwards [h1, h2] with n hn1 hn2`{say: filter upwards, h 1 and h 2, with n, h n 1, h n 2} takes the eventual facts h1 and h2, and leaves the goal for one n, with hn1 and hn2 saying that both facts hold at that n. No place is named, and no max.

```exercise
id: both-eventually
```

All the bookkeeping about where the facts start is gone. What is left is the part that was ever about the terms.

## What you used

- `Filter.Tendsto a Filter.atTop (nhds L)`{say: filter dot tends to a, filter dot at top, n h d s L} is the library's "a tends to L". `Metric.tendsto_atTop`{say: metric dot tends to at top} opens it into ε and N, with `dist (a n) L`{say: dist of a n and L} for |a n − L|.
- The bridge: `TendsTo a L ↔ Filter.Tendsto a Filter.atTop (nhds L)`{say: tends to a L if and only if filter dot tends to a, filter dot at top, n h d s L}, by that rewrite and `rfl`.
- Over the bridge, the level's theorems are one line each: `tendsto_nhds_unique`{say: tends to n h d s unique}, `tendsto_of_tendsto_of_tendsto_of_le_of_le`{say: tends to of tends to of tends to of l e of l e}, `Filter.Tendsto.add`{say: filter dot tends to dot add}, `tendsto_atTop_ciSup`{say: tends to at top c i sup}.
- `∀ᶠ n in Filter.atTop, p n`{say: eventually p n} is "from some place on, p n". `filter_upwards [h1, h2] with n hn1 hn2`{say: filter upwards, h 1 and h 2, with n, h n 1, h n 2} combines eventual facts without naming the place.
