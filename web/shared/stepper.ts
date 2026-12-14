// The program stepper's evaluator (widget `program-stepper`, lii-53v.4).
//
// A small interpreter for the Lean the programs track writes: definitions by
// cases (`| [] => 0` / `| x :: xs => …`) or by one body, on ℕ, Bool, lists
// and simple inductive types, with if-then-else, + - * / % ^ ++ :: and the
// comparisons. It runs a call and keeps a trace: every call of a followed
// function is a node of a tree, entered and left in order, so the widget can
// step forward and back through it.
//
// Why an evaluator and not Lean's own #eval: the widget steps with no round
// trip to Lean, in lessons, the Gallery and the Lab alike, and runs no Lean
// in the learner's document. Lean still decides what is shown:
// `stepperLean` writes every drawn call's value, the property at every node
// and the induction proof beside the tree as Lean, and check:content and
// contentcheck.test.ts have Lean accept it. An evaluator that disagreed with
// Lean would fail there, not in front of a learner.
//
// A program's own text is the only thing of the author's that reaches Lean
// unevaluated (the proof, beside it): so parseProgram reads every line of
// it, and resolves every name in it (a branch no call takes included),
// takes `deriving` and attributes in fixed forms only, and `decreasing_by`
// from a few tactics. A `theorem` or `lemma` is refused, not skipped: the
// proof belongs in `proof`, which readStepper holds to the same escapesIn
// an exercise body is held to (lii-ayu: not yet enough). stepperLean asks Lean to report the proof's axioms, held
// to the same three as an exercise.
//
// Loops (Level 7, lii-0lv.3.3): a `def … := Id.run do` with `let mut`
// state, one `for x in <list> do` and a `return`, as lii-0lv.3.2 decided
// Level 7 writes them. Its call is a node of kind "loop", and each pass a
// node of kind "pass" under it, carrying the state before and after: the
// steps are walked as for calls. With `invariant`, a statement about the
// state after k passes is evaluated at every state. stepperLean has Lean
// confirm each state, by running the same loop over the list's first k
// elements (`List.take k`), and the invariant at each. Kept small and read
// in full, line by line: no `while`, no early exit, no nested loop.

import { ID_FIRST, ID_REST, LEAN_TOKENS, LEAN_WORDS } from "./leanwords.ts";
import { escapesIn } from "./proof.ts";

/** A name as Lean reads one, perhaps dotted: Lean's own characters (`λ`, `ᶜ`, `²` are not). */
const PLAIN = `[${ID_FIRST}][${ID_REST}]*`;
const NAME = `${PLAIN}(?:\\.${PLAIN})*`;

/** Lean's keywords the stepper parses itself, each only where it reads it
 *  (`theorem` and `lemma` only to refuse them with a better reason). */
const LEAN_OWN = new Set(["def", "inductive", "where", "if", "then", "else", "let", "deriving", "termination_by", "decreasing_by", "Type", "theorem", "lemma", "_", "ℕ", "do", "mut", "for", "in", "return"]);

/** Refuse a block comment, and any Lean keyword the stepper does not parse:
 *  the text goes to Lean as written, so it must tokenise there as here. */
function leanLike(raw: string, what: string): void {
  // Lean's `/--` and `/-!` open comments the stepper's reading could
  // disagree with; a line comment, `--`, is read the same by both.
  if (raw.includes("/-")) fail(`${what}: write comments with \`--\`, not \`/- … -/\``);
  // Lean's whitespace is a space or a line break: a tab, or a lone `\r`, is an error to it.
  const odd = /[^\S \n\r]|\r(?!\n)|\uFEFF/u.exec(raw);
  if (odd) fail(`${what}: write a plain space, not ${JSON.stringify(odd[0])}: Lean reads only spaces and line breaks as space`);
  // A `--` is a comment only between Lean's tokens: in `a <-- #eval …`
  // Lean reads `<-`, and the rest of the line is not a comment to it.
  for (const m of raw.matchAll(/--/g))
    for (let j = Math.max(0, m.index - 8); j < m.index; j++)
      for (const token of LEAN_TOKENS)
        if (j + token.length > m.index && raw.startsWith(token, j)) fail(`${what}: \`${token}\` runs into \`--\`, which Lean does not read as a comment there: write a space before \`--\``);
  const text = uncommented(raw);
  // Lean reads the longer of a name and a token starting there (a tie goes
  // to the token): `eval%5` is one token to Lean, a name and `%` here.
  for (const m of text.matchAll(new RegExp(NAME, "gu"))) {
    const word = m[0];
    for (const token of LEAN_WORDS)
      if (token.length >= word.length && text.startsWith(token, m.index) && !(token === word && LEAN_OWN.has(word)))
        fail(`${what}: \`${token}\` is one of Lean's keywords, which the stepper does not run`);
    for (const part of word.split(".")) if (LEAN_WORDS.has(part) && !LEAN_OWN.has(part)) fail(`${what}: \`${part}\` is one of Lean's keywords, which the stepper does not run`);
  }
}

/** A name the program declares or derives: never one of Lean's keywords,
 *  not even one the stepper reads itself (`deriving Repr, theorem`). */
function ownName(name: string): string {
  if (LEAN_WORDS.has(name)) fail(`\`${name}\` is one of Lean's keywords and cannot be a name`);
  reserved(name);
  return name;
}

/** Names starting `lii_` are the ones stepperLean writes (`lii_k`, `lii_loop_f`, `lii_invariant`): a program's own would collide with them. */
function reserved(name: string): void {
  if (/(^|\.)_?lii_/.test(name)) fail(`\`${name}\`: names starting \`lii_\` or \`_lii_\` are kept for the Lean the stepper writes`);
}

export type Value = number | boolean | readonly Value[] | Ctor;
export interface Ctor {
  type: string;
  ctor: string;
  args: readonly Value[];
}

// ---------------------------------------------------------------- tokens

interface Tok {
  kind: "num" | "id" | "sym";
  text: string;
}

const SYMBOLS = ["=>", ":=", "::", "++", "->", "<=", ">=", "==", "!=", "&&", "||", "(", ")", "[", "]", ",", "|", ":", ";", "+", "-", "*", "/", "%", "^", "=", "≠", "<", "≤", ">", "≥", "→", "∧", "∨", "¬", "!"];
const KEYWORDS = new Set(["if", "then", "else", "def", "inductive", "where", "match", "with", "fun", "let", "do", "theorem", "lemma", "deriving", "mut", "for", "in", "return"]);

class StepperError extends Error {}
const fail = (message: string): never => {
  throw new StepperError(message);
};

function lex(text: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < text.length) {
    const c = text[i]!;
    // Lean's whitespace is a space or a line break (a tab is an error to it).
    if (c === " " || c === "\n" || (c === "\r" && text[i + 1] === "\n")) {
      i++;
      continue;
    }
    if (/\s/.test(c)) fail(`write a plain space, not ${JSON.stringify(c)}: Lean reads only spaces and line breaks as space`);
    // Lean reads `g(n)` as an error, `xs[0]` as indexing and `(x).a` as a field: an argument needs a space before it.
    const prev = out.at(-1);
    if (prev && i > 0 && !/[ \n\r]/.test(text[i - 1]!) && (prev.kind === "id" || prev.text === ")" || prev.text === "]") && (c === "(" || c === "[" || c === "."))
      fail(`write a space before \`${c}\` after \`${prev.text}\`: Lean reads it differently without one`);
    const num = /^\d+/.exec(text.slice(i));
    // Lean reads `0x1` as one number (and `1e3`, `0b1` …); here it would be two tokens.
    if (num && /^[\p{L}\p{N}_.']/u.test(text.slice(i + num[0].length))) fail(`write a space after the number \`${num[0]}\`: \`${text.slice(i, i + num[0].length + 2)}\` reads differently in Lean`);
    if (num) {
      out.push({ kind: "num", text: num[0] });
      i += num[0].length;
      continue;
    }
    // A name, perhaps dotted (`BTree.node`), or a constructor written `.node`.
    const id = new RegExp(`^\\.?${NAME}`, "u").exec(text.slice(i));
    if (id) {
      out.push({ kind: "id", text: id[0] });
      i += id[0].length;
      continue;
    }
    const sym = SYMBOLS.find((s) => text.startsWith(s, i));
    if (!sym) fail(`cannot read \`${c}\``);
    // Lean reads the longest token starting here: `![1]` is a vector to Lean, `!` then a list here.
    for (const token of LEAN_TOKENS)
      if (token.length > sym!.length && text.startsWith(token, i)) fail(`\`${token}\` is one token in Lean: write a space after \`${sym}\``);
    out.push({ kind: "sym", text: sym! });
    i += sym!.length;
  }
  return out;
}

// ---------------------------------------------------------------- expressions

export type Expr =
  | { k: "num"; n: number }
  | { k: "bool"; b: boolean }
  | { k: "var"; name: string }
  | { k: "list"; items: Expr[] }
  | { k: "app"; fn: string; args: Expr[] }
  | { k: "bin"; op: string; l: Expr; r: Expr }
  | { k: "not"; e: Expr }
  | { k: "if"; c: Expr; t: Expr; e: Expr; h?: string }
  | { k: "let"; name: string; v: Expr; body: Expr };

/** Lean's binding powers: [left, right]. Left-associative ops bind their right side one tighter. */
const INFIX: Record<string, [number, number]> = {
  "||": [30, 31],
  "∨": [30, 30],
  "&&": [35, 36],
  "∧": [35, 35],
  "=": [50, 51],
  "≠": [50, 51],
  "==": [50, 51],
  "!=": [50, 51],
  "<": [50, 51],
  "≤": [50, 51],
  "<=": [50, 51],
  ">": [50, 51],
  "≥": [50, 51],
  ">=": [50, 51],
  "++": [65, 66],
  "+": [65, 66],
  "-": [65, 66],
  "::": [67, 67],
  "*": [70, 71],
  "/": [70, 71],
  "%": [70, 71],
  "^": [75, 75],
};
const SAME: Record<string, string> = { "<=": "≤", ">=": "≥", "!=": "≠", "==": "=" };

class Parser {
  i = 0;
  toks: Tok[];
  constructor(toks: Tok[]) {
    this.toks = toks;
  }
  peek(): Tok | undefined {
    return this.toks[this.i];
  }
  is(text: string): boolean {
    const t = this.peek();
    return !!t && t.text === text && (t.kind === "sym" || KEYWORDS.has(text));
  }
  take(text: string): void {
    if (!this.is(text)) fail(`expected \`${text}\`${this.peek() ? ` before \`${this.peek()!.text}\`` : " at the end"}`);
    this.i++;
  }
  done(): boolean {
    return this.i >= this.toks.length;
  }

  expr(min = 0): Expr {
    let left: Expr;
    if (this.is("if")) {
      this.i++;
      // `if h : c then …`: the condition named, as a definition by
      // well-founded recursion writes it so decreasing_by can use it.
      let h: string | undefined;
      if (this.peek()?.kind === "id" && this.toks[this.i + 1]?.text === ":" && this.toks[this.i + 1]?.kind === "sym") {
        h = this.toks[this.i]!.text;
        this.i += 2;
      }
      const c = this.expr();
      this.take("then");
      const t = this.expr();
      this.take("else");
      const e = this.expr();
      return h === undefined ? { k: "if", c, t, e } : { k: "if", c, t, e, h };
    } else if (this.is("let")) {
      this.i++;
      const name = this.peek();
      if (name?.kind !== "id" || KEYWORDS.has(name.text) || LEAN_WORDS.has(name.text)) fail("`let` needs a name: `let x := …`");
      this.i++;
      this.take(":=");
      const v = this.expr();
      // A line break ends the value in Lean; parseProgram marks it with `;`.
      this.take(";");
      return { k: "let", name: name!.text, v, body: this.expr() };
    } else if (this.is("¬") || this.is("!")) {
      this.i++;
      left = { k: "not", e: this.expr(40) };
    } else left = this.application();
    for (;;) {
      const t = this.peek();
      if (!t || t.kind !== "sym" || !INFIX[t.text]) break;
      const [lbp, rbp] = INFIX[t.text]!;
      if (lbp < min) break;
      this.i++;
      const op = SAME[t.text] ?? t.text;
      left = { k: "bin", op, l: left, r: this.expr(rbp) };
    }
    return left;
  }

  startsPrimary(): boolean {
    const t = this.peek();
    if (!t) return false;
    if (t.kind === "num") return true;
    if (t.kind === "id") return !KEYWORDS.has(t.text);
    return t.text === "(" || t.text === "[";
  }

  application(): Expr {
    const head = this.primary();
    if (head.k !== "var") return head;
    const args: Expr[] = [];
    while (this.startsPrimary()) args.push(this.primary());
    return args.length ? { k: "app", fn: head.name, args } : head;
  }

  primary(): Expr {
    const t = this.peek();
    if (!t) return fail("an expression ends too early");
    if (t.kind === "num") {
      this.i++;
      const n = Number(t.text);
      if (!Number.isSafeInteger(n)) fail(`\`${t.text}\` is too large a number for the stepper to use`);
      return { k: "num", n };
    }
    if (t.kind === "id" && !KEYWORDS.has(t.text)) {
      this.i++;
      if (t.text === "true" || t.text === "false") return { k: "bool", b: t.text === "true" };
      return { k: "var", name: t.text };
    }
    if (t.text === "(") {
      this.i++;
      const e = this.expr();
      this.take(")");
      return e;
    }
    if (t.text === "[") {
      this.i++;
      const items: Expr[] = [];
      if (!this.is("]")) {
        items.push(this.expr());
        while (this.is(",")) {
          this.i++;
          items.push(this.expr());
        }
      }
      this.take("]");
      return { k: "list", items };
    }
    return fail(`\`${t.text}\` cannot start an expression here`);
  }
}

