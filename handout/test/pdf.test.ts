// The PDF tool on whole decks, in Chromium: deck/ and bad-deck/.

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PDFDocument } from "pdf-lib";
import { makeHandout } from "../src/pdf.ts";

const DECK = fileURLToPath(new URL("deck/", import.meta.url));
const BAD_DECK = fileURLToPath(new URL("bad-deck/", import.meta.url));

describe("the PDF tool", { concurrency: true }, () => {
  test("a page for each slide or click, as tall as the slide or with its text", async () => {
    const handout = await makeHandout({ root: DECK, part: null, print: true });
    assert.deepEqual(
      handout.withoutText.map((slide) => slide.no),
      [1, 5],
    );
    assert.ok(handout.pdf);
    const pdf = await PDFDocument.load(handout.pdf);
    assert.equal(pdf.getTitle(), "Test deck");
    const heights = pdf.getPages().map((page) => {
      const { width, height } = page.getSize();
      assert.equal(width, 612);
      // a slide 16:10, or with a column of 60% of its height: a square
      return Math.abs(height - 612) < 2 ? "text" : "slide";
    });
    // slide 1; 2, its three clicks on one page; 3, a page for each click;
    // not 4, which is hidden; 5; 6, at clicks 1 and 3
    // prettier-ignore
    assert.deepEqual(heights, [
      "slide", "text", "text", "text", "text", "slide", "text", "text",
    ]);
    assert.equal(handout.pages, heights.length);
  });

  test("a part of the talk, only checked, has no PDF", async () => {
    const handout = await makeHandout({ root: DECK, part: 1, print: false });
    // the deck has one section, so its part 1 is all of it
    assert.deepEqual([handout.pages, handout.pdf], [8, null]);
    await assert.rejects(
      makeHandout({ root: DECK, part: 2, print: false }),
      /the talk has no part 2: it has 1/,
    );
  });

  test("a deck's problems come in one error, each with its slide", async () => {
    await assert.rejects(
      makeHandout({ root: BAD_DECK, part: null, print: false }),
      (error: Error) => {
        assert.deepEqual(error.message.split("\n"), [
          "slide 2 (Text after the last click): its handout text has a part at click 3, after its last click, 0",
          "slide 3 (Pages that end before the last click): handoutPages must end at its last click, 2",
          "outside request: https://example.org/photo.png",
        ]);
        return true;
      },
    );
  });
});
