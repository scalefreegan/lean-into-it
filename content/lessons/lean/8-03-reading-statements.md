---
id: lean-8-reading-statements
title: Reading a statement you cannot yet prove
track: lean
level: 8
order: 3
concepts: [reading-statements]
summary: Every hypothesis and every definition a statement rests on, and the ways a statement can say less than its title.
exercises:
  - id: what-it-unfolds-to
    title: What Mathlib means by Fermat's Last Theorem
    mode: typed
    says: Mathlib's statement of Fermat's Last Theorem is the same statement as the one written out in full.
    statement: ": FermatLastTheorem ↔ ∀ n ≥ 3, ∀ a b c : ℕ, a ≠ 0 → b ≠ 0 → c ≠ 0 → a ^ n + b ^ n ≠ c ^ n"
    solution: |
      rfl
  - id: every-hypothesis
    title: What each hypothesis is for
    mode: typed
    says: If x and y are real numbers, neither is negative, and x² = y², then x = y.
    statement: "(x y : ℝ) (hx : 0 ≤ x) (hy : 0 ≤ y) (h : x ^ 2 = y ^ 2) : x = y"
    solution: |
      have h1 : (x - y) * (x + y) = 0 := by linarith
      rcases mul_eq_zero.mp h1 with h2 | h2
      · linarith
      · linarith
  - id: from-nothing
    title: Fermat's Last Theorem, in a few lines
    mode: typed
    says: If n is a prime bigger than 2, and n is even, then Fermat's Last Theorem holds.
    statement: "(n : ℕ) (hp : n.Prime) (h2 : 2 < n) (he : Even n) : FermatLastTheorem"
    solution: |
      exfalso
      have h : n = 2 := hp.even_iff.mp he
      omega
  - id: twice-the-average
    kind: truefalse
    title: Twice the average
    says: For any natural numbers a and b, twice their average (a + b)/2 is a + b.
    statement: "(a b : ℕ) : 2 * ((a + b) / 2) = a + b"
    truth: false
    why: "Division on ℕ rounds down. When a + b is odd, half of it loses the remainder, and doubling does not bring it back."
    counterexample: "0, 1"
  - id: one-place-for-all
    title: One N for every ε
    mode: typed
    says: If there is one N such that, for every ε > 0, every term from N on is within ε of 0, then from some place on every term is 0.
    statement: "(a : ℕ → ℝ) (h : ∃ N, ∀ ε > 0, ∀ n ≥ N, |a n| < ε) : ∃ N, ∀ n ≥ N, a n = 0"
    solution: |
      obtain ⟨N, hN⟩ := h
      refine ⟨N, fun n hn => ?_⟩
      by_contra hne
      have h1 : |a n| < |a n| := hN |a n| (abs_pos.mpr hne) n hn
      exact lt_irrefl _ h1
  - id: one-gets-in
    title: What this definition lets in
    mode: typed
    says: By the definition OnlyDivisors, 1 counts.
    given: |
      def OnlyDivisors (p : ℕ) : Prop := ∀ d, d ∣ p → d = 1 ∨ d = p
    statement: ": OnlyDivisors 1"
    solution: |
      intro d hd
      left
      exact Nat.dvd_one.mp hd
  - id: goldbach-headline
    kind: flaw
    title: A headline and a definition
    says: "Suppose a headline says that Goldbach's conjecture is proved: every even number above 2 is a sum of two primes. The Lean theorem says that every even number above 2 is p + q, where OnlyDivisors p and OnlyDivisors q hold, and OnlyDivisors p means that every d dividing p is 1 or p. One step of this defence of the headline is wrong."
    steps:
      - "Lean accepted the proof, with no sorry in it and no axioms but its three standard ones, so the theorem holds as it is written."
      - "The theorem does not use Mathlib's definition of prime, so what it says depends on what OnlyDivisors means."
      - "Every d that divides a prime p is 1 or p, and this is true of no other number, so OnlyDivisors means prime."
      - "If OnlyDivisors did mean prime, the theorem would say what the headline says."
    flaw: 3
    why: |
      The number 1 passes: whatever divides 1 is 1. So the theorem allows sums such as 4 = 1 + 3, and the headline does not. Every prime does satisfy the definition, but something else does too.
  - id: twin-title
    kind: read
    title: "A theorem called twin_primes"
    statement: ": ∀ n : ℕ, ∃ p q : ℕ, n < p ∧ p.Prime ∧ q.Prime ∧ q ≤ p + 2"
    options:
      - There are infinitely many primes p for which p + 2 is prime too.
      - For every n there are a prime p bigger than n and a prime q that is at most p + 2.
      - For every n there are two primes, both bigger than n, that are at most 2 apart.
      - There are two primes p and q, with q at most p + 2, that are bigger than every n.
    solution: For every n there are a prime p bigger than n and a prime q that is at most p + 2.
    why: Nothing ties q to p from below, or makes q bigger than n. The prime 2 will do for q every time, whatever p is. A name is not part of what is proved.
  - id: twin-proof
    title: Prove twin_primes
    mode: typed
    says: The statement you have just read, whatever its name promises.
    statement: "(n : ℕ) : ∃ p q : ℕ, n < p ∧ p.Prime ∧ q.Prime ∧ q ≤ p + 2"
    solution: |
      obtain ⟨p, hle, hp⟩ := Nat.exists_infinite_primes (n + 1)
      exact ⟨p, 2, by omega, hp, Nat.prime_two, by omega⟩