/** Hold an expression to names the stepper knows: those in scope, the
 *  program's functions and constructors, each applied to as many
 *  arguments as it takes. */
function resolve(program: Program, e: Expr, scope: ReadonlySet<string>): void {
  const go = (x: Expr) => resolve(program, x, scope);
  switch (e.k) {
    case "num":
    case "bool":
      return;
    case "var": {
      if (scope.has(e.name)) return;
      localDot(e.name, scope);
      const def = program.defs.get(e.name);
      if (def) return def.arity === 0 ? undefined : fail(`\`${e.name}\` needs ${def.arity} argument${def.arity === 1 ? "" : "s"}`);
      const c = e.name.includes(".") ? ctorOf(program, e.name) : null;
      if (c) return c.fields.length ? fail(`\`${e.name}\` takes ${c.fields.length} fields`) : undefined;
      return fail(`\`${e.name}\` is not defined`);
    }
    case "app": {
      e.args.forEach(go);
      localDot(e.fn, scope);
      const def = program.defs.get(e.fn);
      if (def) return e.args.length === def.arity ? undefined : fail(`\`${e.fn}\` takes ${def.arity} argument${def.arity === 1 ? "" : "s"}, and is given ${e.args.length}`);
      if (e.fn === RANGE) return e.args.length === 1 ? undefined : fail(`\`${RANGE}\` takes 1 argument, and is given ${e.args.length}`);
      const c = e.fn.includes(".") ? ctorOf(program, e.fn) : null;
      if (c) return e.args.length === c.fields.length ? undefined : fail(`\`${e.fn}\` takes ${c.fields.length} fields, and is given ${e.args.length}`);
      return fail(scope.has(e.fn) ? `\`${e.fn}\` is a value, not a function` : `\`${e.fn}\` is not defined`);
    }
    case "list":
      return e.items.forEach(go);
    case "bin":
      go(e.l);
      return go(e.r);
    case "not":
      return go(e.e);
    case "if":
      go(e.c);
      go(e.t);
      return go(e.e);
    case "let":
      go(e.v);
      return resolve(program, e.body, new Set(scope).add(e.name));
  }
}

/** `xs.tail` with `xs` in scope is field notation to Lean (`List.tail xs`), whatever the program defines as `xs.tail`. */
function localDot(name: string, scope: ReadonlySet<string>): void {
  const head = name.split(".")[0]!;
  if (name.includes(".") && head && scope.has(head)) fail(`\`${name}\`: Lean reads it as \`${name.slice(head.length + 1)}\` applied to the local \`${head}\`; the stepper does not run that`);
}

function patNames(p: Pat, out: Set<string>): void {
  if (p.k === "var") out.add(p.name);
  else if (p.k === "succ") patNames(p.p, out);
  else if (p.k === "cons") {
    patNames(p.h, out);
    patNames(p.t, out);
  } else if (p.k === "ctor") for (const a of p.args) patNames(a, out);
}

/** An expression in the stepper's Lean. */
export function parseExpr(text: string): Expr {
  const p = new Parser(lex(text));
  const e = p.expr();
  if (!p.done()) fail(`unexpected \`${p.peek()!.text}\``);
  return e;
}

// ---------------------------------------------------------------- program

type Pat =
  | { k: "any" }
  | { k: "var"; name: string }
  | { k: "num"; n: number }
  | { k: "succ"; p: Pat; plus: number }
  | { k: "bool"; b: boolean }
  | { k: "nil" }
  | { k: "cons"; h: Pat; t: Pat }
  | { k: "ctor"; ctor: CtorInfo; args: Pat[] };

export interface Case {
  /** The patterns as written, for display: `x :: xs, ys`. */
  text: string;
  pats: Pat[];
  rhs: Expr;
  /** The program line it starts on (0-based). */
  line: number;
}

/** `List.range n`, the one function the stepper knows without the program defining it: the list a loop runs over. */
const RANGE = "List.range";
/** At most this many passes of a loop are drawn. */
export const MAX_PASSES = 40;

export interface LoopVar {
  name: string;
  init: Expr;
  line: number;
}
export type LoopStmt = { k: "set"; v: string; e: Expr; line: number } | { k: "if"; c: Expr; then: { v: string; e: Expr }; else: { v: string; e: Expr } | null; line: number };
export interface Loop {
  vars: LoopVar[];
  /** The loop's variable, `i` in `for i in List.range n do`. */
  x: string;
  list: Expr;
  /** Program lines (0-based): the `for`, the last line of its body, the `return`. */
  forLine: number;
  bodyEnd: number;
  body: LoopStmt[];
  ret: Expr;
  retLine: number;
}

export interface Def {
  name: string;
  /** Names of the binders before the colon, then one argument per arrow. */
  params: string[];
  arity: number;
  /** Each argument's type, then the result's, as written. */
  types: string[];
  result: string;
  cases: Case[] | null;
  body: Expr | null;
  line: number;
  /** `termination_by`: what shrinks at every call, in the parameters' names. */
  measure: Expr | null;
  /** The same, as Lean text, for display. */
  measureText: string | null;
  /** A definition `:= Id.run do` with a `for` loop. */
  loop: Loop | null;
}

interface CtorInfo {
  type: string;
  name: string;
  /** Each field's type, as written. */
  fields: string[];
}

export interface Program {
  defs: Map<string, Def>;
  /** Constructors by `Type.name`. */
  ctors: Map<string, CtorInfo>;
  /** Inductive type name → its constructors in order. */
  types: Map<string, CtorInfo[]>;
}

/** Lean text with comments blanked, line breaks kept. */
function uncommented(text: string): string {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2);
    if (two === "/-") {
      depth++;
      i++;
    } else if (depth && two === "-/") {
      depth--;
      i++;
    } else if (!depth && two === "--") while (i + 1 < text.length && text[i + 1] !== "\n") i++;
    else if (!depth || text[i] === "\n") out += text[i];
  }
  return out;
}

/** Split at commas not inside brackets. */
function topSplit(toks: Tok[], sep: string): Tok[][] {
  const parts: Tok[][] = [[]];
  let depth = 0;
  for (const t of toks) {
    if (t.kind === "sym" && (t.text === "(" || t.text === "[")) depth++;
    if (t.kind === "sym" && (t.text === ")" || t.text === "]")) depth--;
    if (depth === 0 && t.kind === "sym" && t.text === sep) parts.push([]);
    else parts[parts.length - 1]!.push(t);
  }
  return parts;
}

const text = (toks: Tok[]) => toks.map((t) => t.text).join(" ").replace(/\( /g, "(").replace(/ \)/g, ")").replace(/\[ /g, "[").replace(/ \]/g, "]").replace(/ ,/g, ",");

/** `(a b : T) (c : U)` → names and types, in order. Reads from p.i while a `(` comes. */
function binders(p: Parser): { name: string; type: string }[] {
  const out: { name: string; type: string }[] = [];
  while (p.is("(")) {
    p.i++;
    const names: string[] = [];
    while (p.peek()?.kind === "id" && !p.is(":")) {
      const name = p.toks[p.i++]!.text;
      if (!new RegExp(`^${PLAIN}$`, "u").test(name) || KEYWORDS.has(name) || LEAN_WORDS.has(name)) fail(`\`${name}\` cannot name a variable`);
      reserved(name);
      names.push(name);
    }
    p.take(":");
    const start = p.i;
    let depth = 0;
    while (!p.done() && !(depth === 0 && p.is(")"))) {
      if (p.is("(")) depth++;
      if (p.is(")")) depth--;
      p.i++;
    }
    const type = text(p.toks.slice(start, p.i));
    p.take(")");
    if (!names.length) fail("a binder `( : T)` with no name");
    for (const name of names) out.push({ name, type });
  }
  return out;
}

/** The types an arrow type takes, in order: `List ℕ → ℕ → ℕ` takes two. */
function arrowArgs(toks: Tok[]): string[] {
  const parts = topSplit(
    toks.map((t) => (t.text === "->" ? { ...t, text: "→" } : t)),
    "→",
  );
  return parts.slice(0, -1).map(text);
}

/** The program's declarations: each starts on a line with no indentation. */
function declarations(source: string): { text: string; line: number }[] {
  const lines = uncommented(source).split("\n");
  const out: { text: string; line: number }[] = [];
  for (const [n, raw] of lines.entries()) {
    if (!raw.trim()) {
      if (out.length) out[out.length - 1]!.text += "\n";
      continue;
    }
    const top = !/^\s/.test(raw) && !/^(deriving|termination_by|decreasing_by)\b/.test(raw) && !raw.startsWith("|");
    if (top && !(out.length && /^@\[[^\]]*\]\s*$/.test(out[out.length - 1]!.text.trim()))) out.push({ text: raw, line: n });
    else if (out.length) out[out.length - 1]!.text += "\n" + raw;
    else fail("the program must start with a declaration (`def` or `inductive`) at the start of a line");
  }
  return out;
}

