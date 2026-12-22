---
id: lean-8-automation
title: Automation and AI provers
track: lean
level: 8
order: 4
concepts: [automation-and-ai]
summary: What apply?, aesop and an AI prover search for, and why Lean still checks what they find.
exercises:
  - id: ask-the-library
    title: Ask the library
    mode: typed
    says: If a is at most b, then a is less than b + 1.
    statement: "(a b : ℕ) (h : a ≤ b) : a < b + 1"
    forbid: [omega, lia, cutsat, simp, simp_all, linarith, nlinarith, aesop, grind, tauto, decide, norm_num, simpa, hint, rw?, positivity, bound, norm_num1]
    solution: |
      exact Order.lt_add_one_iff.mpr h
  - id: distribute
    title: Let aesop do it
    mode: typed
    says: What is in A, and in B or C, is what is in A and B, or in A and C.
    statement: "(X : Type) (A B C : Set X) : A ∩ (B ∪ C) = (A ∩ B) ∪ (A ∩ C)"
    solution: |
      aesop
  - id: one-step-first
    title: One step from you
    mode: typed
    says: If A is part of B, then what is in A and C is in B and C.
    statement: "(X : Type) (A B C : Set X) (h : A ⊆ B) : A ∩ C ⊆ B ∩ C"
    solution: |
      intro x hx
      aesop
  - id: needs-an-idea
    title: A goal with an idea in it
    mode: typed
    says: If each value of f is less than the next, then f(n) is at least n for every n.
    statement: "(f : ℕ → ℕ) (h : ∀ n, f n < f (n + 1)) (n : ℕ) : n ≤ f n"
    solution: |
      induction n with
      | zero => omega
      | succ k ih =>
        have hk := h k
        omega
  - id: what-failure-means
    kind: flaw
    title: What a failure tells you
    says: "Someone tries tactics on four goals and says what each result shows. One of the four is wrong."
    steps:
      - "decide proved that 97 is prime. It worked the claim out, and found it true."
      - "ring failed to prove x · x = y · y, where a hypothesis says x = y. That does not make it false: ring does not use hypotheses."
      - "aesop failed on a goal about sets. It searches among very many proofs, so the goal has no proof."
      - "apply? printed a line. With that line in its place, Lean reports no error and no goals left. So the goal is proved."
    flaw: 3
    why: |
      A search that fails has shown only that it found nothing with the rules it had. You have just seen aesop stop on a true statement about sets that one step from you put within its reach.
  - id: be-the-checker
    kind: fill
    title: Four proposals
    says: If b is positive and a divides b, then a is at most b.
    statement: "(a b : ℕ) (hb : 0 < b) (h : a ∣ b) : a ≤ b"
    proof: |
      <gap>
    options:
      - exact Nat.le_of_dvd_of_pos h hb
      - exact Nat.le_of_dvd h hb
      - exact Nat.le_of_dvd hb h
      - omega
    solution: exact Nat.le_of_dvd hb h
---

Much of a large formalisation is routine: small true facts that somebody has to prove. Programs find more and more of those proofs. This lesson is about how they look, what it means when they fail, and why a proof found by a program is as good as one found by you.

## Deciding and searching

You have used tactics that finish a goal on their own since Level 0. They work in two ways.

**Deciding.** `decide` works a claim out and learns whether it is true. It needs a claim small enough to be worked out, such as "97 is prime". `ring` is close to this: it writes both sides of an equation in one standard form and compares them. It uses the laws of arithmetic and none of your hypotheses.

**Searching.** `exact?`, `apply?` and `aesop` look for a proof. If they find one, the goal is proved. If they do not, you have learned only that they did not find one.

Many tactics are in between. `omega` follows a fixed method for arithmetic with whole numbers, and it settles a great many goals of that kind, but its own documentation says that it is "not yet a full decision procedure".

> When a search succeeds, you have a proof. When it fails, you know nothing new about the goal.

## Searching the library: apply?

You met `apply?` in *How Mathlib is built*. It tries the library's theorems one after another, looking for those whose conclusion fits your goal. If your facts supply everything such a theorem needs, it prints the finished line. If not, it prints lines that leave you something to prove.