---

You can read a statement long before you can prove it. When someone says a famous theorem has been checked by Lean, that is the useful skill. Lean has settled that the proof proves the statement. Whether the statement is the famous theorem is left to whoever reads it.

> A statement is its hypotheses, its conclusion, and every definition they mention. Read all three.

## Follow the definitions

Fermat's Last Theorem says that for n from 3 up, no positive whole numbers a, b and c have `a ^ n + b ^ n = c ^ n`{say: a to the n plus b to the n equals c to the n}. Andrew Wiles proved it, with Richard Taylor's help, in 1994, and the proof is far beyond this course. Mathlib has the **statement**, as three definitions, each resting on the one before:

```text
def FermatLastTheoremWith (R : Type*) [Semiring R] (n : ℕ) : Prop :=
  ∀ a b c : R, a ≠ 0 → b ≠ 0 → c ≠ 0 → a ^ n + b ^ n ≠ c ^ n

def FermatLastTheoremFor (n : ℕ) : Prop := FermatLastTheoremWith ℕ n

def FermatLastTheorem : Prop := ∀ n ≥ 3, FermatLastTheoremFor n
```

Read from the bottom up. The last line says "for every n from 3 up", and sends you to the second. The second says "in ℕ", and sends you to the first, where the equation is. (A **semiring** is a type with an addition and a multiplication that follow the usual rules. ℕ is one.) You can walk such a chain yourself: in the Playground, `#print FermatLastTheorem`{say: hash print Fermat last theorem} shows a definition, and the names in it are what to print next.

A definition is only a name for what it stands for. So the short statement and the one written out in full are the same statement, and `rfl` proves it.

```exercise
id: what-it-unfolds-to
```

The hypotheses matter as much as the equation. Leave out "not zero", and a = 0, b = 1, c = 1 makes the claim false for every n from 3 up.

## What a hypothesis is for

In a good statement every hypothesis does some work. Here is a small one with three. Factor first: get (x − y)(x + y) = 0 with `have` and `linarith`. Then `mul_eq_zero.mp`{say: mul eq zero, dot m p} says that one of the factors is 0, `rcases` splits the two cases, and `linarith` closes each.

```exercise
id: every-hypothesis
```

Now read the proof in words, and look for where each hypothesis is used.

```widget
type: informal-formal
exercise: every-hypothesis
steps:
  - "1: The squares are equal, so (x − y)(x + y) = x² − y² = 0. This is what h is for."
  - "2: A product is 0 only when one of its factors is."
  - "3: If x − y = 0, then x = y."
  - "4: If x + y = 0, then both are 0, because neither is negative. This is what hx and hy are for."
caption: Both are needed. Without hy, x = 1 and y = −1 breaks the claim. Without hx, x = −1 and y = 1 does.
```

If you cannot say what a hypothesis is for, look harder at it. It may be harmless, or it may be why the theorem is easy. The rest of this lesson is five ways for a statement to say something other than its title. Lean will not warn you about any of them.

## One: hypotheses that never hold

A theorem says something only about cases where its hypotheses hold. If they can never all hold, it says nothing, and any conclusion at all can be proved from them. *Not*, in Level 1, called this being true vacuously.

