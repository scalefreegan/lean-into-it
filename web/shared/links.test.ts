import assert from "node:assert/strict";
import { test } from "node:test";
import { addressProblem, linkAt, linkProblems } from "./links.ts";

test("a page on the web may be linked to", () => {
  for (const a of ["https://compcert.org/motivations.html", "http://example.org", "https://github.com/teorth/pfr", "https://a.co.uk/x?y=1#z", "https://en.wikipedia.org/wiki/Set_%28mathematics%29"]) assert.equal(addressProblem(a), null, a);
});

test("nothing else may be: other schemes, this machine, its network, the tailnet, a name or a port in the address", () => {
  for (const a of [
    "javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "mailto:a@b.org", "//compcert.org", "/api/lean", "#/lab", "compcert.org", "HTTPS:compcert.org",
    "http://localhost:38800/", "http://localhost/", "https://LOCALHOST/", "http://app.localhost/", "http://127.0.0.1/", "http://2130706433/", "http://0x7f.1/", "http://[::1]/", "http://192.168.1.1/",
    "https://mac.tail1234.ts.net/", "https://mac.tail1234.ts.net./", "http://printer.local/", "http://router/", "https://compcert.org:8443/", "https://compcert.org@evil.org/", "https://",
  ]) assert.notEqual(addressProblem(a), null, a);
});

test("linkAt reads a whole link and nothing less", () => {
  assert.deepEqual(linkAt("[the `pfr` page](https://github.com/teorth/pfr)"), { words: "the `pfr` page", href: "https://github.com/teorth/pfr" });
  for (const t of ["[x](javascript:alert(1))", "[x](http://localhost:38800/)", "[0, 1]", "see [x](https://a.org)"]) assert.equal(linkAt(t), null, t);
});

test("the loader's complaints: a link that would show as brackets, a bad address, an address for words", () => {
  assert.deepEqual(linkProblems("On [0, 1] and f (x), see [its page](https://compcert.org/) and [`pfr`{say: P F R}](https://github.com/teorth/pfr); code `a[0](b)` is not read."), []);
  for (const [prose, says] of [
    ["[x](http://localhost:38800/)", /port/],
    ["[x](javascript:void)", /https:/],
    ["[a page](https://a.org/b c)", /cannot be read/],
    ["[set](https://en.wikipedia.org/wiki/Set_(mathematics))", /cannot be read/],
    ["[a [b] c](https://a.org)", /cannot be read/],
    ["[](https://a.org)", /cannot be read/],
    ["[https://a.org/long](https://a.org/long)", /words are an address/],
    ["[...](https://a.org)", /no words/],
  ] as const) {
    const found = linkProblems(prose);
    assert.equal(found.length, 1, prose);
    assert.match(found[0], says);
  }
});