/** The tactics a `decreasing_by` may use, one to a line (or `;`). */
const DECREASING = new Set(["omega", "all_goals omega", "simp_wf", "all_goals simp_wf", "decreasing_tactic", "all_goals decreasing_tactic", "decreasing_trivial", "all_goals decreasing_trivial"]);

/** The lines of a `def … := Id.run do`: `let mut` lines, one `for x in … do`
 *  with its body indented under it (assignments `v := …` and one-line
 *  `if … then v := … [else w := …]`), and a `return`. Every line is read. */
function readLoop(name: string, lines: string[], first: number): Loop {
  const rows = lines.map((l, i) => ({ l, t: l.trim(), line: first + i })).filter((r) => r.t);
  const indent = (l: string) => /^ */.exec(l)![0].length;
  const where = `\`${name}\``;
  if (!rows.length || indent(rows[0]!.l) === 0) fail(`${where}: after \`Id.run do\`, its lines are indented under it`);
  const top = indent(rows[0]!.l);
  const at = (i: number, what: string) => {
    const r = rows[i];
    if (!r) fail(`${where}: ${what} is missing`);
    if (indent(r!.l) !== top) fail(`${where}: \`${r!.t}\` is not where ${what} goes: the loop's own lines are indented alike`);
    return r!;
  };
  const vars: LoopVar[] = [];
  let i = 0;
  const assign = (t: string) => new RegExp(`^(${PLAIN})\\s*:=\\s*(.+)$`, "u").exec(t);
  while (rows[i] && /^let\b/.test(rows[i]!.t)) {
    const r = at(i, "a `let mut`");
    const m = new RegExp(`^let\\s+mut\\s+(${PLAIN})\\s*:=\\s*(.+)$`, "u").exec(r.t);
    if (!m) fail(`${where}: cannot read \`${r.t}\`: write \`let mut x := …\``);
    const v = ownName(m![1]!);
    if (vars.some((x) => x.name === v)) fail(`${where}: \`${v}\` is declared twice`);
    vars.push({ name: v, init: parseExpr(m![2]!), line: r.line });
    i++;
  }
  if (!vars.length) fail(`${where}: a loop starts with its state: \`let mut x := …\``);
  const f = at(i, "the `for` line");
  const fm = new RegExp(`^for\\s+(${PLAIN})\\s+in\\s+(.+?)\\s+do$`, "u").exec(f.t);
  if (!fm) fail(`${where}: cannot read \`${f.t}\`: the stepper runs one \`for x in <list> do\``);
  // `_` is Lean's own way to name an element not used: it stays out of scope here too.
  const x = fm![1]! === "_" ? "_" : ownName(fm![1]!);
  if (vars.some((v) => v.name === x)) fail(`${where}: \`${x}\` is already the name of a variable of the loop`);
  i++;
  const body: LoopStmt[] = [];
  const inner = rows[i] ? indent(rows[i]!.l) : 0;
  if (inner <= top) fail(`${where}: the \`for\` loop needs its body, indented under it`);
  const target = (v: string) => (vars.some((x) => x.name === v) ? v : fail(`${where}: \`${v}\` is not one of the loop's \`let mut\` variables, so it cannot be changed`));
  let bodyEnd = f.line;
  while (rows[i] && indent(rows[i]!.l) > top) {
    const r = rows[i]!;
    if (indent(r.l) !== inner) fail(`${where}: the loop's body is indented alike, one change to a line, and \`${r.t}\` is not`);
    const m = assign(r.t);
    if (/^if\b/.test(r.t)) {
      const p = new Parser(lex(r.t));
      p.take("if");
      const c = p.expr();
      p.take("then");
      const one = (): { v: string; e: Expr } => {
        const v = p.peek();
        if (v?.kind !== "id" || KEYWORDS.has(v.text)) fail(`${where}: after \`then\` or \`else\`, write one change: \`v := …\``);
        p.i++;
        p.take(":=");
        return { v: target(v!.text), e: p.expr() };
      };
      const then = one();
      let otherwise: { v: string; e: Expr } | null = null;
      if (p.is("else")) {
        p.i++;
        otherwise = one();
      }
      if (!p.done()) fail(`${where}: cannot read \`${r.t}\``);
      body.push({ k: "if", c, then, else: otherwise, line: r.line });
    } else if (m) body.push({ k: "set", v: target(m[1]!), e: parseExpr(m[2]!), line: r.line });
    else fail(`${where}: cannot read \`${r.t}\` in the loop: the stepper runs \`v := …\` and \`if … then v := …\` (no \`while\`, \`break\`, \`return\` or nested loop)`);
    bodyEnd = r.line;
    i++;
  }
  const r = at(i, "the `return` line");
  const rm = /^return\s+(.+)$/.exec(r.t);
  if (!rm) fail(`${where}: cannot read \`${r.t}\`: after its loop, the definition ends with \`return …\``);
  if (rows[i + 1]) fail(`${where}: nothing comes after \`return\`, and \`${rows[i + 1]!.t}\` does`);
  return { vars, x, list: parseExpr(fm![2]!), forLine: f.line, bodyEnd, body, ret: parseExpr(rm![1]!), retLine: r.line };
}

/** Read a program: its `def`s and `inductive`s. A `theorem` or `lemma` is
 *  left for Lean (it may be what the shown proof uses) and not run. */
