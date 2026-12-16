---
id: programs-7-trees
title: Trees and structural induction
track: programs
level: 7
order: 6
concepts: [structural-induction]
summary: A binary tree type, its size and its mirror image, and induction with two hypotheses.
given: |
  inductive BTree where
    | leaf : BTree
    | node : BTree → ℕ → BTree → BTree

  def size : BTree → ℕ
    | .leaf => 0
    | .node l _ r => size l + 1 + size r

  def leaves : BTree → ℕ
    | .leaf => 1
    | .node l _ r => leaves l + leaves r

  def mirror : BTree → BTree
    | .leaf => .leaf
    | .node l x r => .node (mirror r) x (mirror l)

  def app : List ℕ → List ℕ → List ℕ
    | [], ys => ys
    | x :: xs, ys => x :: app xs ys

  def rev : List ℕ → List ℕ
    | [] => []
    | x :: xs => app (rev xs) [x]

  def vals : BTree → List ℕ
    | .leaf => []
    | .node l x r => app (vals l) (x :: vals r)
exercises:
  - id: size-example
    title: Counting nodes
    mode: typed
    says: The tree with 1 on the left of 2 has two nodes.
    statement: ": size (.node (.node .leaf 1 .leaf) 2 .leaf) = 2"
    solution: |
      rfl
  - id: vals-example
    title: Reading off the values
    mode: typed
    says: Reading the tree with 1 on the left of 2 and 3 on the right, left to right, gives 1, 2, 3.
    statement: ": vals (.node (.node .leaf 1 .leaf) 2 (.node .leaf 3 .leaf)) = [1, 2, 3]"
    solution: |
      rfl
  - id: read-tree-induction
    kind: read
    title: Induction on a tree
    statement: "(P : BTree → Prop) (h0 : P .leaf) (h1 : ∀ l x r, P l → P r → P (.node l x r)) : ∀ t, P t"
    options:
      - "If P holds for the leaf, and holds for a node whenever it holds for both of its subtrees, then P holds for every tree."
      - "If P holds for the leaf, and for every node whose two subtrees are leaves, then P holds for every tree."
      - "If P holds for every node, then P holds for the leaf."
      - "P holds for the leaf, and for every node whatever its subtrees."
    solution: "If P holds for the leaf, and holds for a node whenever it holds for both of its subtrees, then P holds for every tree."
    why: |
      h1 has two hypotheses, P l and P r: a node has two smaller trees, and the step may use the statement for both. That is the shape of every induction on a tree. Holding for nodes with two leaves under them is not enough: a deeper node needs the statement for its subtrees, whatever they are.
  - id: mirror-size
    title: Mirroring keeps the size
    mode: typed
    says: For every tree t, the mirror of t has as many nodes as t.
    statement: "(t : BTree) : size (mirror t) = size t"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction t with
      | leaf => rfl
      | node l x r ihl ihr =>
        simp only [mirror, size]
        rw [ihl, ihr]
        omega
  - id: mirror-mirror
    title: Mirroring twice
    mode: typed
    says: For every tree t, the mirror of the mirror of t is t.
    statement: "(t : BTree) : mirror (mirror t) = t"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction t with
      | leaf => rfl
      | node l x r ihl ihr =>
        simp only [mirror]
        rw [ihl, ihr]
  - id: mirror-not-self
    kind: truefalse
    title: Its own mirror
    says: For all natural numbers a and b, the tree with a on the left of b is its own mirror.
    statement: "(a b : ℕ) : mirror (.node (.node .leaf a .leaf) b .leaf) = .node (.node .leaf a .leaf) b .leaf"
    truth: false
    why: |
      Its mirror has a on the right of b. The two trees have the same size and the same values, in the other order, but they are not the same tree, whatever a and b are.
    counterexample: "1, 2"
    close: "simp [mirror]"
  - id: leaves-size
    title: One more leaf than nodes
    mode: typed
    says: For every tree t, t has one more leaf than it has nodes.
    statement: "(t : BTree) : leaves t = size t + 1"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    solution: |
      induction t with
      | leaf => rfl
      | node l x r ihl ihr =>
        simp only [leaves, size]
        rw [ihl, ihr]
        omega
  - id: vals-mirror
    title: Mirroring reverses the values
    mode: typed
    says: For every tree t, the values of the mirror of t are the values of t reversed.
    statement: "(t : BTree) : vals (mirror t) = rev (vals t)"
    forbid: [aesop, grind, exact?, apply?, hint, rw?]
    given: |
      theorem app_nil (xs : List ℕ) : app xs [] = xs := by
        induction xs with
        | nil => rfl
        | cons x xs ih => simp [app, ih]

      theorem app_assoc (xs ys zs : List ℕ) : app (app xs ys) zs = app xs (app ys zs) := by
        induction xs with
        | nil => rfl
        | cons x xs ih => simp [app, ih]

      theorem rev_app (xs ys : List ℕ) : rev (app xs ys) = app (rev ys) (rev xs) := by
        induction xs with
        | nil => simp [app, rev, app_nil]
        | cons x xs ih => simp [app, rev, ih, app_assoc]
    solution: |
      induction t with
      | leaf => rfl
      | node l x r ihl ihr =>
        simp only [mirror, vals]
        rw [ihl, ihr, rev_app]
        simp only [rev]
        rw [app_assoc]
        rfl
