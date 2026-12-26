import assert from "node:assert/strict";
import { test } from "node:test";
import { checkReply, report, usable } from "./check.ts";

const SLIDES = [
  "---",
  "articleTitle: The Stopped Clock",
  "---",
  "",
  "<!-- article",
  "The clock on the wall stopped at noon, and nobody knew why. The clock was",
  "old.",
  "-->",
  "",
].join("\n");

const ARTICLE = [
  "## The Stopped Clock",
  "",
  "The clock on the wall stopped at noon, and nobody knew why. The clock was",
  "old.",
  "",
].join("\n");

function reply(items: readonly object[]): string {
  return "```json\n" + JSON.stringify(items) + "\n```\n";
}

test("checkReply sorts each suggestion by where its quote is", () => {
  const result = checkReply(
    reply([
      { find: "stopped at noon", replace: "stopped at midday" },
      { find: "The Stopped Clock", replace: "The Clock That Stopped" },
      { find: "the clock in the hall", replace: "the hall clock" },
      { find: "The clock", replace: "A clock" },
      { find: "at noon, and", replace: "at noon. And" },
      { find: "nobody knew why", reason: "Say why." },
    ]),
    ARTICLE,
    SLIDES,
  );
  assert.deepEqual(
    result.checked.map(({ finding }) => finding.kind),
    ["once", "outside", "missing", "repeated", "overlap", "once"],
  );
  assert.equal(usable(result), false);
});

test("a reply whose suggestions are all found, or made by hand, is usable", () => {
  const result = checkReply(
    reply([
      { find: "stopped at noon", replace: "stopped at midday" },
      { find: "The Stopped Clock", replace: "The Clock That Stopped" },
    ]),
    ARTICLE,
    SLIDES,
  );
  assert.equal(usable(result), true);
});

test("report counts each kind and names each suggestion to look at", () => {
  const text = report(
    checkReply(
      reply([
        { find: "stopped at noon", replace: "stopped at midday" },
        { find: "the clock in the hall", replace: "the hall clock" },
        { replace: "no find" },
      ]),
      ARTICLE,
      SLIDES,
    ),
  );
  assert.match(text, /^3 items, 2 edits with 2 alternatives, 0 comments\./);
  assert.match(text, /^1 found once in the article comments$/m);
  assert.match(text, /^#2: not found: "the clock in the hall"$/m);
  assert.match(text, /^#3: `find` is not a string with text$/m);
});