export function parseProgram(source: string): Program {
  const program: Program = { defs: new Map(), ctors: new Map(), types: new Map() };
  const defs: { name: string; header: Tok[]; caseLines: { text: string; line: number }[]; body: Tok[] | null; line: number; measure: Expr | null; loop: Loop | null }[] = [];
  leanLike(source, "`program`");
  // Lean reads `\r\n` as a line break; the lines below are split on `\n`.
  source = source.replace(/\r\n/g, "\n");
  for (const decl of declarations(source)) {
    // An attribute (`@[simp]`) changes nothing the stepper runs.
    const attribute = /^@\[[^\]]*\]\s*/.exec(decl.text)?.[0] ?? "";
    // An attribute reaches Lean as written, unread by the lexer: only a few, by name.
    if (attribute && !/^@\[\s*(simp|reducible)(\s*,\s*(simp|reducible))*\s*\]\s*$/.test(attribute)) fail(`the stepper takes the attributes \`@[simp]\` and \`@[reducible]\` only, not \`${attribute.trim()}\``);
    const lines = decl.text.slice(attribute.length).split("\n");
    if (attribute && !/^\s*def\b/.test(lines[0]!.trim() ? lines[0]! : (lines.find((l) => l.trim()) ?? ""))) fail("an attribute (`@[simp]`) belongs to a `def`");
    const line0 = decl.line + (attribute.match(/\n/g)?.length ?? 0);
    const first = lines[0]!.trim();
    // The whole first word, as Lean reads a name: `def'` or `def.x` is a name to Lean, not `def`.
    const keyword = new RegExp(`^${NAME}`, "u").exec(first)?.[0] ?? "";
    // A `theorem` or `lemma` here would reach Lean exactly as written,
    // unread by this parser (and anything indented under it, unread too):
    // the proof belongs in `proof`, which is read in full.
    if (keyword === "theorem" || keyword === "lemma") fail(`the stepper does not run a \`${keyword}\` written in \`program\`: write the proof with \`proof\` instead`);
    // `termination_by` and `decreasing_by` end a definition: what shrinks,
    // which the stepper shows at each call (parsed in full, like the body),
    // and the tactics that prove it does. Those tactics reach Lean as
    // written, outside any brackets, where an indented command would be
    // read as a command of its own (an `axiom`, an `elab`, a `macro_rules`
    // redefining the very tactic the values are checked with): so they are
    // not held to escapesIn, which is made for a body inside brackets, but
    // must be one of the few lines in DECREASING.
    const endAt = lines.findIndex((l) => /^\s*(termination_by|decreasing_by)\b/.test(l));
    let measureText: string | null = null;
    if (endAt >= 0) {
      if (keyword !== "def") fail("`termination_by` belongs to a `def`");
      const tail = lines.splice(endAt).join("\n");
      const by = /^\s*termination_by\b([\s\S]*?)(?=^\s*decreasing_by\b|$(?![\s\S]))/m.exec(tail);
      if (!by) fail("`decreasing_by` needs a `termination_by` before it: say what shrinks");
      measureText = by![1]!.trim();
      if (!measureText) fail("`termination_by` needs what shrinks: `termination_by hi - lo`");
      // `termination_by structural x` asks Lean for structural recursion: a keyword to Lean, a name here.
      if (/^structural\b/.test(measureText)) fail("`termination_by structural` is not run by the stepper: write the measure itself");
      if (/^[^:]*=>/.test(measureText)) fail("write `termination_by` on a definition whose arguments are named before the colon, without `x =>`");
      const decreasing = /^\s*decreasing_by\b([\s\S]*)$/m.exec(tail)?.[1];
      if (decreasing !== undefined) {
        const steps = decreasing.split(/\n|;/).map((l) => l.trim().replace(/\s+/g, " ")).filter(Boolean);
        const odd = steps.find((l) => !DECREASING.has(l));
        if (!steps.length) fail("`decreasing_by` needs its tactics: `decreasing_by all_goals omega`");
        if (odd !== undefined) fail(`\`decreasing_by\`: the stepper takes ${[...DECREASING].map((t) => `\`${t}\``).join(", ")}, one per line, and not \`${odd}\``);
      }
    }
    // A loop: `def f (n : ℕ) : ℕ := Id.run do`, its lines read one by one.
    if (keyword === "def" && /:=\s*Id\.run\s+do\s*$/.test(first)) {
      if (measureText !== null) fail("a loop does not take `termination_by`: it stops when its list ends");
      const toks = lex(lines[0]!);
      const assign = toks.findIndex((t) => t.text === ":=");
      // Nothing but `Id.run do` after the `:=`: anything there would reach Lean unread.
      if (toks.length !== assign + 3 || toks[assign + 1]!.text !== "Id.run" || toks[assign + 2]!.text !== "do") fail(`\`${first}\`: a loop's definition ends its first line with \`:= Id.run do\` and nothing else`);
      const name = toks[1]?.kind === "id" ? toks[1].text : fail(`\`${first}\`: \`def\` needs a name`);
      ownName(name);
      // Lean reads \`def Foo.f\`'s body inside namespace \`Foo\`, where a name may be \`Foo\`'s own; the stepper reads every name at the top.
      if (name.includes(".")) fail(`\`${name}\`: a loop's name has no dot (Lean would read its body inside \`${name.slice(0, name.lastIndexOf("."))}\`)`);
      defs.push({ name, header: toks.slice(2, assign), caseLines: [], body: null, line: line0, measure: null, loop: readLoop(name, lines.slice(1), line0 + 1) });
      continue;
    }
    // In Lean a line break ends a `let`'s value; the parser reads one line.
    for (const [n, l] of lines.entries()) if (/^\s*let\b/.test(l) && !/;\s*$/.test(l)) lines[n] = `${l} ;`;
    if (keyword === "inductive") {
      const m = new RegExp(`^inductive\\s+(${PLAIN})\\s*(?::\\s*Type\\s*)?(?:where)?\\s*$`, "u").exec(first);
      if (!m) fail(`cannot read \`${first}\`: write \`inductive Name where\`, then one \`| ctor …\` line per constructor`);
      const type = ownName(m![1]!);
      if (program.types.has(type) || program.defs.has(type)) fail(`\`${type}\` is declared twice`);
      const ctors: CtorInfo[] = [];
      for (const line of lines.slice(1)) {
        const t = line.trim();
        if (!t) continue;
        // Unread by the lexer, so held to its one form: class names.
        if (/^deriving\b/.test(t)) {
          if (!/^deriving\s+[A-Za-z_][A-Za-z0-9_]*(\s*,\s*[A-Za-z_][A-Za-z0-9_]*)*$/.test(t)) fail(`cannot read \`${t}\`: write \`deriving DecidableEq\`, class names separated by commas`);
          for (const c of t.slice("deriving".length).split(",")) ownName(c.trim());
          continue;
        }
        if (!t.startsWith("|")) fail(`in \`${type}\`, cannot read \`${t}\``);
        const p = new Parser(lex(t.slice(1)));
        const name = p.peek();
        if (name?.kind !== "id") fail(`in \`${type}\`, a constructor needs a name: \`${t}\``);
        p.i++;
        const fields = binders(p).map((b) => b.type);
        if (p.is(":")) {
          p.i++;
          const rest = p.toks.slice(p.i);
          fields.push(...arrowArgs(rest));
          const result = text(rest).split("→").pop()!.trim();
          if (result !== type) fail(`the constructor \`${name!.text}\` must make a \`${type}\`, not \`${result}\``);
        } else if (!p.done()) fail(`in \`${type}\`, cannot read \`${t}\``);
        const info = { type, name: ownName(name!.text), fields };
        ctors.push(info);
        program.ctors.set(`${type}.${info.name}`, info);
      }
      if (!ctors.length) fail(`\`${type}\` has no constructors`);
      program.types.set(type, ctors);
      continue;
    }
    if (keyword !== "def") fail(`the stepper runs \`def\` and \`inductive\` only, not \`${first.split(/\s/)[0]}\``);
    // The header runs up to `:=`, or up to the first `|` line.
    const caseAt = lines.findIndex((l, i) => i > 0 && l.trim().startsWith("|"));
    const headerText = (caseAt < 0 ? lines : lines.slice(0, caseAt)).join("\n");
    const toks = lex(headerText);
    const assign = toks.findIndex((t) => t.text === ":=");
    const header = assign < 0 ? toks : toks.slice(0, assign);
    const body = assign < 0 ? null : toks.slice(assign + 1);
    if ((caseAt < 0) === (body === null)) fail(`\`${first}\`: a definition is either \`:= body\` or a list of \`| cases => …\`, one of the two`);
    const caseLines: { text: string; line: number }[] = [];
    if (caseAt >= 0)
      for (const [i, l] of lines.slice(caseAt).entries()) {
        if (l.trim().startsWith("|")) caseLines.push({ text: l.trim().slice(1), line: line0 + caseAt + i });
        else if (l.trim()) caseLines[caseLines.length - 1]!.text += " " + l.trim();
      }
    const name = header[1]?.text;
    if (!name || header[1]!.kind !== "id") fail(`\`${first}\`: \`def\` needs a name`);
    ownName(name!);
    if (measureText !== null && caseAt >= 0) fail(`\`${name}\`: \`termination_by\` is run here on a definition by \`:=\`, with its arguments named before the colon`);
    defs.push({ name: name!, header: header.slice(2), caseLines, body, line: line0, measure: measureText === null ? null : parseExpr(measureText), loop: null });
  }
  // Signatures first, so a case may name a function defined below it.
  for (const d of defs) {
    if (program.defs.has(d.name) || program.types.has(d.name)) fail(`\`${d.name}\` is declared twice`);
    const p = new Parser(d.header);
    const bound = binders(p);
    const named = bound.map((b) => b.name);
    p.take(":");
    const after = p.toks.slice(p.i);
    const arrowTypes = arrowArgs(after);
    const arrows = arrowTypes.length;
    if ((d.body || d.loop) && arrows) fail(`\`${d.name}\`: with \`:=\` its arguments are named before the colon, as \`(xs : List ℕ)\``);
    const result = text(topSplit(after.map((t) => (t.text === "->" ? { ...t, text: "→" } : t)), "→").pop()!);
    program.defs.set(d.name, { name: d.name, params: named, arity: named.length + arrows, types: [...bound.map((b) => b.type), ...arrowTypes], result, cases: null, body: null, line: d.line, measure: d.measure, measureText: d.measure && showExpr(d.measure), loop: d.loop });
  }
  for (const c of program.ctors.values())
    for (const type of c.fields) if (!knownType(program, type)) fail(`\`${c.type}.${c.name}\`: the stepper runs ℕ, Bool, lists and the program's own inductive types, not \`${type}\``);
  for (const def of program.defs.values())
    for (const type of [...def.types, def.result])
      if (!knownType(program, type)) fail(`\`${def.name}\`: the stepper runs ℕ, Bool, lists and the program's own inductive types, not \`${type}\``);
  for (const d of defs) {
    const def = program.defs.get(d.name)!;
    if (d.body) {
      def.body = parseExpr(text(d.body));
      continue;
    }
    if (d.loop) continue;
    const arrows = def.arity - def.params.length;
    def.cases = d.caseLines.map(({ text: t, line }) => {
      const toks = lex(t);
      const arrow = toks.findIndex((x) => x.text === "=>");
      if (arrow < 0) fail(`\`${d.name}\`: a case needs \`=>\`: \`| ${t}\``);
      const pats = topSplit(toks.slice(0, arrow), ",");
      if (pats.length !== arrows) fail(`\`${d.name}\` takes ${arrows} argument${arrows === 1 ? "" : "s"} by cases, and \`| ${text(toks.slice(0, arrow))}\` has ${pats.length}`);
      return { text: text(toks.slice(0, arrow)), pats: pats.map((q) => toPattern(program, parseExpr(text(q)))), rhs: parseExpr(text(toks.slice(arrow + 1))), line };
    });
  }
  // Every name resolved now, not when a call reaches it: the program goes
  // to Lean as written, and a branch no call takes (or a measure, or a
  // case) must not carry what Lean would read as a command (`run_cmd …`).
  for (const def of program.defs.values()) {
    const params = new Set(def.params);
    if (def.body) resolve(program, def.body, params);
    if (def.measure) resolve(program, def.measure, params);
    for (const c of def.cases ?? []) {
      const scope = new Set(params);
      for (const p of c.pats) patNames(p, scope);
      resolve(program, c.rhs, scope);
    }
    if (def.loop) {
      const scope = new Set(params);
      for (const v of def.loop.vars) {
        if (params.has(v.name)) fail(`\`${def.name}\`: \`${v.name}\` is already an argument's name`);
        resolve(program, v.init, scope);
        scope.add(v.name);
      }
      if (params.has(def.loop.x)) fail(`\`${def.name}\`: \`${def.loop.x}\` is already an argument's name`);
      resolve(program, def.loop.list, scope);
      const inner = def.loop.x === "_" ? new Set(scope) : new Set(scope).add(def.loop.x);
      for (const st of def.loop.body) for (const e of st.k === "set" ? [st.e] : [st.c, st.then.e, ...(st.else ? [st.else.e] : [])]) resolve(program, e, inner);
      resolve(program, def.loop.ret, scope);
    }
  }
  return program;
}

/** A type as written, without the brackets round it. */
const bare = (type: string): string => {
  const t = type.replace(/\s+/g, " ").trim();
  return /^\(.*\)$/.test(t) ? bare(t.slice(1, -1)) : t;
};

function knownType(program: Program, type: string): boolean {
  const t = bare(type);
  if (/^(ℕ|Nat|Bool)$/.test(t)) return true;
  const list = /^List (.+)$/.exec(t);
  return list ? knownType(program, list[1]!) : program.types.has(t);
}

/** Whether a value is one of the type: the evaluator has no types of its own, so each call's arguments and result are held to the definition's. */
function conforms(type: string, v: Value): boolean {
  const t = bare(type);
  if (/^(ℕ|Nat)$/.test(t)) return typeof v === "number";
  if (t === "Bool") return typeof v === "boolean";
  const list = /^List (.+)$/.exec(t);
  if (list) return Array.isArray(v) && v.every((x) => conforms(list[1]!, x));
  return typeof v === "object" && !Array.isArray(v) && (v as Ctor).type === t;
}

function ctorOf(program: Program, name: string): CtorInfo | null {
  if (name.startsWith(".")) {
    const all = [...program.ctors.values()].filter((c) => c.name === name.slice(1));
    if (all.length > 1) fail(`\`${name}\` could be a constructor of ${all.map((c) => c.type).join(" or ")}: write \`${all[0]!.type}${name}\``);
    if (!all.length) fail(`no constructor \`${name}\``);
    return all[0]!;
  }
  return program.ctors.get(name) ?? null;
}

function toPattern(program: Program, e: Expr): Pat {
  switch (e.k) {
    case "num":
      return { k: "num", n: e.n };
    case "bool":
      return { k: "bool", b: e.b };
    case "var": {
      if (e.name === "_") return { k: "any" };
      const c = e.name.includes(".") ? ctorOf(program, e.name) : null;
      if (c) {
        if (c.fields.length) fail(`the pattern \`${e.name}\` needs its ${c.fields.length} fields`);
        return { k: "ctor", ctor: c, args: [] };
      }
      if (e.name.includes(".")) fail(`no constructor \`${e.name}\``);
      if (LEAN_WORDS.has(e.name)) fail(`\`${e.name}\` is one of Lean's keywords and cannot name a variable`);
      return { k: "var", name: e.name };
    }
    case "list":
      return e.items.reduceRight<Pat>((t, h) => ({ k: "cons", h: toPattern(program, h), t }), { k: "nil" });
    case "bin":
      if (e.op === "::") return { k: "cons", h: toPattern(program, e.l), t: toPattern(program, e.r) };
      if (e.op === "+" && e.r.k === "num") return { k: "succ", p: toPattern(program, e.l), plus: e.r.n };
      break;
    case "app": {
      const c = ctorOf(program, e.fn);
      if (!c) break;
      if (c.fields.length !== e.args.length) fail(`the pattern \`${e.fn}\` needs ${c.fields.length} fields, not ${e.args.length}`);
      return { k: "ctor", ctor: c, args: e.args.map((a) => toPattern(program, a)) };
    }
  }
  return fail(`\`${showExpr(e)}\` is not a pattern the stepper reads`);
}

