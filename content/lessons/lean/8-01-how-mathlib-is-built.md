---
id: lean-8-mathlib
title: How Mathlib is built
track: lean
level: 8
order: 1
concepts: [mathlib-organisation]
summary: How the library is organised, how a new lemma gets in, and how to find your way around it.
exercises:
  - id: names-and-statements
    kind: match
    title: The name says the statement
    says: Pair each library name with its statement, written here for real numbers.
    english:
      - add_lt_add_of_lt_of_le
      - add_lt_add_of_le_of_lt
      - lt_of_lt_of_le
      - lt_of_le_of_lt
      - le_of_lt
    lean:
      - "∀ (a b c d : ℝ), a < b → c ≤ d → a + c < b + d"
      - "∀ (a b c d : ℝ), a ≤ b → c < d → a + c < b + d"
      - "∀ (a b c : ℝ), a < b → b ≤ c → a < c"
      - "∀ (a b c : ℝ), a ≤ b → b < c → a < c"
      - "∀ (a b : ℝ), a < b → a ≤ b"
  - id: guess-it
    title: Build the name, then use it
    mode: typed
    says: If a is positive and a is at most b, then 1/b is at most 1/a.
    statement: "(a b : ℝ) (ha : 0 < a) (h : a ≤ b) : 1 / b ≤ 1 / a"
    theorems: [one_div_le_one_div_of_le, Real.instIsStrictOrderedRing, IsStrictOrderedRing.toPosMulStrictMono, PosMulStrictMono.toPosMulReflectLE, PosMulReflectLE.toPosMulReflectLT]
    forbid: [exact?, apply?, rw?, hint, aesop, grind]
    solution: |
      exact one_div_le_one_div_of_le ha h
  - id: what-is-it-about
    kind: read
    title: "le_antisymm: how general is it?"
    statement: "{α : Type*} [PartialOrder α] {a b : α} : a ≤ b → b ≤ a → a = b"
    options:
      - For any two real numbers, if each is at most the other, they are equal. It says nothing about other kinds of thing.
      - For any type whose ≤ is a partial order, and any two things in it, if each is ≤ the other, they are equal.
      - For any type whose ≤ is a partial order, and any two things in it, one of them is ≤ the other.
      - For any type with a relation written ≤, whatever that relation is like, if two things are each ≤ the other, they are equal.
    solution: For any type whose ≤ is a partial order, and any two things in it, if each is ≤ the other, they are equal.
    why: The curly brackets let α be any type, and the square brackets ask one thing of it, that its ≤ is a partial order. Real numbers are one case. Nothing here says that any two things can be compared.
  - id: same-lemma-for-sets
    title: One lemma, another subject
    mode: typed
    says: If every member of A is in B, and every member of B is in A, then A and B are the same set.
    statement: "(X : Type) (A B : Set X) (h1 : A ⊆ B) (h2 : B ⊆ A) : A = B"
    theorems: [le_antisymm]
    forbid: [exact?, apply?, rw?, hint, aesop, grind]
    solution: |
      exact le_antisymm h1 h2
  - id: look-it-up
    title: Look it up
    mode: typed
    says: If d divides a and d divides b, then d divides their greatest common divisor.
    statement: "(d a b : ℕ) (h1 : d ∣ a) (h2 : d ∣ b) : d ∣ Nat.gcd a b"
    theorems: ["*dvd_gcd*", eq_self, of_eq_true, eq_true, and_self, congr]
    solution: |
      exact Nat.dvd_gcd h1 h2
  - id: find-the-rewrite
    title: Find the rewrite
    mode: typed
    says: The distance from a to b, times c, is the distance from b to a, times c.
    statement: "(a b c : ℝ) : |a - b| * c = |b - a| * c"
    theorems: [abs_sub_comm, eq_self, of_eq_true]
    solution: |
      rw [abs_sub_comm]
  - id: getting-in
    kind: flaw
    title: A plan for a new lemma
    says: Someone has proved a lemma about real numbers and wants it in Mathlib. One step of their plan is wrong.
    steps:
      - "First search the library: the lemma may be there already, perhaps in a more general form under another name."
      - "Then see what the proof uses. If it uses nothing special to the real numbers, state the lemma for every type where the proof works."
      - "Name the lemma from its statement, following the library's naming guide."
      - "Propose it. Once Lean accepts the file, the lemma goes in without anyone reading it, since a correct proof is all the library asks for."
    flaw: 4
    why: |
      Lean settles whether the proof is correct. Whether the lemma is already there, is general enough, is well named and is in the right file are questions for people, and one of Mathlib's maintainers has to approve every change.
---

Almost every proof in this course has leaned on **Mathlib**: one shared library of definitions and proved theorems, written by many people, with every proof checked by Lean. *Theorems have names*, in Level 2, showed how to guess a name and how to ask for one. This lesson is about why the library is laid out so that guessing works.

## A name is a small statement

Mathlib has a written naming guide, and most names follow it. Three rules cover most of what you meet:

- **The conclusion comes first.** `mul_pos`{say: mul pos} concludes that a product is positive.
- **Then "of", and the hypotheses.** In the guide's own example, a theorem that says A → B → C is named `C_of_A_of_B`{say: C of A of B}. The hypotheses come in the order they appear in the statement.
- **Obvious hypotheses may be left out.** `mul_pos` does not mention that both factors are positive.

A few laws go by their traditional names instead, such as `comm` and `assoc`. So does `antisymm`{say: anti sim}, short for antisymmetric: if a ≤ b and b ≤ a, then a = b.

Take `lt_of_lt_of_le`{say: l t, of l t, of l e}. It concludes a <, from a < and then a ≤.

