import assert from "node:assert/strict";
import { test } from "node:test";
import { columnHeight } from "./page.ts";
import {
  deckPlace,
  framedDeck,
  matchingRows,
  moveDeck,
  opensChooser,
  routeInput,
  stepOf,
  talkHandout,
  viewLayout,
} from "./view.ts";
import type { ChooserRow, KeyPress } from "./view.ts";

function press(key: string, keys: Partial<KeyPress> = {}): KeyPress {
  return {
    key,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    target: null,
    ...keys,
  };
}

test("one slide's error leaves the other slides", () => {
  const routes = [
    {
      no: 1,
      meta: {
        slide: { title: '<b class="accent">One</b> < 2', frontmatter: {} },
      },
    },
    { no: 2, meta: { slide: { frontmatter: { handoutText: "[click 2]" } } } },
    { no: 3, meta: {} },
  ];
  const { slides, errors } = talkHandout(routes.map(routeInput));
  assert.deepEqual(
    slides.map((slide) => [slide.no, slide.title]),
    [
      [1, "One < 2"],
      [3, ""],
    ],
  );
  assert.deepEqual(
    errors.map((error) => error.no),
    [2],
  );
});

test("a deck whose router has not read its address yet has no place, and does not move", async () => {
  const moves: number[] = [];
  const deckAt = (hasPrimarySlide: boolean, no: number): Window =>
    ({
      __slidev__: {
        nav: {
          hasPrimarySlide,
          currentSlideNo: no,
          clicks: 0,
          clicksTotal: 2,
          go: (to: number) => moves.push(to),
        },
      },
    }) as unknown as Window;
  // Slidev says slide 1 until then.
  assert.equal(deckPlace(deckAt(false, 1)), null);
  await moveDeck(deckAt(false, 1), "go", 5);
  assert.deepEqual(moves, []);
  assert.deepEqual(deckPlace(deckAt(true, 11)), {
    no: 11,
    clicks: 0,
    clicksTotal: 2,
  });
  await moveDeck(deckAt(true, 11), "go", 5);
  assert.deepEqual(moves, [5]);
});

test("the frame's flag goes in the query, also when the slide is in the hash", () => {
  assert.equal(
    framedDeck("https://a.test/talk/#/3?clicks=2"),
    "https://a.test/talk/?embedded=true#/3?clicks=2",
  );
  assert.equal(
    framedDeck("https://a.test/3?clicks=2"),
    "https://a.test/3?clicks=2&embedded=true",
  );
});

test("the page is the PDF's, but in a window too small for its text", () => {
  const canvas = { width: 1000, height: 500 };
  const least = canvas.height + columnHeight(canvas);
  const layout = (
    width: number,
    height: number,
    pageTall = least,
    footerTall = 28,
  ) => viewLayout({ width, height }, canvas, pageTall, footerTall);
  assert.deepEqual(layout(1440, 828), { kind: "page", scale: 1 });
  // a long text makes its page smaller, and keeps the kind
  assert.deepEqual(layout(1440, 828, 1600), { kind: "page", scale: 0.5 });
  // a phone held upright: the text is under the slide, over the footer
  assert.deepEqual(layout(400, 728), {
    kind: "boxes",
    slide: { left: 0, top: 0, width: 400, height: 200 },
    text: { left: 0, top: 200, width: 400, height: 500 },
  });
  // on its side: the text and the footer are beside the slide, which is in the
  // middle of the window's height
  assert.deepEqual(layout(700, 300, least, 50), {
    kind: "boxes",
    slide: { left: 0, top: 45, width: 420, height: 210 },
    text: { left: 420, top: 0, width: 280, height: 250 },
  });
  // a wider window makes the slide wider, and not the text
  assert.deepEqual(layout(900, 400), {
    kind: "boxes",
    slide: { left: 0, top: 50, width: 600, height: 300 },
    text: { left: 600, top: 0, width: 300, height: 372 },
  });
  // a slide is never taller than the window
  assert.deepEqual(layout(900, 200), {
    kind: "boxes",
    slide: { left: 0, top: 0, width: 400, height: 200 },
    text: { left: 400, top: 0, width: 500, height: 172 },
  });
  // a footer that wraps does not change the kind
  assert.equal(
    layout(700, 560, least, 28).kind,
    layout(700, 560, least, 90).kind,
  );
});

test("the keys step the deck as the deck's own do", () => {
  assert.equal(stepOf(press(" ")), "next");
  assert.equal(stepOf(press(" ", { shiftKey: true })), "prev");
  assert.equal(stepOf(press("ArrowRight")), "next");
  assert.equal(stepOf(press("ArrowRight", { shiftKey: true })), "nextSlide");
  assert.equal(stepOf(press("ArrowLeft", { shiftKey: true })), "prevSlide");
  assert.equal(stepOf(press("ArrowUp")), "prevSlide");
  assert.equal(stepOf(press("ArrowRight", { metaKey: true })), undefined);
  assert.equal(stepOf(press("x")), undefined);
});

test("o, ` and g open the chooser, but not in a field", () => {
  assert.ok(opensChooser(press("o")));
  assert.ok(opensChooser(press("`")));
  assert.ok(opensChooser(press("g")));
  assert.ok(!opensChooser(press("O", { shiftKey: true })));
  assert.ok(!opensChooser(press("o", { ctrlKey: true })));
  assert.ok(!opensChooser(press("o", { target: { tagName: "INPUT" } })));
});

test("a query names slides by number or by the words of their title", () => {
  const rows: ChooserRow[] = [
    { no: 2, title: "Mechanical Marvels", note: "", problem: false },
    { no: 12, title: "The Escapement", note: "", problem: false },
    { no: 27, title: "Women's Fashion", note: "", problem: false },
  ];
  const nos = (query: string) => matchingRows(rows, query).map((row) => row.no);
  assert.deepEqual(nos(""), [2, 12, 27]);
  assert.deepEqual(nos("2"), [2, 27]);
  assert.deepEqual(nos(" 27 "), [27]);
  assert.deepEqual(nos("fashion WOMEN"), [27]);
  assert.deepEqual(nos("es"), [12]);
  assert.deepEqual(nos("clock"), []);
});