function match(p: Pat, v: Value, out: [string, Value][]): boolean {
  switch (p.k) {
    case "any":
      return true;
    case "var":
      out.push([p.name, v]);
      return true;
    case "num":
      return v === p.n;
    case "succ":
      return typeof v === "number" && v >= p.plus && match(p.p, v - p.plus, out);
    case "bool":
      return v === p.b;
    case "nil":
      return Array.isArray(v) && v.length === 0;
    case "cons":
      return Array.isArray(v) && v.length > 0 && match(p.h, v[0]!, out) && match(p.t, v.slice(1), out);
    case "ctor": {
      if (!isCtor(v) || v.type !== p.ctor.type || v.ctor !== p.ctor.name) return false;
      return p.args.every((a, i) => match(a, v.args[i]!, out));
    }
  }
}

// ---------------------------------------------------------------- values

const isCtor = (v: Value): v is Ctor => typeof v === "object" && !Array.isArray(v);

export function sameValue(a: Value, b: Value): boolean {
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => sameValue(x, b[i]!));
  if (isCtor(a)) return isCtor(b) && !Array.isArray(b) && a.type === b.type && a.ctor === b.ctor && a.args.every((x, i) => sameValue(x, b.args[i]!));
  return a === b;
}

/** A value as Lean would write it: `[1, 2]`, `.node .leaf 1 .leaf`, or with
 *  `lean`, in full (`BTree.node BTree.leaf 1 BTree.leaf`), for Lean to read. */
export function showValue(v: Value, lean = false, nested = false): string {
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return `[${v.map((x) => showValue(x, lean)).join(", ")}]`;
  const c = v as Ctor;
  const head = lean ? `${c.type}.${c.ctor}` : `.${c.ctor}`;
  if (!c.args.length) return head;
  const s = `${head} ${c.args.map((a) => showValue(a, lean, true)).join(" ")}`;
  return nested ? `(${s})` : s;
}

/** The constructor a value is made with, by the name an induction's case uses. */
export function caseName(v: Value): string {
  if (typeof v === "number") return v === 0 ? "zero" : "succ";
  if (typeof v === "boolean") return String(v);
  if (Array.isArray(v)) return v.length ? "cons" : "nil";
  return (v as Ctor).ctor;
}

// ---------------------------------------------------------------- showing expressions

const PREC: Record<string, number> = Object.fromEntries(Object.entries(INFIX).map(([op, [l]]) => [op, l]));

/** An expression as Lean text, with variables replaced by values from `env`
 *  and the calls in `fill` by what they came to. */
export function showExpr(e: Expr, env?: ReadonlyMap<string, Value>, fill?: (e: Expr) => Value | undefined, min = 0): string {
  const filled = fill?.(e);
  if (filled !== undefined) return wrapValue(filled, min);
  const go = (x: Expr, m: number) => showExpr(x, env, fill, m);
  switch (e.k) {
    case "num":
      return String(e.n);
    case "bool":
      return String(e.b);
    case "var":
      return env?.has(e.name) ? wrapValue(env.get(e.name)!, min) : e.name;
    case "list":
      return `[${e.items.map((x) => go(x, 0)).join(", ")}]`;
    case "app": {
      const s = `${e.fn} ${e.args.map((a) => go(a, 1024)).join(" ")}`;
      return min > 1000 ? `(${s})` : s;
    }
    case "not": {
      const s = `¬${go(e.e, 40)}`;
      return min > 40 ? `(${s})` : s;
    }
    case "if": {
      const s = `if ${e.h ? `${e.h} : ` : ""}${go(e.c, 0)} then ${go(e.t, 0)} else ${go(e.e, 0)}`;
      return min > 0 ? `(${s})` : s;
    }
    case "let": {
      // The let's own name is not replaced in its body: its value is shown as written, with the call's arguments put in.
      const inner = env && new Map(env);
      inner?.delete(e.name);
      const s = `let ${e.name} := ${go(e.v, 0)}; ${showExpr(e.body, inner, fill, 0)}`;
      return min > 0 ? `(${s})` : s;
    }
    case "bin": {
      const [l, r] = INFIX[e.op]!;
      const s = `${go(e.l, l === r ? l + 1 : l)} ${e.op} ${go(e.r, r)}`;
      return min > PREC[e.op]! ? `(${s})` : s;
    }
  }
}

function wrapValue(v: Value, min: number): string {
  const s = showValue(v);
  return min > 1000 && isCtor(v) && v.args.length ? `(${s})` : s;
}

// ---------------------------------------------------------------- running

/** A call of a followed function: one node of the tree. */
export interface CallNode {
  id: number;
  kind: "call";
  fn: string;
  args: Value[];
  parent: number | null;
  children: number[];
  /** Which case of the definition matched, or null for a definition by one body. */
  case: number | null;
  /** The program line the matched case (or the definition) is on, 0-based. */
  line: number;
  /** The names the case's patterns gave, with their values. */
  bindings: [string, Value][];
  /** What the call becomes: the case's right-hand side. */
  rhs: Expr;
  /** The calls inside `rhs` that became children, by their place in it. */
  filled: Map<Expr, number>;
  result?: Value;
  /** The value of what shrinks (`termination_by`) at this call. */
  measure?: Value;
}

/** A call of a function written as a loop: its passes are its children. */
export interface LoopNode {
  id: number;
  kind: "loop";
  fn: string;
  args: Value[];
  parent: number | null;
  /** The passes, in order. */
  children: number[];
  /** The state before the first pass, one value per `let mut`, in order. */
  start: Value[];
  /** The list the loop runs over. */
  list: Value[];
  /** Each variable's type, and the list's, as far as the values show (`List ?` for lists that stay empty). */
  kinds: string[];
  listKind: string;
  result?: Value;
}

/** One pass of a loop: its element, and the state before and after it. */
export interface PassNode {
  id: number;
  kind: "pass";
  parent: number;
  /** Passes done once this one is: 1 for the first. */
  k: number;
  x: Value;
  before: Value[];
  after: Value[];
}

export type TraceNode = CallNode | LoopNode | PassNode;

export interface Step {
  at: "enter" | "exit";
  node: number;
}

export interface Trace {
  program: Program;
  nodes: TraceNode[];
  steps: Step[];
  value: Value;
  /** The functions drawn as nodes. The property is about the first. */
  follow: string[];
  /** The call run, as written: `call` may draw none, one or several of it
   *  own calls as roots (`follow` leaving some functions undrawn), so this
   *  is what a header must say was run, not any one node. */
  call: string;
  /** Nodes with no parent: `follow` can draw more than one call of a
   *  function the top call makes, each its own root (a forest, not one
   *  tree), so a drawing must walk every one of these, not node 0 alone. */
  roots: number[];
}

/** At most this many calls are drawn. */
export const MAX_NODES = 40;
/** Work done (every call, drawn or not) before the stepper gives up. */
const BUDGET = 20000;
const DEPTH = 300;

interface Run {
  program: Program;
  follow: Set<string>;
  nodes: TraceNode[];
  steps: Step[];
  work: number;
  depth: number;
  /** Only the property's evaluation runs untraced. */
  traced: boolean;
}

/** A binding a later one shadows (a case pattern reusing a parameter's
 *  name) is dropped, keeping the one in scope: `new Map(bindings)` already
 *  gives the later one priority, so this changes only what is shown. */
function dedupeBindings(bindings: [string, Value][]): [string, Value][] {
  return bindings.filter(([k], i) => !bindings.slice(i + 1).some(([k2]) => k2 === k));
}

function call(run: Run, def: Def, args: Value[], parent: CallNode | null, site: Expr | null): Value {
  if (++run.work > BUDGET) fail(`the call takes more than ${BUDGET} steps; give it a smaller input`);
  if (++run.depth > DEPTH) fail(`the calls nest more than ${DEPTH} deep; give it a smaller input`);
  for (const [i, a] of args.entries()) if (!conforms(def.types[i]!, a)) fail(`\`${def.name}\` takes a \`${def.types[i]}\` there, and is given \`${showValue(a)}\``);
  try {
    if (def.loop) {
      const value = runLoop(run, def, def.loop, args, parent);
      if (!conforms(def.result, value)) fail(`\`${def.name}\` is declared to give a \`${def.result}\`, and gives \`${showValue(value)}\``);
      return value;
    }
    let rhs: Expr;
    let line = def.line;
    let index: number | null = null;
    const bindings: [string, Value][] = def.params.map((n, i) => [n, args[i]!]);
    if (def.cases) {
      const rest = args.slice(def.params.length);
      index = def.cases.findIndex((c) => {
        const got: [string, Value][] = [];
        if (!c.pats.every((p, i) => match(p, rest[i]!, got))) return false;
        bindings.push(...got);
        return true;
      });
      if (index < 0) fail(`no case of \`${def.name}\` matches \`${def.name} ${args.map((a) => wrapValue(a, 1024)).join(" ")}\``);
      rhs = def.cases[index]!.rhs;
      line = def.cases[index]!.line;
    } else rhs = def.body!;
    const drawn = run.traced && run.follow.has(def.name);
    let node: CallNode | null = null;
    if (drawn) {
      if (run.nodes.length >= MAX_NODES) fail(`the call makes more than ${MAX_NODES} calls to draw; give it a smaller input, or follow fewer functions`);
      node = { id: run.nodes.length, kind: "call", fn: def.name, args, parent: parent?.id ?? null, children: [], case: index, line, bindings: dedupeBindings(bindings), rhs, filled: new Map() };
      if (def.measure) node.measure = evaluate({ ...run, nodes: [], steps: [], traced: false }, def.measure, new Map(bindings), null, false);
      run.nodes.push(node);
      if (parent) {
        parent.children.push(node.id);
        if (site) parent.filled.set(site, node.id);
      }
      run.steps.push({ at: "enter", node: node.id });
    }
    const value = evaluate(run, rhs, new Map(bindings), node ?? parent, node !== null);
    if (!conforms(def.result, value)) fail(`\`${def.name}\` is declared to give a \`${def.result}\`, and gives \`${showValue(value)}\``);
    if (node) {
      node.result = value;
      run.steps.push({ at: "exit", node: node.id });
    }
    return value;
  } finally {
    run.depth--;
  }
}

/** A loop's call: the state set up, each pass run in turn, the `return`. Nothing
 *  inside a loop is drawn as a call: the passes are what it shows. */
