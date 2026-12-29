---
id: logic-8-trust
title: What a formal proof establishes
track: logic
level: 8
order: 1
concepts: [trust-and-axioms]
summary: The kernel, the three axioms, and the places a mistake can still hide, in the statement or the definitions.
exercises:
  - id: use-an-axiom
    title: Use an axiom
    mode: typed
    says: If P and Q each follow from the other, then P and Q are equal.
    statement: "(P Q : Prop) (h : P ↔ Q) : P = Q"
    solution: |
      exact propext h
  - id: four-reports
    kind: flaw
    title: Four axiom reports
    says: "Someone asks Lean which axioms four theorems rest on, and says what each report means. One of the four readings is wrong."
    steps:
      - "The first report says: does not depend on any axioms. So the first theorem is proved without assuming any axiom."
      - "The second lists propext, Classical.choice and Quot.sound. So the second theorem rests on Lean's three standard axioms and no others."
      - "The third lists sorryAx. So a proof is missing, in the third theorem or in something it uses."
      - "The fourth lists growth_bound, which its author added as an axiom. Lean gave no error, so the fourth theorem is as well supported as the second."
    flaw: 4
    why: |
      Lean does not check that an added axiom is true. It takes the author's word. The fourth theorem holds if growth_bound does, and somebody still has to give a reason for that.
  - id: one-false-fact
    title: One false fact
    mode: typed
    says: Suppose that x/x = 1 for every real number x. Then 2 + 2 = 5.
    statement: "(bad : ∀ x : ℝ, x / x = 1) : 2 + 2 = 5"
    solution: |
      have h0 := bad 0
      norm_num at h0
  - id: every-set-is-bounded
    title: Every set of real numbers is bounded
    mode: typed
    says: By the definition HasUpperBound, every set of real numbers has an upper bound.
    given: |
      def HasUpperBound (A : Set ℝ) : Prop := ∀ x ∈ A, ∃ M, x ≤ M
    statement: "(A : Set ℝ) : HasUpperBound A"
    solution: |
      intro x hx
      exact ⟨x, le_refl x⟩
  - id: what-was-proved
    kind: read
    title: What would a proof of this establish?
    statement: "(h : ∀ n : ℕ, 2 < n → Even n → ∃ p q : ℕ, p.Prime ∧ q.Prime ∧ p + q = n) : ∀ n : ℕ, 5 < n → Odd n → ∃ p q r : ℕ, p.Prime ∧ q.Prime ∧ r.Prime ∧ p + q + r = n"
    options:
      - Every even number above 2 is a sum of two primes.
      - Every odd number above 5 is a sum of three primes.
      - If every even number above 2 is a sum of two primes, then every odd number above 5 is a sum of three primes.
      - If every odd number above 5 is a sum of three primes, then every even number above 2 is a sum of two primes.
    solution: If every even number above 2 is a sum of two primes, then every odd number above 5 is a sum of three primes.
    why: The hypothesis h is Goldbach's conjecture, and nobody has a proof to put in its place. The theorem is a link between two claims. It does not establish either one on its own.
  - id: not-the-compiler
    title: Not by the compiler
    mode: typed
    says: "1009 is a prime number."
    statement: ": Nat.Prime 1009"
    solution: |
      norm_num
---

This course began with a gap. Forty cases in a row are evidence, and evidence is not proof. Since then Lean has accepted a good many proofs of yours. This last lesson asks what that is worth: what you know when Lean accepts a proof, and what you are still taking on trust.

## The kernel

Behind every proof is the **kernel**, the small program you met in *What Lean checks*. A tactic does not have to be right. `omega`, `aesop` and `linarith` are large programs, and they may have mistakes in them. But each has to produce a complete proof in full detail, and the kernel checks that proof against the rules of Lean's logic. If a tactic produces a wrong one, the kernel refuses it.

> A mistake in a tactic cannot make a false proof pass the kernel. What you have to trust is the kernel, and the axioms it is given.

## The three axioms

An **axiom** is a statement accepted without proof. Lean's logic has three standard ones:

- **`propext`**{say: prop ext}: if two statements each follow from the other, they are equal. This is what lets you rewrite with an "if and only if".
- **`Quot.sound`**{say: quot sound}: when you make a new type by treating related things as one, the related things become equal in it. In Level 4 you cut a set into classes of related things. This axiom is for the next step, a new type with one member for each class. Lean also uses it to prove that two functions with the same values are equal.
- **`Classical.choice`**{say: classical choice}: from the fact that a type has a member, you may take one, with no rule for which. Lean's proof that every P is true or false uses it, and so do most proofs by contradiction with `by_contra`.

The first is short enough to use by hand. `propext h` is a proof that P = Q, when `h` proves P ↔ Q.

```exercise
id: use-an-axiom
```

