import assert from "node:assert/strict";
import { test } from "node:test";
import {
  commentSpans,
  locate,
  normalQuote,
  occurrences,
  reviewedText,
} from "./match.ts";
import type { Span } from "./match.ts";

const SLIDES = [
  "# The Escapement",
  "",
  "The clock stopped.",
  "",
  "<!-- article",
  "The clock on the wall stopped at noon, and nobody knew",
  "why. The clock's owner said: “it was the cat.”",
  "",
  "> [!aside] A side note",
  ">",
  "> The cat was not",
  "> to blame.",
  "-->",
  "",
  "<!-- The clock stopped. -->",
  "",
  "<!-- Article",
  "The dial was quiet.",
  "-->",
  "",
  "<!-- narration",
  "Old narration text.",
  "-->",
  "",
].join("\n");

const spans = commentSpans(SLIDES, "article");

function text(span: Span): string {
  return SLIDES.slice(span.start, span.end);
}

test("commentSpans gives only the text of the comments of one text", () => {
  assert.equal(spans.length, 2);
  const [first, second] = spans;
  assert.ok(first && second);
  assert.match(text(first), /^The clock on the wall/);
  assert.match(text(first), /to blame\.\n$/);
  assert.equal(text(second), "The dial was quiet.\n");
  assert.deepEqual(commentSpans(SLIDES, "handout"), []);
});

test("a quote matches across a line break, and gives its span in the source", () => {
  const location = locate(SLIDES, spans, "nobody knew why.");
  assert.ok(location.kind === "once");
  assert.equal(text(location.span), "nobody knew\nwhy.");
});

test("straight quotes match curly ones", () => {
  const location = locate(SLIDES, spans, 'said: "it was the cat."');
  assert.ok(location.kind === "once");
  assert.equal(text(location.span), "said: “it was the cat.”");
});

test("a quote's `>` marks at the start of a line are not text", () => {
  for (const quote of [
    "The cat was not to blame.",
    "> The cat was not\n> to blame.",
  ]) {
    const location = locate(SLIDES, spans, quote);
    assert.ok(location.kind === "once", quote);
    assert.equal(text(location.span), "The cat was not\n> to blame.");
  }
});

test("a hard break at the end of a line matches a space", () => {
  const location = locate(SLIDES, spans, "nobody knew\\\nwhy.");
  assert.ok(location.kind === "once");
  assert.equal(text(location.span), "nobody knew\nwhy.");
});

test("a quote in the article comments more than once is repeated", () => {
  assert.deepEqual(locate(SLIDES, spans, "The clock"), {
    kind: "repeated",
    count: 2,
  });
});

test("text outside the article comments is not found", () => {
  assert.deepEqual(locate(SLIDES, spans, "The Escapement"), {
    kind: "missing",
  });
  assert.deepEqual(locate(SLIDES, spans, "  "), { kind: "missing" });
});

test("normalQuote joins white space and straightens quotes", () => {
  assert.equal(normalQuote("  a\n\n  ‘b’  "), "a 'b'");
});

test("occurrences counts a quote in all of a text", () => {
  assert.equal(occurrences(SLIDES, "The clock stopped."), 2);
  assert.equal(occurrences(SLIDES, "The Escapement"), 1);
  assert.equal(occurrences(SLIDES, "a dog"), 0);
});

test("reviewedText is the text with the most quotes, though both share some", () => {
  const both = [
    "<!-- article",
    "The clock stopped. Nobody knew why.",
    "-->",
    "<!-- handout",
    "The clock stopped.",
    "",
    "[click] The cat did it. The cat was sorry.",
    "-->",
  ].join("\n");
  const shared = "The clock stopped.";
  assert.equal(
    reviewedText(both, [shared, "The cat did it.", "The cat was sorry."]),
    "handout",
  );
  assert.equal(reviewedText(both, [shared, "Nobody knew why."]), "article");
  assert.equal(reviewedText(both, [shared]), null, "both have it");
  assert.equal(reviewedText(both, ["a dog"]), null, "neither has it");
  assert.equal(reviewedText(SLIDES, ["a dog"]), "article", "the only text");
});