---

Every type so far had one smaller part: a list's tail, n from n + 1. A tree has two, and so its induction has two hypotheses.

## A tree of your own

A binary tree is either a **leaf**, holding nothing, or a **node**, holding a number with a tree on its left and a tree on its right. That is a new type, written by its two ways of being built:

```lean say: An inductive type BTree, with two constructors. leaf is a BTree. And node takes a BTree, a natural number and a BTree, and gives a BTree.
inductive BTree where
  | leaf : BTree
  | node : BTree → ℕ → BTree → BTree
```

`.node (.node .leaf 1 .leaf) 2 .leaf`{say: the node with the node holding 1 on its left, 2, and a leaf on its right} is the tree with 1 on the left of 2. Functions on it go by cases, one per way of being built, and call themselves on the subtrees:

```lean say: A definition of size, from trees to natural numbers. The leaf gives 0. A node with l, a value, and r gives size of l plus 1 plus size of r.
def size : BTree → ℕ
  | .leaf => 0
  | .node l _ r => size l + 1 + size r
```

```lean say: A definition of mirror, from trees to trees. The leaf gives the leaf. A node with l, x and r gives the node with mirror of r, x, and mirror of l.
def mirror : BTree → BTree
  | .leaf => .leaf
  | .node l x r => .node (mirror r) x (mirror l)
```

`vals` reads the values off from left to right: the left subtree's, then the node's own, then the right subtree's.

```lean say: A definition of vals, from trees to lists. The leaf gives the empty list. A node with l, x and r gives vals of l, joined to x followed by vals of r.
def vals : BTree → List ℕ
  | .leaf => []
  | .node l x r => app (vals l) (x :: vals r)
```

`app` and `rev` are Level 2's join and reverse (open the definitions under an exercise to see them).

```exercise
id: size-example
```

```exercise
id: vals-example
```

## Two hypotheses

Induction on a list proves the statement for `[]`, then for `x :: xs` assuming it for xs. Induction on a tree proves it for the leaf, then for `.node l x r`{say: the node with l, x and r} assuming it for **both** l and r. Lean makes that principle from the type's definition, one case per constructor, one hypothesis per smaller tree:

```exercise
id: read-tree-induction
```

In Lean it is the same **induction** as before, with a name for each hypothesis: `| node l x r ihl ihr =>`{say: the case node, with l, x, r, and the hypotheses i h l and i h r}. Here is the first proof beside the calls it is about. Each `mirror` on a node waits for two calls below it, one for each hypothesis:

```widget
type: program-stepper
program: |
  inductive BTree where
    | leaf : BTree
    | node : BTree → ℕ → BTree → BTree

  def size : BTree → ℕ
    | .leaf => 0
    | .node l _ r => size l + 1 + size r

  def mirror : BTree → BTree
    | .leaf => .leaf
    | .node l x r => .node (mirror r) x (mirror l)
call: mirror (.node (.node .leaf 1 .leaf) 2 (.node .leaf 3 .leaf))
property: "(t : BTree) : size (mirror t) = size t"
proof: |
  induction t with
  | leaf => rfl
  | node l x r ihl ihr =>
    simp only [mirror, size]
    rw [ihl, ihr]
    omega
caption: "Select a node's call: its ihl is the property at the call on its left subtree, its ihr at the call on its right."
```

Unfold `mirror` and `size` in the node case, rewrite by both hypotheses, and what is left is arithmetic:

```exercise
id: mirror-size
```

Mirroring twice gives the tree back. The node case unfolds to `.node (mirror (mirror l)) x (mirror (mirror r))`{say: the node with the mirror of the mirror of l, x, and the mirror of the mirror of r}, and the two hypotheses finish it:

```exercise
id: mirror-mirror
```

Same size, and the same values in the other order, do not make the same tree:

```exercise
id: mirror-not-self
```

## Counting

`leaves` counts the leaves:

```lean say: A definition of leaves, from trees to natural numbers. The leaf gives 1. A node with l, a value, and r gives leaves of l plus leaves of r.
def leaves : BTree → ℕ
  | .leaf => 1
  | .node l _ r => leaves l + leaves r
```

Every node joins two trees, so a tree has one more leaf than it has nodes. The leaf has one leaf and no nodes; a node's leaves are its two subtrees' leaves, and by the two hypotheses that is size l + 1 + size r + 1.

```exercise
id: leaves-size
```

## Mirroring reverses

Read a mirrored tree from left to right and you read the original from right to left. In the node case the left side is `vals (mirror r)` then x then `vals (mirror l)`, which the hypotheses turn into the reverses of `vals r` and `vals l`. The right side is the reverse of the whole of `vals l` joined to x and `vals r`, which Level 2's lemma `rev_app` takes apart, and `app_assoc` regroups (both are given to this exercise with their proofs).

```exercise
id: vals-mirror
```

## What you used

- A type of your own, `inductive`, one line per way of being built.
- A function on it goes by the same cases, calling itself on the smaller trees.
- **induction** on a tree: one case per constructor, and a hypothesis for each smaller tree, `ihl` and `ihr` for a node.
- The same lemmas about lists still do their work when the lists come from trees.