Type `apply?` here. Then put the line it finds in its place, so that the proof says what it rests on and does not search again each time it is checked.

```exercise
id: ask-the-library
```

## Searching by rules: aesop

**aesop** does not look through the whole library. It has a list of rules, such as "to prove P ∧ Q, prove P and prove Q" and "if P ∨ Q is a fact, take the two cases". It tries a rule, then tries rules on whatever goals are left, and so on. When a choice leads nowhere it can go back and try another. In between, it simplifies as `simp` does.

In Level 4 you proved equations of sets by taking an arbitrary member and following the cases. That is work for rules, and one word does it.

```exercise
id: distribute
```

Now a statement that is no harder. Here is the state before `aesop`:

```widget
type: proof-state
state: |
  X : Type
  A B C : Set X
  h : A ⊆ B
  ⊢ A ∩ C ⊆ B ∩ C
```

And here is where it stops, with the message "failed to prove the goal after exhaustive search":

```widget
type: proof-state
state: |
  X : Type
  A B C : Set X
  h : A ⊆ B
  ⊢ A ∩ C ⊆ B
caption: The half about C is done. The half about B is left, though it is true.
```

"Exhaustive" means that `aesop` ran out of its own rules, not that there is no proof. What is left is true, and easy for you. It did not take the step you would take first: let x be a member of A ∩ C. Take that step with `intro x hx`{say: intro x h x}, and then call `aesop`.

```exercise
id: one-step-first
```

This is how automation is mostly used: you make the move that needs thought, and the search does what follows from it.

## Where the idea is yours

Suppose each value of f is less than the next. Then f(n) is at least n: f(0) is at least 0, and each step up adds at least 1. Try `aesop` on it first, or `exact?`. Neither finds a proof.

What is missing is one decision, to use induction on n. After that, each case is arithmetic for `omega`. In the second case, if you called the number k, first give `omega` the fact it needs, `have hk := h k`{say: have h k, colon equals, h of k}.

```exercise
id: needs-an-idea
```

```exercise
id: what-failure-means
```

## AI provers

An **AI prover** is a program that has learned from a great many examples, of proofs and usually of other writing too, and uses what it learned to propose the next step of a proof, or a whole one. It can propose the induction that `aesop` never tries. It can also propose a theorem that does not exist, or the right theorem with its inputs in the wrong order, and it can sound equally sure each time.

So the proposals go to Lean. What Lean refuses is thrown away, or sent back with Lean's message for another try. What Lean accepts is a proof, and it does not matter how many wrong ones came before it.

Here are four proposals for one goal. Only one is a proof. Decide which before you ask Lean.

```exercise
id: be-the-checker
```

This app works the same way. The Tutor is an AI, and its last hint for a proof is the exact next line. Before you see that line, the app gives it to Lean. If Lean refuses it, the Tutor gets one more try, and a line that Lean refuses is never shown to you as the hint. That makes the hint a step Lean allows. The goal is proved only when Lean accepts the whole proof.

One of the four proposals, `omega`, failed although the statement is true. It uses "a divides b" only when a is a particular number, such as 3. A refused proposal, like a failed search, says nothing against the goal.

And an accepted one can be trusted. Lean checks a proof the same way whoever wrote it: you, `aesop` or an AI. You need not trust the finder, only the checker. What trusting the checker involves is the subject of *What a formal proof establishes*, the next lesson.

## What does not change

Finding proofs gets cheaper. Two jobs do not go away.

- **Choosing what to state.** A program can prove the lemma you ask for. That it is the right lemma, or the right definition, is a separate question.
- **Reading what was stated.** Lean checks the proof against the statement. If a program wrote the statement as well, everything in the last lesson applies to it: look at the hypotheses, the definitions and the conclusion before you believe the title.

An AI can help with both, but Lean's check does not cover either.

## What you used

- `decide` works a claim out. `apply?` and `aesop` search, and their failure proves nothing.
- `apply?` looks for library theorems that fit the goal. Replace it by the line it finds.
- `aesop` tries rules and backs up. One step from you can put a goal within its reach.
- An AI proposes and Lean checks. Read the statement yourself.