function runLoop(run: Run, def: Def, loop: Loop, args: Value[], parent: CallNode | null): Value {
  const drawn = run.traced && run.follow.has(def.name);
  const was = run.traced;
  run.traced = false;
  try {
    const env = new Map<string, Value>(def.params.map((n, i) => [n, args[i]!]));
    const ev = (e: Expr) => evaluate(run, e, env, null, false);
    // A variable keeps one type. Lean types it from every value it is
    // given, so `let mut s := 0` then `s := true` makes `0` a Bool to Lean
    // (Mathlib gives Bool a 0), while here it would be drawn as a number.
    const kinds = new Map<string, string>();
    const keep = (name: string, v: Value) => {
      const was = kinds.get(name);
      const now = was === undefined ? kindOf(v) : unify(was, kindOf(v));
      if (now === null) fail(`\`${name}\` holds a \`${typeText(was!)}\` and is given \`${showValue(v)}\`: a loop's variable keeps one type`);
      kinds.set(name, now!);
      env.set(name, v);
    };
    for (const v of loop.vars) keep(v.name, ev(v.init));
    const list = ev(loop.list);
    if (!Array.isArray(list)) return fail(`\`for\` runs over a list, and \`${showExpr(loop.list)}\` is \`${showValue(list)}\``);
    const state = () => loop.vars.map((v) => env.get(v.name)!);
    let node: LoopNode | null = null;
    if (drawn) {
      if (list.length > MAX_PASSES) fail(`the loop makes ${list.length} passes, more than the ${MAX_PASSES} the stepper draws; give it a smaller input`);
      node = { id: run.nodes.length, kind: "loop", fn: def.name, args, parent: parent?.id ?? null, children: [], start: state(), list, kinds: [], listKind: kindOf(list) };
      run.nodes.push(node);
      if (parent) parent.children.push(node.id);
      run.steps.push({ at: "enter", node: node.id });
    }
    for (const [k, x] of list.entries()) {
      if (++run.work > BUDGET) fail(`the call takes more than ${BUDGET} steps; give it a smaller input`);
      const before = state();
      env.set(loop.x, x);
      for (const st of loop.body) {
        const change = st.k === "set" ? st : truth(ev(st.c), "`if`") ? st.then : st.else;
        if (change) keep(change.v, ev(change.e));
      }
      env.delete(loop.x);
      if (node) {
        const pass: PassNode = { id: run.nodes.length, kind: "pass", parent: node.id, k: k + 1, x, before, after: state() };
        run.nodes.push(pass);
        node.children.push(pass.id);
        run.steps.push({ at: "enter", node: pass.id });
      }
    }
    const value = ev(loop.ret);
    if (node) {
      node.kinds = loop.vars.map((v) => kinds.get(v.name)!);
      node.result = value;
      run.steps.push({ at: "exit", node: node.id });
    }
    return value;
  } finally {
    run.traced = was;
  }
}

/** The fold a loop is (lii-0lv.3.2: Level 7 proves a loop by its fold), when
 *  it has one variable and one change a pass: for `s := s + i` over
 *  `List.range n` from `s := 0`, the list `List.range n`, the function
 *  `fun s i => s + i` and the start `0`, in the program's own names. */
export function foldOf(loop: Loop): { list: string; fn: string; init: string } | null {
  if (loop.vars.length !== 1 || loop.body.length !== 1) return null;
  const v = loop.vars[0]!;
  const st = loop.body[0]!;
  const body = st.k === "set" ? showExpr(st.e) : `if ${showExpr(st.c)} then ${showExpr(st.then.e)} else ${st.else ? showExpr(st.else.e) : v.name}`;
  return { list: showExpr(loop.list, undefined, undefined, 1024), fn: `fun ${v.name} ${loop.x} => ${body}`, init: showExpr(v.init, undefined, undefined, 1024) };
}

/** A value's type, as far as it shows: `List ?` for an empty list. */
function kindOf(v: Value): string {
  if (typeof v === "number") return "ℕ";
  if (typeof v === "boolean") return "Bool";
  if (Array.isArray(v)) {
    let elem: string | null = "?";
    for (const x of v) elem = elem === null ? null : unify(elem, kindOf(x));
    return elem === null ? "mixed" : `List ${elem}`;
  }
  return (v as Ctor).type;
}

/** A kind as Lean writes the type: `List (List ℕ)`, an element that is itself a list in brackets. */
function typeText(kind: string): string {
  if (!kind.startsWith("List ")) return kind;
  const elem = typeText(kind.slice(5));
  return `List ${elem.includes(" ") ? `(${elem})` : elem}`;
}

/** Two types as far as they show, made one (`List ?` and `List ℕ` are), or null where they differ. */
function unify(a: string, b: string): string | null {
  if (a === "mixed" || b === "mixed") return null;
  if (a === "?") return b;
  if (b === "?") return a;
  if (a.startsWith("List ") && b.startsWith("List ")) {
    const e = unify(a.slice(5), b.slice(5));
    return e === null ? null : `List ${e}`;
  }
  return a === b ? a : null;
}

/** The state of a loop after `k` passes. */
export function stateAt(t: Trace, loop: LoopNode, k: number): Value[] {
  return k === 0 ? loop.start : (t.nodes[loop.children[k - 1]!] as PassNode).after;
}

const nat = (v: Value, op: string): number => (typeof v === "number" ? v : fail(`\`${op}\` needs numbers, and got \`${showValue(v)}\``));
const truth = (v: Value, what: string): boolean => (typeof v === "boolean" ? v : fail(`${what} needs true or false, and got \`${showValue(v)}\``));
const safe = (n: number): number => (Number.isSafeInteger(n) ? n : fail("a number grew too large to show"));

/** `own`: this expression is the node's own right-hand side (not inside another function's body), so its calls are recorded as its children's places. */
function evaluate(run: Run, e: Expr, env: Map<string, Value>, node: CallNode | null, own: boolean): Value {
  const ev = (x: Expr) => evaluate(run, x, env, node, own);
  switch (e.k) {
    case "num":
      return e.n;
    case "bool":
      return e.b;
    case "list":
      return e.items.map(ev);
    case "var": {
      if (env.has(e.name)) return env.get(e.name)!;
      const def = run.program.defs.get(e.name);
      if (def && def.arity === 0) return call(run, def, [], node, own ? e : null);
      const c = e.name.includes(".") ? ctorOf(run.program, e.name) : null;
      if (c && !c.fields.length) return { type: c.type, ctor: c.name, args: [] };
      return fail(def ? `\`${e.name}\` needs ${def.arity} argument${def.arity === 1 ? "" : "s"}` : `\`${e.name}\` is not defined`);
    }
    case "app": {
      const args = e.args.map(ev);
      const def = run.program.defs.get(e.fn);
      if (def) {
        if (args.length !== def.arity) fail(`\`${e.fn}\` takes ${def.arity} argument${def.arity === 1 ? "" : "s"}, and is given ${args.length}`);
        return call(run, def, args, node, own ? e : null);
      }
      if (e.fn === RANGE) {
        const n = nat(args[0]!, RANGE);
        if (n > BUDGET) fail(`\`${RANGE} ${n}\` is too long a list for the stepper`);
        return Array.from({ length: n }, (_, i) => i);
      }
      const c = e.fn.includes(".") ? ctorOf(run.program, e.fn) : null;
      if (c) {
        if (args.length !== c.fields.length) fail(`\`${e.fn}\` takes ${c.fields.length} fields, and is given ${args.length}`);
        return { type: c.type, ctor: c.name, args };
      }
      return fail(env.has(e.fn) ? `\`${e.fn}\` is a value, not a function` : `\`${e.fn}\` is not defined`);
    }
    case "not":
      return !truth(ev(e.e), "`¬`");
    case "if":
      return truth(ev(e.c), "`if`") ? ev(e.t) : ev(e.e);
    case "let":
      return evaluate(run, e.body, new Map(env).set(e.name, ev(e.v)), node, own);
    case "bin": {
      if (e.op === "&&" || e.op === "∧") return truth(ev(e.l), `\`${e.op}\``) && truth(ev(e.r), `\`${e.op}\``);
      if (e.op === "||" || e.op === "∨") return truth(ev(e.l), `\`${e.op}\``) || truth(ev(e.r), `\`${e.op}\``);
      const l = ev(e.l);
      const r = ev(e.r);
      switch (e.op) {
        case "=":
        case "≠":
          // Lean compares two values of one type: `s = true` with `s` holding 0 makes `s` a Bool to Lean (Mathlib's 0), not the number drawn here.
          if (unify(kindOf(l), kindOf(r)) === null) fail(`\`${e.op}\` compares \`${showValue(l)}\` with \`${showValue(r)}\`, values of two types`);
          return e.op === "=" ? sameValue(l, r) : !sameValue(l, r);
        case "::":
          return Array.isArray(r) ? [l, ...r] : fail(`\`::\` puts an element on a list, and \`${showValue(r)}\` is not one`);
        case "++":
          return Array.isArray(l) && Array.isArray(r) ? [...l, ...r] : fail("`++` joins two lists");
        case "+":
          return safe(nat(l, "+") + nat(r, "+"));
        // ℕ's subtraction stops at 0, its division rounds down and a division by 0 is 0, as in Lean.
        case "-":
          return Math.max(0, nat(l, "-") - nat(r, "-"));
        case "*":
          return safe(nat(l, "*") * nat(r, "*"));
        case "/":
          return nat(r, "/") === 0 ? 0 : Math.floor(nat(l, "/") / (r as number));
        case "%":
          return nat(r, "%") === 0 ? nat(l, "%") : nat(l, "%") % (r as number);
        case "^":
          return safe(nat(l, "^") ** nat(r, "^"));
        case "<":
          return nat(l, "<") < nat(r, "<");
        case "≤":
          return nat(l, "≤") <= nat(r, "≤");
        case ">":
          return nat(l, ">") > nat(r, ">");
        case "≥":
          return nat(l, "≥") >= nat(r, "≥");
      }
      return fail(`\`${e.op}\` is not something the stepper runs`);
    }
  }
}

/** Run `call` in `program`, drawing the calls of `follow` (default: the function called). */
export function trace(program: Program, callText: string, follow?: readonly string[]): Trace {
  const e = parseExpr(callText);
  if (e.k !== "app" || !program.defs.has(e.fn)) fail(`\`call\` must be a function of the program applied to its arguments: \`${callText}\``);
  const head = (e as { fn: string }).fn;
  const names = follow?.length ? [...follow] : [head];
  for (const f of names) if (!program.defs.has(f)) fail(`\`follow\`: \`${f}\` is not a function of the program`);
  // A loop is drawn by its passes, on its own: not as a call among others.
  if (names.some((f) => program.defs.get(f)!.loop) && (names.length > 1 || !program.defs.get(head)!.loop)) fail("a loop is stepped through on its own: `call` calls it, and `follow` names nothing else");
  const run: Run = { program, follow: new Set(names), nodes: [], steps: [], work: 0, depth: 0, traced: true };
  const value = evaluate(run, e, new Map(), null, false);
  if (!run.nodes.length) fail(`\`${callText}\` makes no call to ${names.map((n) => `\`${n}\``).join(" or ")}`);
  if (run.nodes.filter((n) => n.kind === "loop").length > 1) fail(`\`${callText}\` runs the loop more than once: the stepper steps through one run of it`);
  const roots = run.nodes.filter((n) => n.parent === null).map((n) => n.id);
  return { program, nodes: run.nodes, steps: run.steps, value, follow: names, call: showExpr(e), roots };
}

/** Evaluate an expression in the program, with names bound, drawing nothing. */
export function evaluateIn(program: Program, e: Expr, env: ReadonlyMap<string, Value>): Value {
  return evaluate({ program, follow: new Set(), nodes: [], steps: [], work: 0, depth: 0, traced: false }, e, new Map(env), null, false);
}

// ---------------------------------------------------------------- what a step shows

export interface Frame {
  /** The node this step is about. */
  current: number;
  at: "enter" | "exit";
  /** Nodes on screen: entered by this step. */
  shown: Set<number>;
  /** Nodes that have returned by this step. */
  done: Set<number>;
}

export function frameAt(t: Trace, i: number): Frame {
  const at = Math.max(0, Math.min(i, t.steps.length - 1));
  const shown = new Set<number>();
  const done = new Set<number>();
  for (const s of t.steps.slice(0, at + 1)) (s.at === "enter" ? shown : done).add(s.node);
  return { current: t.steps[at]!.node, at: t.steps[at]!.at, shown, done };
}

