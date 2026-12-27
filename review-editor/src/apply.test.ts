import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyChanges,
  applyEdit,
  applyReply,
  minimalChange,
  rewrap,
  sourceText,
} from "./apply.ts";

test("minimalChange gives the part between the common start and end", () => {
  assert.deepEqual(minimalChange("abcXYdef", "abcZdef"), {
    span: { start: 3, end: 5 },
    text: "Z",
  });
  assert.deepEqual(minimalChange("same", "same"), {
    span: { start: 4, end: 4 },
    text: "",
  });
  assert.deepEqual(minimalChange("aa", "aaa"), {
    span: { start: 2, end: 2 },
    text: "a",
  });
});

test("applyEdit makes one edit and wraps its paragraph again", () => {
  const text = "<!-- article\nOne two three.\n-->\n";
  const start = text.indexOf("two");
  assert.equal(
    applyEdit(text, { start, end: start + 3 }, "two and a half"),
    "<!-- article\nOne two and a half three.\n-->\n",
  );
});

test("applyChanges makes each change, and gives the span of each new text", () => {
  const { text, changed } = applyChanges("one two three", [
    { span: { start: 8, end: 13 }, text: "3" },
    { span: { start: 0, end: 3 }, text: "uno" },
  ]);
  assert.equal(text, "uno two 3");
  assert.deepEqual(changed, [
    { start: 0, end: 3 },
    { start: 8, end: 9 },
  ]);
  assert.throws(
    () =>
      applyChanges("abc", [
        { span: { start: 0, end: 2 }, text: "x" },
        { span: { start: 1, end: 3 }, text: "y" },
      ]),
    /overlap/,
  );
});

test("rewrap wraps the touched paragraph, and keeps its markers and its neighbours", () => {
  const long = `${"word ".repeat(20)}end.`;
  const text = [
    "Before  it, two spaces stay.",
    "",
    long,
    "[nofigure]",
    "",
    "| a | b |",
  ].join("\n");
  const start = text.indexOf(long);
  const wrapped = rewrap(text, [{ start, end: start + long.length }], 30);
  assert.equal(
    wrapped,
    [
      "Before  it, two spaces stay.",
      "",
      "word word word word word word",
      "word word word word word word",
      "word word word word word word",
      "word word end.",
      "[nofigure]",
      "",
      "| a | b |",
    ].join("\n"),
  );
});

test("rewrap starts a run at a `[click]` line, and never joins one to the line above", () => {
  const text = "Above it.\n[click] one two three four\nfive\n[click:2] six";
  const start = text.indexOf("one");
  assert.equal(
    rewrap(text, [{ start, end: start + 3 }], 16),
    "Above it.\n[click] one two\nthree four five\n[click:2] six",
  );
});

test("rewrap keeps a quote's marks at the start of each line", () => {
  const text = "> [!aside] A title\n> one two three four five six\n> seven";
  const wrapped = rewrap(text, [{ start: 22, end: 25 }], 16);
  assert.equal(
    wrapped,
    "> [!aside] A title\n> one two three\n> four five six\n> seven",
  );
});

test("rewrap does not start a line with a word that starts a block", () => {
  const wrapped = rewrap("aaaa bbbb - cccc", [{ start: 0, end: 4 }], 10);
  assert.equal(wrapped, "aaaa bbbb -\ncccc");
});

test("sourceText joins white space, keeps paragraph breaks, and straightens quotes", () => {
  assert.equal(
    sourceText(" “one”\n two\n\n it’s ", "> "),
    '"one" two\n>\n> it\'s',
  );
});

const SLIDES = [
  "---",
  "title: Clock",
  "---",
  "",
  "<!-- article",
  "The clock on the wall stopped at noon, and nobody knew why. The clock was",
  "old.",
  "[click]",
  "",
  "> [!aside] The cat",
  ">",
  "> The cat was not",
  "> to blame.",
  "-->",
  "",
].join("\n");

const ARTICLE =
  "The clock on the wall stopped at noon. The cat was not to blame.";

function reply(items: readonly object[]): string {
  return "```json\n" + JSON.stringify(items) + "\n```\n";
}

test("applyReply with no edit to make gives the slides byte for byte", () => {
  const applied = applyReply(
    reply([
      { find: "nobody knew why", reason: "Say why." },
      { find: "the clock in the hall", replace: ["the hall clock"] },
    ]),
    { text: "article", markdown: ARTICLE },
    SLIDES,
  );
  assert.equal(applied.slides, SLIDES);
  assert.deepEqual(applied.edits, []);
});

test("applyReply makes each edit found once, with its first alternative", () => {
  const applied = applyReply(
    reply([
      {
        find: "stopped at noon, and nobody knew why.",
        replace: [
          "stopped at noon, and nobody in the whole village knew why it had stopped.",
          "stopped.",
        ],
      },
      { find: "The cat was not to blame.", replace: ["The cat was innocent."] },
    ]),
    { text: "article", markdown: ARTICLE },
    SLIDES,
  );
  assert.equal(
    applied.slides,
    SLIDES.replace(
      "The clock on the wall stopped at noon, and nobody knew why. The clock was\nold.",
      "The clock on the wall stopped at noon, and nobody in the whole village knew why\nit had stopped. The clock was old.",
    ).replace("> The cat was not\n> to blame.", "> The cat was innocent."),
  );
  assert.deepEqual(
    applied.edits.map((edit) => edit.number),
    [1, 2],
  );
});

test("a review of the handout changes the handout, not the article's same words", () => {
  const slides = [
    "<!-- article",
    "The clock stopped.",
    "-->",
    "<!-- handout",
    "[visual: A clock on a wall.]",
    "",
    "[click] The clock stopped.",
    "-->",
    "",
  ].join("\n");
  const applied = applyReply(
    reply([{ find: "The clock stopped.", replace: ["It stopped."] }]),
    { text: "handout", markdown: "The clock stopped." },
    slides,
  );
  assert.equal(
    applied.slides,
    slides.replace("[click] The clock stopped.", "[click] It stopped."),
  );
});