The next theorem ends in Fermat's Last Theorem, and you can prove it. No even number bigger than 2 is prime. Start with `exfalso`, then get n = 2 from `hp.even_iff.mp he`{say: h p dot even iff, dot m p, of h e}, where `hp.even_iff`{say: h p dot even iff} says that the prime n is even exactly when it is 2.

```exercise
id: from-nothing
```

Fermat's Last Theorem is no nearer. To test a set of hypotheses, look for one example that meets them all.

## Two: arithmetic that is not what it looks

*Which numbers?*, in Level 3, showed that on ℕ subtraction stops at 0 and division rounds down. On ℕ, ℤ, ℚ and ℝ, `x / 0`{say: x over 0} is 0. And in Mathlib `deriv f a`{say: deriv f a} is 0 where f has no derivative. Each is a choice made by the authors of Lean or of Mathlib, and each can change what a statement says. So check the type of every number near a minus sign or a division.

```exercise
id: twice-the-average
```

## Three: a quantifier in the wrong place

In Level 5, a sequence tends to 0 when for every ε > 0 there is an N, and N may depend on ε. Swap the two, and one N has to serve every ε:

```lean say: There is an N such that for every epsilon above 0, and every n from N on, the size of a n is less than epsilon.
∃ N, ∀ ε > 0, ∀ n ≥ N, |a n| < ε
```

It looks like the same condition. But a number smaller in size than every ε > 0 is 0, so this holds only of a sequence that is 0 from some place on. The sequence 1/(n + 1) is left out. A theorem with this as a hypothesis, sold as being about sequences that tend to 0, covers only the ones that reach 0 and stay there.

To prove it, suppose some term `a n` from N on is not 0. Then |a n| is positive (`abs_pos.mpr hne`{say: abs pos, dot m p r, of h n e}), so it can be the ε, and you get |a n| < |a n|.

```exercise
id: one-place-for-all
```

## Four: a definition that is not the usual one

A definition can have a familiar meaning in its author's head and another in Lean. Here is an attempt at "prime":

```lean say: A definition. Only divisors of p says: every d that divides p is 1 or p.
def OnlyDivisors (p : ℕ) : Prop := ∀ d, d ∣ p → d = 1 ∨ d = p
```

Every prime satisfies it. Try it on a small number that is not prime.

```exercise
id: one-gets-in
```

Mathlib's `Nat.Prime`{say: nat prime} does not let 1 in. A theorem that uses a definition of its own has to be read with that definition open.

```exercise
id: goldbach-headline
```

## Five: a conclusion weaker than its name

Whether there are infinitely many **twin primes**, primes two apart such as 11 and 13, is a famous unsolved question. Read this statement, and take no notice of what it is called.

```exercise
id: twin-title
```

You can prove it. `Nat.exists_infinite_primes (n + 1)`{say: nat exists infinite primes, of n plus 1} gives a prime p with n + 1 ≤ p, and `Nat.prime_two`{say: nat prime two} says that 2 is prime.

```exercise
id: twin-proof
```

## How it is done for a real theorem

The authors of large formalisations know that readers have this question, and lay out their work to answer it.

- **The Liquid Tensor Experiment** put the statement of its main theorem in one file, `challenge.lean`{say: challenge dot lean}. Beside it is a folder of examples: facts any correct definition should satisfy, proved for the project's own definitions. The project says they "should form convincing evidence that we did not make a mistake in formalizing the necessary definitions".
- **The Polynomial Freiman–Ruzsa project** has a file of examples. The first is labelled "A self-contained version of the PFR conjecture using only Mathlib definitions", so a reader of it has none of the project's own definitions to check.

(Sources: the repositories [`lean-liquid`{say: lean liquid}](https://github.com/leanprover-community/lean-liquid), under leanprover-community, and [`pfr`{say: P F R}](https://github.com/teorth/pfr), under teorth, both on GitHub; and the post ["Definitions in the liquid tensor experiment"](https://leanprover-community.github.io/blog/posts/lte-examples/) on the Lean community blog.)

You can use the same two ideas on any statement. Rest it on as few new definitions as you can, and prove small facts about each new one: something that should satisfy it does, and something that should not does not.

## What you used

- A statement is its hypotheses, its conclusion and its definitions. `#print`{say: hash print} opens a definition.
- Look for an example that meets every hypothesis. If there is none, the theorem says nothing.
- Check the type of the numbers, the order of the quantifiers, and what each definition lets in.
- A theorem's name and title are not part of what was proved.