/** A node's call as Lean text: `app [2] [3]`. */
export const callText = (n: CallNode | LoopNode): string => `${n.fn}${n.args.map((a) => ` ${wrapValue(a, 1024)}`).join("")}`;

/** What a node's call has become by this frame: its right-hand side with the
 *  names given their values and the calls that have returned replaced by
 *  their results. */
export function becomes(t: Trace, n: CallNode, done: ReadonlySet<number>): string {
  const byExpr = n.filled;
  return showExpr(n.rhs, new Map(n.bindings), (e) => {
    const child = byExpr.get(e);
    return child !== undefined && done.has(child) ? (t.nodes[child] as CallNode).result : undefined;
  });
}

// ---------------------------------------------------------------- the property and the proof

export interface Property {
  /** The statement's binders, which name the called function's arguments in order. */
  names: string[];
  /** Each binder's type, as written. */
  types: string[];
  binders: string;
  body: Expr;
  bodyText: string;
}

/** `(xs ys : List ℕ) : len (app xs ys) = len xs + len ys`. */
export function parseProperty(statement: string): Property {
  leanLike(statement, "`property`");
  const p = new Parser(lex(statement));
  const bs = binders(p);
  if (!bs.length) fail("`property` starts with its variables, as `(xs ys : List ℕ) :`");
  const bindersText = text(p.toks.slice(0, p.i));
  p.take(":");
  const bodyToks = p.toks.slice(p.i);
  const body = parseExpr(text(bodyToks));
  return { names: bs.map((b) => b.name), types: bs.map((b) => b.type), binders: bindersText, body, bodyText: text(bodyToks) };
}

export interface Holds {
  holds: boolean;
  /** For a relation, both sides' values: `3 = 2 + 1`. */
  sides: string | null;
}

/** The property at a node: its variables are the node's arguments. */
export function holdsAt(program: Program, prop: Property, args: readonly Value[]): Holds {
  const env = new Map(prop.names.map((n, i) => [n, args[i]!] as [string, Value]));
  const holds = truth(evaluateIn(program, prop.body, env), "`property`");
  const b = prop.body;
  const relation = b.k === "bin" && ["=", "≠", "<", "≤", ">", "≥"].includes(b.op);
  // Each side's value, shown with the +, - and * that are left visible, in
  // Lean's own brackets: `len [1, 2] + len [3]` reads `2 + 1`, and
  // `(len xs + 1) * 2`, where the brackets matter, keeps them. Anything
  // that is not one of those three operators is filled in with its value.
  const ARITH = new Set(["+", "-", "*"]);
  const fill = (x: Expr): Value | undefined => (x.k === "bin" && ARITH.has(x.op) ? undefined : evaluateIn(program, x, env));
  const side = (x: Expr): string => showExpr(x, env, fill);
  return { holds, sides: relation ? `${side(b.l)} ${b.op} ${side(b.r)}` : null };
}

export interface ProofCase {
  /** `nil`, `cons`, `leaf`, `node`. */
  name: string;
  /** The line of the proof it is on (0-based). */
  line: number;
  /** The names after the case's fields: its induction hypotheses. */
  hypotheses: string[];
}

export interface Induction {
  /** The variable the induction is on, and its place among the property's names. */
  variable: string;
  index: number;
  cases: ProofCase[];
  /** The column every case line starts at: a `|` written deeper (a `cases`
   *  or `match` inside a case's own tactics) is not one of these cases. */
  indent: number;
}

/** Field count of the constructor a case names, for the variable's type. */
function fieldCount(program: Program, type: string, name: string): { fields: number; recursive: number[] } | null {
  const t = type.replace(/\s+/g, " ").trim();
  if (/^(ℕ|Nat)$/.test(t)) return name === "zero" ? { fields: 0, recursive: [] } : name === "succ" ? { fields: 1, recursive: [0] } : null;
  if (/^List\b/.test(t)) return name === "nil" ? { fields: 0, recursive: [] } : name === "cons" ? { fields: 2, recursive: [1] } : null;
  const c = program.types.get(t)?.find((x) => x.name === name);
  return c ? { fields: c.fields.length, recursive: c.fields.flatMap((f, i) => (f.trim() === t ? [i] : [])) } : null;
}

/** The constructors of a type, by the names an induction's cases use. */
function caseNames(program: Program, type: string): string[] | null {
  const t = type.replace(/\s+/g, " ").trim();
  if (/^(ℕ|Nat)$/.test(t)) return ["zero", "succ"];
  if (/^List\b/.test(t)) return ["nil", "cons"];
  return program.types.get(t)?.map((c) => c.name) ?? null;
}

/** An `induction x with | c … => …` proof: which variable, and where each case is. */
export function readInduction(program: Program, prop: Property, statement: string, proof: string): Induction {
  const lines = proof.split("\n");
  const first = lines.findIndex((l) => l.trim());
  const m = /^induction\s+([\p{L}_][\p{L}\p{N}_']*)(?:\s+generalizing(?:\s+[\p{L}_][\p{L}\p{N}_']*)+)?\s+with\s*$/u.exec(lines[first]?.trim() ?? "");
  if (!m) fail("`proof` must start `induction x with`, a case on each line after it, so its cases can be set beside the calls");
  const variable = m![1]!;
  const index = prop.names.indexOf(variable);
  if (index < 0) fail(`\`proof\`: \`${variable}\` is not one of the property's variables`);
  const type = binders(new Parser(lex(statement))).find((b) => b.name === variable)!.type;
  const names = caseNames(program, type);
  if (!names) fail(`\`proof\`: the stepper cannot take apart a \`${type}\``);
  // Every case is written at one column, the first case's: a line indented
  // further is inside that case's own tactics (a nested `cases` or `match`
  // with `|` lines of its own), not another case of this induction.
  const indent = /^ */.exec(lines.slice(first + 1).find((l) => l.trim()) ?? "")![0].length;
  const cases: ProofCase[] = [];
  for (const [i, l] of lines.entries()) {
    if (i <= first || /^ */.exec(l)![0].length !== indent) continue;
    const c = /^\s*\|\s*([\p{L}_][\p{L}\p{N}_']*)((?:\s+[\p{L}_][\p{L}\p{N}_']*)*)\s*=>/u.exec(l);
    if (!c) continue;
    const name = c[1]!;
    const shape = fieldCount(program, type, name);
    if (!shape) fail(`\`proof\`: a \`${type}\` has no case \`${name}\`; its cases are ${names!.join(", ")}`);
    const bound = c[2]!.trim() ? c[2]!.trim().split(/\s+/) : [];
    cases.push({ name, line: i, hypotheses: bound.slice(shape!.fields) });
  }
  const missing = names!.filter((n) => !cases.some((c) => c.name === n));
  if (missing.length) fail(`\`proof\` has no case ${missing.map((n) => `\`${n}\``).join(" or ")}`);
  return { variable, index, cases, indent };
}

/** For a node, the proof's case its argument falls under, and which child call each induction hypothesis is about. */
export function proofCaseAt(t: Trace, ind: Induction, n: CallNode): { case: ProofCase; hypotheses: { name: string; node: number | null }[] } | null {
  const arg = n.args[ind.index];
  if (arg === undefined) return null;
  const c = ind.cases.find((x) => x.name === caseName(arg));
  if (!c) return null;
  // The parts of the argument an induction hypothesis is about: the tail of a list, the predecessor, the subtrees.
  const parts: Value[] = Array.isArray(arg) ? (arg.length ? [arg.slice(1)] : []) : typeof arg === "number" ? (arg > 0 ? [arg - 1] : []) : isCtor(arg as Value) ? (arg as Ctor).args.filter((a) => isCtor(a) && (a as Ctor).type === (arg as Ctor).type) : [];
  const used = new Set<number>();
  // Without `generalizing`, an induction hypothesis is about the same call
  // with every other argument held fixed: a child call where one of those
  // also moved (an accumulator, say) is not what the hypothesis names.
  const matches = (k: number, part: Value) => {
    const kid = t.nodes[k]!;
    if (kid.kind !== "call") return false;
    return !used.has(k) && kid.fn === n.fn && sameValue(kid.args[ind.index]!, part) && kid.args.every((a, i) => i === ind.index || sameValue(a, n.args[i]!));
  };
  const hypotheses = c.hypotheses.map((name, i) => {
    const part = parts[i];
    const child = part === undefined ? undefined : n.children.find((k) => matches(k, part));
    if (child !== undefined) used.add(child);
    return { name, node: child ?? null };
  });
  return { case: c, hypotheses };
}

// ---------------------------------------------------------------- the widget's parameters, read

export interface Stepper {
  trace: Trace;
  property: Property | null;
  induction: Induction | null;
  /** For a loop: the statement about its state after k passes, and the loop drawn. */
  invariant: Property | null;
  loop: LoopNode | null;
}

/** The calls of the function the property is about: a call or a loop's call, never a pass. */
export const calls = (t: Trace): (CallNode | LoopNode)[] => t.nodes.filter((n): n is CallNode | LoopNode => n.kind !== "pass" && n.fn === t.follow[0]);

/** The invariant after `k` passes: its variables are the function's arguments, then `k`, then the state. */
export function invariantAt(t: Trace, inv: Property, loop: LoopNode, k: number): Holds {
  return holdsAt(t.program, inv, [...loop.args, k, ...stateAt(t, loop, k)]);
}

/** Everything the widget needs from its parameters, or why it cannot be drawn. */
export function readStepper(params: Record<string, unknown>): Stepper | string {
  try {
    if (typeof params.program !== "string" || typeof params.call !== "string") return "`program` and `call` are needed";
    const program = parseProgram(params.program);
    const follow = Array.isArray(params.follow) ? (params.follow as string[]) : undefined;
    const t = trace(program, params.call, follow);
    const head = t.follow[0]!;
    let property: Property | null = null;
    let induction: Induction | null = null;
    if (typeof params.property === "string") {
      property = parseProperty(params.property);
      // Written to Lean as is: its names resolved now, as the program's are.
      resolve(program, property.body, new Set(property.names));
      for (const type of property.types) if (!knownType(program, type)) fail(`\`property\`: the stepper runs ℕ, Bool, lists and the program's own inductive types, not \`${type}\``);
      const arity = program.defs.get(head)!.arity;
      if (property.names.length !== arity) return `\`property\` names ${property.names.length} variable${property.names.length === 1 ? "" : "s"}, and \`${head}\` takes ${arity} argument${arity === 1 ? "" : "s"}: they are its arguments, in order`;
      for (const n of calls(t)) holdsAt(program, property, n.args);
    }
    const def = program.defs.get(head)!;
    const loop = def.loop ? (t.nodes.find((n): n is LoopNode => n.kind === "loop") ?? null) : null;
    let invariant: Property | null = null;
    if (params.invariant !== undefined) {
      if (typeof params.invariant !== "string") return "`invariant` is a statement, written as a `property` is";
      if (!def.loop || !loop) return `\`invariant\` is about a loop's state, and \`${head}\` is not a loop`;
      invariant = parseProperty(params.invariant);
      resolve(program, invariant.body, new Set(invariant.names));
      for (const type of invariant.types) if (!knownType(program, type)) fail(`\`invariant\`: the stepper runs ℕ, Bool, lists and the program's own inductive types, not \`${type}\``);
      const want = [...def.params, "k", ...def.loop.vars.map((v) => v.name)];
      if (invariant.names.length !== want.length) return `\`invariant\` names ${invariant.names.length} variable${invariant.names.length === 1 ? "" : "s"}, and needs ${want.length}: \`${head}\`'s arguments, the passes done, then the loop's variables (as \`${want.join(" ")}\`)`;
      for (let k = 0; k <= loop.children.length; k++) {
        const values = [...loop.args, k, ...stateAt(t, loop, k)];
        for (const [j, v] of values.entries()) if (!conforms(invariant.types[j]!, v)) fail(`\`invariant\`: \`${invariant.names[j]}\` is a \`${invariant.types[j]}\`, and holds \`${showValue(v)}\``);
        invariantAt(t, invariant, loop, k);
      }
    }
    if (typeof params.proof === "string") {
      if (!property) return "`proof` proves the `property`, so it needs one";
      if (def.loop) return "`proof` is set beside calls, not a loop's passes: with a loop, state the `invariant`, and prove it in an exercise";
      // The proof sits in a `by` block of its own, so the same ways a
      // tactic block can step outside a proof (an exercise body is held to
      // them too, proof.ts) are refused here: `#eval`, `native_decide`, …
      const escape = escapesIn(params.proof)[0];
      if (escape) return `\`proof\`: “${escape.name}” is a way to step outside a proof, so it is refused here as it would be in an exercise's body.`;
      induction = readInduction(program, property, params.property as string, params.proof);
    }
    return { trace: t, property, induction, invariant, loop };
  } catch (e) {
    if (e instanceof StepperError) return e.message;
    throw e;
  }
}