```exercise
id: names-and-statements
```

Now build one yourself. The conclusion is 1/b ≤ 1/a: a `one_div`{say: one div}, an `le`, and another `one_div`. The hypothesis worth a mention is a ≤ b. The other, that a is positive, is left out of the name but is still an input, and it comes first. Only the lemma with that name is allowed here, and the searches are off.

```exercise
id: guess-it
```

## Stated once, as generally as it is true

Your lemma about 1/a was used on real numbers, but its statement never mentions them. As a rule, a library lemma is stated for every type where its proof works. Here is one as Mathlib states it:

```lean say: L E anti sim. For any type alpha with a partial order, and any a and b in alpha: if a is at most b and b is at most a, then a equals b.
example {α : Type*} [PartialOrder α] {a b : α} : a ≤ b → b ≤ a → a = b := le_antisymm
```

The brackets say what it is about:

- `{α : Type*}`{say: alpha, a type, in curly brackets}: any type at all. Curly brackets mark an **implicit** input. You normally leave it out, because Lean works it out from the rest.
- `[PartialOrder α]`{say: partial order alpha, in square brackets}: the type must have an ≤ that is a **partial order**. That means three laws: a ≤ a; a ≤ b and b ≤ c give a ≤ c; and the antisymmetric law above. Lean looks up the proof that your type has this. `PartialOrder` is a **type class**, a structure that many types share.
- `{a b : α}`{say: a and b in alpha, in curly brackets}: any two things of that type.

To see how general a lemma is, read the square brackets.

```exercise
id: what-is-it-about
```

Sets have a partial order too: for sets, ≤ means ⊆. So the lemma you would use for two numbers also proves that two sets are equal. In Level 4 you proved that with an arbitrary member. Here one name does it, and it is the only one allowed.

```exercise
id: same-lemma-for-sets
```

This is what keeps the library usable. One lemma about partial orders serves numbers, sets and every other partial order. You will still meet special versions beside the general ones, often with a type's name in front, such as `Nat.le_antisymm`{say: nat l e anti sim}. Some of those come with Lean itself.

## Where things live

Mathlib is a tree of files, sorted by area: `Order`, `Algebra`, `NumberTheory`{say: number theory}, `Topology`, `Analysis` and more. The path tells you the subject. The lemma that a divisor of b and c divides b − c, `dvd_sub`{say: dvd sub}, is in `Mathlib/Algebra/Ring/Divisibility/Basic.lean`{say: the folders Algebra, Ring, Divisibility, in the file Basic}.

A file can use only the files it **imports**, directly or through other files, and imports never run in a circle. So general facts sit underneath, and special ones are built on them: a file about real numbers can use what is known of every partial order, and not the other way round.

When you have found one lemma, look at its neighbours. The variants you need are often in the same file.

## Ways to find a lemma

**From inside a proof**, Lean searches with your goal and your facts.

- `exact?` looks for one lemma that finishes the goal.
- `apply?` does the same, and when nothing finishes it, lists lemmas that would leave you something smaller or different to prove. The list can be long, and much of it beside the point.
- `rw?`{say: rewrite, question mark} lists equations and equivalences that could rewrite the goal.

Each prints one or more lines you could put in its place. Try `exact?` here, then replace it with what it found.

```exercise
id: look-it-up
```

The name is one you could have built: a `dvd`, about a `gcd`. On the next goal `exact?` runs out of time: no single lemma is the whole answer. A rewrite with one is enough, so try `rw?`{say: rewrite, question mark}.

```exercise
id: find-the-rewrite
```

**From a name**, `#check` prints the statement. Put `#check le_antisymm`{say: hash check l e anti sim} in the Playground, and Lean answers with the brackets you read above.

**From outside Lean**, three places to look, all free to open in a browser:

- **The documentation**, made from the library's own files, with every definition and theorem on its file's page: `leanprover-community.github.io/mathlib4_docs`{say: the Mathlib 4 docs, on the Lean community's site}.
- **Loogle** searches by the shape of a statement. You can give it a constant (`Real.sin`{say: real sine}), a piece of a name in quotes, or a pattern with blanks, such as `_ * (_ ^ _)`{say: something times, something to the power of something}: `loogle.lean-lang.org`{say: loogle dot lean lang dot org}.
- **LeanSearch** takes a sentence in ordinary words: `leansearch.net`{say: lean search dot net}.

The documentation follows a newer Mathlib than this app's, and the other two may also be newer, so now and then a name they give will not be here. `#check` settles it.

## How a lemma gets in

Anyone may propose a change. It goes like this:

- The author opens a **pull request**: a proposed change, on GitHub, for others to look at.
- Machines build the library with the change in it. If a proof anywhere breaks, they say so.
- People review it. The review guide has them ask whether the result already exists, "possibly in a more general form with a different name", whether it is general enough, and whether it is in the right file.
- One of the **maintainers**, who look after the library, gives the final approval. Then it is merged, and everyone can use it.

(Source: Mathlib's own guides to contributing, naming and review, which start at `mathlib.org/contribute`{say: mathlib dot org, slash contribute}.)

> Lean checks that a proof is correct. People check that it belongs.

```exercise
id: getting-in
```

## What you used

- A name gives the conclusion, then "of" and the hypotheses in order.
- Square brackets say how general a lemma is; curly brackets are inputs Lean fills in.
- `exact?`, `apply?` and `rw?`{say: rewrite, question mark} search from a goal, `#check` from a name, and the documentation, Loogle and LeanSearch from outside.
- A new lemma is checked by Lean and reviewed by people.

A library supplies the lemmas everyone needs. A long proof needs many more of its own, and the next lesson, *Blueprints*, is about how those are organised.
