// Links in lesson prose, [words](https://address), to pages outside this app
// (docs/CONTENT.md, "Links"). One rule for what an address may be, used by
// the loader, which refuses the lesson (web/server/loader.ts), and by the
// page and Listen mode, which take anything else as plain text
// (web/shared/tts/speakable.ts INLINE).
//
// Why an address here is refused and not only a bad scheme: a person may not
// have written the link (the Tutor writes lessons too), and a link clicked
// on this app's own pages to this app's own server is, to the server, a
// request from the app (web/server/origin.ts). So an address may not name this
// machine, its network or the tailnet, nor a port. That reads the name only:
// a public name can still be pointed at this machine by whoever owns it, and
// for that the server's own check of the Host stands.
//
// Pure: no DOM, no network. Nothing here opens an address: the author does.

/** A link as written: words with no square bracket in them, and an address with no space or bracket. */
export const LINK = /\[([^[\]]+)\]\(([^\s()]+)\)/;

/** Names that are never a page on the web: this machine, a home or office network, the tailnet, and names kept for tests. */
const NOT_OUTSIDE = /(^|\.)(localhost|local|localdomain|internal|intranet|lan|home|corp|private|test|example|invalid|onion|arpa)$|\.ts\.net$/;

/** Why `address` may not be linked to, or null when it may. */
export function addressProblem(address: string): string | null {
  if (!/^https?:\/\//.test(address)) return "an address starts with https:// (or http://)";
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return "that is not a web address";
  }
  if (url.username || url.password) return "an address may not have a user name in it";
  if (url.port) return "an address may not name a port";
  // A number is an address on some network; a page on the web has a name, with a dot in it. (URL has already lower-cased it.)
  const host = url.hostname.replace(/\.$/, "");
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]*$/.test(host) || NOT_OUTSIDE.test(host)) return "a link leads to a page on the web, not to this machine or its network";
  return null;
}

/** The link a piece of prose is, or null when it is not one: then it is plain text. */
export function linkAt(text: string): { words: string; href: string } | null {
  const m = new RegExp(`^${LINK.source}$`).exec(text);
  return m && !addressProblem(m[2]) ? { words: m[1], href: m[2] } : null;
}

/** What is wrong with the links of one block's prose. Anything of the shape
 *  "](" outside code was meant as a link, so one that would be shown as raw
 *  brackets is refused and not passed over. */
export function linkProblems(prose: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`\`[^\`]+\`|${LINK.source}|\\]\\(`, "g");
  // A code span inside a link's words is part of the link; one outside is not looked into.
  for (const m of prose.matchAll(re)) {
    if (m[0].startsWith("`")) continue;
    if (m[2] === undefined) {
      out.push(`“${prose.slice(Math.max(0, m.index - 30), m.index + 30).trim()}” looks like a link and cannot be read as one: write [words](https://address), with no square bracket in the words, and no space or round bracket in the address (%20, %28 and %29 stand for them)`);
      continue;
    }
    const wrong = addressProblem(m[2]);
    if (wrong) out.push(`the link “${m[0]}”: ${wrong}`);
    else if (/:\/\/|^\s*www\./i.test(m[1])) out.push(`the link “${m[0]}”: its words are an address. Name the page instead: a long address does not fit a phone, and Listen mode would read it out`);
    else if (!/[\p{L}\p{N}]/u.test(m[1])) out.push(`the link “${m[0]}” has no words`);
  }
  return out;
}

/** The refusal of a link the page would draw as raw brackets, though it is
 *  written right, because a * before it pairs with one inside it (speakable.ts rawLinks finds them). */
export const brokenByEmphasis = (raw: string) => `“${raw.trim().slice(0, 60)}” has a link broken up by the * or ** around it: a link with bold or italic in its words may not stand inside other bold or italic, and a * in an address is written %2A`;