/** The name the proof's axiom report is asked about, so a checker can find
 *  that line without reparsing the source. */
export const AXIOM_CHECK = "#print axioms lii_stepper_proof";

/** The Lean that backs a stepper up: the program, every drawn call's value,
 *  the property at every node of the called function (or its negation,
 *  where the stepper shows it failing), and the proof, with a report of
 *  what axioms it rests on. All of it must be accepted, with no `sorry`,
 *  and the proof's axioms must be the three of ordinary mathematics
 *  (ALLOWED_AXIOMS, proof.ts: checkStepper holds the report to them). */
export function stepperLean(params: Record<string, unknown>): string | { error: string } {
  const s = readStepper(params);
  if (typeof s === "string") return { error: s };
  const out = [String(params.program).trimEnd(), ""];
  const seen = new Set<string>();
  // A definition by well-founded recursion (`termination_by`) does not
  // compute by `rfl`: Lean will not unfold it that way. `decide +kernel`
  // has the kernel itself evaluate the claim, resting on the same axioms
  // (`native_decide`, which trusts compiled code, stays refused). It needs
  // decidable equality on the result, which `rfl` does not, so a program
  // with one tries `rfl` first: a structural function on a type with no
  // `DecidableEq` is still checked.
  const wellFounded = [...s.trace.program.defs.values()].some((d) => d.measure);
  const by = wellFounded ? "by first | rfl | decide +kernel" : "rfl";
  for (const n of s.trace.nodes) {
    if (n.kind === "pass") continue;
    const line = `example : ${n.fn}${n.args.map((a) => ` ${leanArg(a)}`).join("")} = ${showValue(n.result!, true)} := ${by}`;
    if (!seen.has(line)) out.push(line);
    seen.add(line);
  }
  // A loop's state after each pass: Lean runs the same loop over the list's
  // first k elements. The loop is written out again from what parseProgram
  // read (not copied from the program's text), so nothing in it is unread.
  if (s.loop) {
    const def = s.trace.program.defs.get(s.loop.fn)!;
    const loop = def.loop!;
    const aux = `lii_loop_${def.name.replace(/\./g, "_")}`;
    const binders = def.params.map((p, i) => `(${p} : ${def.types[i]})`).join(" ");
    const change = (c: { v: string; e: Expr }) => `${c.v} := ${showExpr(c.e)}`;
    const names = loop.vars.map((v) => v.name);
    // Two copies of the loop over the list's first k elements: one gives the state, the other the
    // elements it was given. Each keeps the program's `return`, at its declared type, because Lean
    // types the variables from it too (`return if true then true else s` makes `s` a Bool).
    const x = loop.x === "_" ? "lii_x" : loop.x;
    const copy = (name: string, seen: boolean, ret: string) => [
      "",
      `def ${name} ${binders} (lii_k : ℕ) := Id.run do`,
      ...loop.vars.map((v) => `  let mut ${v.name} := ${showExpr(v.init)}`),
      ...(seen ? ["  let mut lii_seen := []"] : []),
      `  for ${x} in List.take lii_k (${showExpr(loop.list)}) do`,
      ...(seen ? [`    lii_seen := lii_seen ++ [${x}]`] : []),
      ...loop.body.map((st) => `    ${st.k === "set" ? change(st) : `if ${showExpr(st.c)} then ${change(st.then)}${st.else ? ` else ${change(st.else)}` : ""}`}`),
      `  let _lii_r : ${def.result} := ${showExpr(loop.ret)}`,
      `  return ${ret}`,
    ];
    const seenName = `lii_seen_${def.name}`;
    out.push(...copy(aux, false, names.length === 1 ? names[0]! : `(${names.join(", ")})`), ...copy(seenName, true, "lii_seen"));
    // Each copy's type, held exactly: Lean coerces a Bool to ℕ (`true` is 1) where a value is
    // compared, but not one function type to another, so this is where a type Lean gave a
    // variable or the list's elements, other than the one drawn, is refused.
    // A variable whose values never show its type (one that stays `[]`) takes the type the
    // invariant gives it, so the invariant is about the variable Lean has.
    const params = def.params.length;
    const kinds = s.loop.kinds.map((k, j) => (k.includes("?") && s.invariant ? s.invariant.types[params + 1 + j]! : typeText(k)));
    const listKind = typeText(s.loop.listKind);
    const lean = (kind: string) => kind.replace(/\?/g, "_");
    const domain = def.types.map((t) => `(${t}) → `).join("");
    out.push(`example : (fun (_ : ${domain}ℕ → ${kinds.map((k) => `(${lean(k)})`).join(" × ")}) => True) ${aux} := trivial`);
    out.push(`example : (fun (_ : ${domain}ℕ → (${lean(listKind)})) => True) ${seenName} := trivial`);
    // Every value written with the type the stepper drew it as: Mathlib gives Bool numerals
    // (`2 : Bool` is false), so an unpinned `2` would be read as whatever type Lean gave the variable.
    const pin = (v: Value, kind: string) => (kind.includes("?") ? showValue(v, true) : `(${showValue(v, true)} : ${kind})`);
    const stateText = (vs: Value[]) => (vs.length === 1 ? pin(vs[0]!, kinds[0]!) : `(${vs.map((v, j) => pin(v, kinds[j]!)).join(", ")})`);
    const args = s.loop.args.map((a) => ` ${leanArg(a)}`).join("");
    // The list the loop runs over, element by element: its passes and what each one is given.
    // Taking one more than were drawn gives the same list: Lean's has no element past them.
    for (const n of [s.loop.list.length, s.loop.list.length + 1]) out.push(`example : ${seenName}${args} ${n} = ${pin(s.loop.list, listKind)} := ${by}`);
    for (let k = 0; k <= s.loop.children.length; k++) out.push(`example : ${aux}${args} ${k} = ${stateText(stateAt(s.trace, s.loop, k))} := ${by}`);
    // The fold the widget shows beside the loop, over the same first k elements, at every state.
    const fold = foldOf(loop);
    if (fold)
      for (let k = 0; k <= s.loop.children.length; k++)
        out.push(`example : (fun ${binders} => List.foldl (${fold.fn}) ${fold.init} (List.take ${k} ${fold.list}))${args} = ${stateText(stateAt(s.trace, s.loop, k))} := ${by}`);
    if (s.invariant) {
      out.push("", `abbrev lii_invariant ${s.invariant.binders} : Prop := ${s.invariant.bodyText}`);
      for (let k = 0; k <= s.loop.children.length; k++) {
        const holds = invariantAt(s.trace, s.invariant, s.loop, k).holds;
        out.push(`example : ${holds ? "" : "¬ "}lii_invariant${[...s.loop.args, k, ...stateAt(s.trace, s.loop, k)].map((a) => ` ${leanArg(a)}`).join("")} := by decide`);
      }
    }
  }
  // What shrinks, at every drawn call: the measure applied to the call's arguments.
  for (const n of s.trace.nodes) {
    if (n.kind !== "call") continue;
    const def = s.trace.program.defs.get(n.fn)!;
    if (!def.measure || n.measure === undefined) continue;
    const used = namesIn(def.measure);
    const binders = def.params.map((p, i) => `(${used.has(p) ? p : "_"} : ${def.types[i]})`).join(" ");
    const line = `example : (fun ${binders} => ${showExpr(def.measure)})${n.args.map((a) => ` ${leanArg(a)}`).join("")} = ${showValue(n.measure, true)} := ${by}`;
    if (!seen.has(line)) out.push(line);
    seen.add(line);
  }
  if (s.property) {
    out.push("", `abbrev lii_property ${s.property.binders} : Prop := ${s.property.bodyText}`);
    for (const n of calls(s.trace)) {
      const holds = holdsAt(s.trace.program, s.property, n.args).holds;
      const line = `example : ${holds ? "" : "¬ "}lii_property${n.args.map((a) => ` ${leanArg(a)}`).join("")} := by decide`;
      if (!seen.has(line)) out.push(line);
      seen.add(line);
    }
  }
  // The proof sits inside one pair of brackets, as an exercise's body does
  // (proof.ts), and escapesIn refuses a bracket it did not open: so no line
  // of it, however indented, is read by Lean as a command of its own.
  if (typeof params.proof === "string") out.push("", `theorem lii_stepper_proof ${s.property!.binders} : ${s.property!.bodyText} := by`, "  (", ...params.proof.trimEnd().split("\n").map((l) => `    ${l}`), "  )", "", AXIOM_CHECK);
  return out.join("\n") + "\n";
}

/** The names an expression mentions. */
function namesIn(e: Expr, out = new Set<string>()): Set<string> {
  switch (e.k) {
    case "var":
      out.add(e.name);
      break;
    case "app":
      out.add(e.fn);
      for (const a of e.args) namesIn(a, out);
      break;
    case "list":
      for (const a of e.items) namesIn(a, out);
      break;
    case "bin":
      namesIn(e.l, out);
      namesIn(e.r, out);
      break;
    case "not":
      namesIn(e.e, out);
      break;
    case "if":
      for (const x of [e.c, e.t, e.e]) namesIn(x, out);
      break;
    case "let":
      namesIn(e.v, out);
      namesIn(e.body, out);
      break;
  }
  return out;
}

const leanArg = (v: Value): string => {
  const s = showValue(v, true);
  return isCtor(v) && v.args.length ? `(${s})` : s;
};
