import assert from "node:assert/strict";
import { test } from "node:test";
import { applyEdit } from "./apply.ts";
import { Review } from "./review.ts";

const SLIDES = [
  "<!-- article",
  "The clock on the wall stopped at noon, and nobody knew why.",
  "-->",
  "",
].join("\n");

const REPLY = JSON.stringify([
  { find: "stopped at noon", replace: ["stopped at midday", "halted"] },
  { find: "nobody knew why", reason: "Say why." },
  { find: "on the wall", replace: ["on the wall, old,"] },
]);

test("a new review has each suggestion open and finds each in the article comments", () => {
  const review = new Review(REPLY, "article");
  assert.equal(review.suggestions.length, 3);
  assert.ok(
    review.suggestions.every(
      (suggestion) => review.status(suggestion) === "open",
    ),
  );
  const places = review.places(SLIDES);
  assert.deepEqual(
    review.suggestions.map((suggestion) => places.get(suggestion)?.kind),
    ["once", "once", "once"],
  );
});

test("an applied edit opens again when its quote comes back, as after an undo", () => {
  const review = new Review(REPLY, "article");
  const edit = review.byNumber(1);
  assert.ok(edit?.kind === "edit");
  const place = review.places(SLIDES).get(edit);
  assert.ok(place?.kind === "once");
  const after = applyEdit(SLIDES, place.span, edit.alternatives[1] ?? "");
  review.markApplied(edit, 1);
  assert.equal(review.reopenUndone(review.places(after)), false);
  assert.equal(review.status(edit), "applied");
  assert.equal(review.reopenUndone(review.places(SLIDES)), true);
  assert.equal(review.status(edit), "open");
});

test("an applied edit whose alternative holds its quote stays applied", () => {
  const review = new Review(REPLY, "article");
  const edit = review.byNumber(3);
  assert.ok(edit);
  review.markApplied(edit, 0);
  const after = SLIDES.replace("on the wall", "on the wall, old,");
  assert.equal(review.reopenUndone(review.places(after)), false);
  assert.equal(review.status(edit), "applied");
});

test("a stored review restores its statuses, and refuses data that does not fit", () => {
  const review = new Review(REPLY, "article");
  const [first, second] = review.suggestions;
  assert.ok(first && second);
  review.markApplied(first, 1);
  review.dismiss(second);
  const restored = Review.restore(JSON.parse(JSON.stringify(review.stored())));
  assert.ok(restored);
  assert.deepEqual(restored.stored(), review.stored());
  assert.equal(
    Review.restore({ reply: REPLY, statuses: ["open"], alternatives: [null] }),
    null,
  );
  assert.equal(
    Review.restore({
      reply: REPLY,
      statuses: ["open", "lost", "open"],
      alternatives: [null, null, null],
    }),
    null,
  );
  assert.equal(Review.restore("not a review"), null);
});

test("a review looks for its quotes only in the text that it is of", () => {
  const slides = `${SLIDES}<!-- handout\nIt stopped at noon.\n-->\n`;
  for (const [text, start] of [
    ["article", slides.indexOf("stopped at noon")],
    ["handout", slides.lastIndexOf("stopped at noon")],
  ] as const) {
    const review = new Review(REPLY, text);
    const [edit] = review.suggestions;
    assert.ok(edit);
    const place = review.places(slides).get(edit);
    assert.ok(place?.kind === "once");
    assert.equal(place.span.start, start);
    assert.equal(Review.restore(review.stored())?.text, text);
  }
});

test("a stored review with no text is of the article", () => {
  const { reply, statuses, alternatives } = new Review(
    REPLY,
    "handout",
  ).stored();
  const restored = Review.restore({ reply, statuses, alternatives });
  assert.equal(restored?.text, "article");
});