You can ask what any theorem rests on. In the Playground, `#print axioms`{say: hash print axioms} and a name gives a report:

```text
#print axioms Nat.exists_infinite_primes

'Nat.exists_infinite_primes' depends on axioms: [propext, Classical.choice, Quot.sound]
```

Those are the usual three, so there is nothing more to ask about its axioms. Two other things can turn up in a report. `sorryAx`{say: sorry axe} means that a `sorry` is somewhere underneath. Any other name is an axiom that somebody, or some tactic, added.

```exercise
id: four-reports
```

## What this app asks

You have been held to this since Level 0. For each of your proofs, Lean has to accept it with no error and no `sorry`. After that, two more checks matter here:

- The axiom report must arrive, and must list nothing beyond the three. (`judge`{say: judge}, in the file `web/shared/proof.ts`{say: proof dot t s}.)
- Everything your proof added is sent through the kernel again. This is called a **replay**. A program written to deceive can try to add a theorem without showing it to the kernel, and this is there to catch it. (The file `lean/LeanIntoIt/Replay.lean`{say: replay dot lean}.)

The exercises where you read and choose are different. In most of them the right answer was written by the author, and Lean cannot vouch for it.

## Where a mistake can still hide

**In an added axiom.** Lean lets anyone write one:

```text
axiom div_self_always : ∀ x : ℝ, x / x = 1
```

It looks harmless, but in Lean 0 / 0 is 0. From one false fact everything follows. Here the false fact is a hypothesis, `bad`, which has the same effect inside the proof. Use it at 0, with `have h0 := bad 0`{say: have h 0, colon equals, bad 0}, and then `norm_num at h0`{say: norm num at h 0}.

```exercise
id: one-false-fact
```

A hypothesis is at least on show in the statement. An axiom is not, and that is why the report matters.

**In a definition.** The last Lean lessons showed a definition that lets too much in. Here is another. An upper bound of a set is one number M that is at least every member. Now read this:

```lean say: A definition. A set A has an upper bound when for every x in A there is an M with x at most M.
def HasUpperBound (A : Set ℝ) : Prop := ∀ x ∈ A, ∃ M, x ≤ M
```

M comes after x, so each x may have its own. You can prove that every set has an "upper bound", the set of all real numbers included.

```exercise
id: every-set-is-bounded
```

The kernel has no objection, and the axiom report is clean. The proof is right. The definition is not the one its name promises.

**In the statement.** *Reading a statement you cannot yet prove* was about this. A hypothesis is one place to look: a theorem gives you its conclusion only when you can supply what it assumes.

```exercise
id: what-was-proved
```

**In asking the compiler.** Working out a large claim inside the kernel can be slow. `native_decide`{say: native decide} has the claim compiled and run as an ordinary program instead, and takes the answer as an axiom made for the occasion. Then you are trusting Lean's compiler as well, a much larger program than the kernel. The axiom would show up in the report, but this app does not wait for that: it refuses `native_decide`{say: native decide} by name. Try it here and see. Then use `norm_num`, which builds a proof that the kernel can check.

```exercise
id: not-the-compiler
```

**In the kernel itself.** It is a program, and programs have bugs. For that reason other people have written checkers of their own that can check the same proofs, such as `nanoda`{say: nanoda}. A wrong proof that is checked by several of them would have to get past each one. This app uses only Lean's own kernel.

(Sources: ["Validating a Lean Proof"](https://lean-lang.org/doc/reference/latest/ValidatingProofs/) and ["Axioms"](https://lean-lang.org/doc/reference/latest/Axioms/), two parts of the Lean language reference; the repository [`nanoda_lib`{say: nanoda lib}](https://github.com/ammkrn/nanoda_lib) under ammkrn on GitHub.)

## What it does not tell you

The Lean reference puts the limit in one sentence: "Lean can establish that a statement has been proven, but not whether it is the intended statement." Two more things are outside it.

- **Why the theorem is true.** A proof by `omega` settles a claim and explains nothing. The idea is what you carry to the next problem, and a proof written for people tries to give it to you.
- **Whether it was worth proving.** Choosing which questions to ask, and which definitions to make, is still the work of people who care about the answer.

*What verified means*, in Level 7, asked the same about programs.

## What you used

- The kernel checks every proof, whatever found it.
- `propext`{say: prop ext}, `Quot.sound`{say: quot sound} and `Classical.choice`{say: classical choice} are the standard axioms. `#print axioms`{say: hash print axioms} says which ones a theorem uses.
- From one false axiom anything can be proved.
- A mistake can still hide in an axiom, a definition or a statement. Finding it there is your job.

In the first lesson, a proof was an argument that leaves no case out. Now you can say what Lean adds. When it accepts your proof, this statement, with these definitions, follows from these axioms, and no step was skipped. The rest is reading, and you know how to do that.
