// The handout text: its comment, its parts, the slides of a part, and the
// column of each click.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  EMPTY_COLUMN,
  columnAt,
  handoutCommentText,
  handoutSlides,
  mergedPage,
  pageClicks,
  pageOf,
  parseHandoutText,
  partHtml,
  slideProblems,
} from "./text.ts";
import type { Column, HandoutSlide, HandoutSlideInput } from "./text.ts";

/** The column of `slide` at `click`, on the page that shows it, where the
 *  slide's last click is `lastClick`: each click has a page, if `slide` does
 *  not say. */
function columnOf(
  slide: Pick<HandoutSlide, "parts" | "captions" | "replaces"> &
    Partial<Pick<HandoutSlide, "pages">>,
  click: number,
  lastClick = 9,
): Column {
  const { pages = "each" } = slide;
  return columnAt(slide, click, pageOf({ pages }, click, lastClick));
}

test("the comment's text is found, in any case, and other comments are not it", () => {
  const content =
    "# Title\n\n<!-- article\nProse.\n-->\n<!-- handout\n- A point\n-->\n<!--\nnote\n-->";
  assert.equal(handoutCommentText(content), "- A point\n");
  assert.equal(
    handoutCommentText("<!-- Handout\n- A point\n-->"),
    "- A point\n",
  );
  assert.equal(handoutCommentText("# Title\n<!--\nnote\n-->"), null);
});

test("[click] splits the handout text into parts, and empty parts go", () => {
  assert.deepEqual(
    parseHandoutText("- First\n\n[click]\n\n[click:2]\n- Fourth\n- Fifth")
      .parts,
    [
      { clicks: 0, markdown: "- First" },
      { clicks: 3, markdown: "- Fourth\n- Fifth" },
    ],
  );
});

test("a click marker written wrong is an error, not prose", () => {
  assert.throws(() => parseHandoutText("- First\n[click 2]\n- Third"), {
    message: /not a marker: \[click 2\]/,
  });
});

test("a [!credit] block is a caption, not text, at its click", () => {
  assert.deepEqual(
    parseHandoutText(
      "> [!credit]\n> Left, by\n> someone.\n\n> [!credit]\n> Right.\n\n- First\n\n[click]\n\n> [!credit]\n> Alone.",
    ),
    {
      parts: [{ clicks: 0, markdown: "- First" }],
      captions: [
        { clicks: 0, markdown: "Left, by\nsomeone." },
        { clicks: 0, markdown: "Right." },
        { clicks: 1, markdown: "Alone." },
      ],
      visuals: [],
    },
  );
});

test("a [visual: …] marker is a description, not text, at its click", () => {
  assert.deepEqual(
    parseHandoutText(
      "[visual: A wheel,\nspinning.]\n\n- First\n\n[click:2]\n\n[Visual: It stops.]\n\n[Visual arts](https://example.org), a link.",
    ),
    {
      parts: [
        { clicks: 0, markdown: "- First" },
        { clicks: 2, markdown: "[Visual arts](https://example.org), a link." },
      ],
      captions: [],
      visuals: [
        { clicks: 0, markdown: "A wheel, spinning." },
        { clicks: 2, markdown: "It stops." },
      ],
    },
  );
});

test("a description written wrong is an error, not prose", () => {
  for (const [text, message] of [
    ["[visual] A wheel.", /not a description: \[visual\]/],
    ["[visual A wheel.]", /not a description: \[visual A wheel\.\]/],
    ["[visual: A [big] wheel.]", /not a description: \[visual: A \[big\]/],
    ["[visual: A wheel.", /not a description: \[visual: A wheel\./],
    ["[visual: ]", /a \[visual: …\] with no words/],
  ] as const) {
    assert.throws(() => parseHandoutText(text), { message });
  }
});

test("a caption written wrong is an error, not prose", () => {
  for (const [text, message] of [
    ["> [!credits]\n> Someone.", /not a caption: \[!credits\]/],
    ["> [!credit] Someone.", /not a caption: \[!credit\]/],
    ["> [!credit]\n> One.\n> [!credit]\n> Two.", /not a caption: \[!credit\]/],
    ["> [!credit]\n\nSomeone.", /a caption with no text/],
  ] as const) {
    assert.throws(() => parseHandoutText(text), { message });
  }
});

test("captions add up, and do not change which part is newest", () => {
  const text = { clicks: 0, markdown: "- Text" };
  const [left, right] = [0, 1].map((clicks) => ({
    clicks,
    markdown: `Photo ${String(clicks)}`,
  }));
  assert.ok(left && right);
  const slide = {
    parts: [text],
    captions: [left, right],
    replaces: false,
  };
  assert.deepEqual(columnOf(slide, 0), {
    captions: [left],
    earlier: [],
    newest: [text],
  });
  assert.deepEqual(columnOf(slide, 1), {
    captions: [left, right],
    earlier: [],
    newest: [text],
  });
});

test("where the parts replace each other, so do the captions", () => {
  const first = { clicks: 0, markdown: "- First" };
  const second = { clicks: 2, markdown: "- Second" };
  const photo = { clicks: 0, markdown: "Photo" };
  const slide = {
    parts: [first, second],
    captions: [photo],
    replaces: true,
  };
  assert.deepEqual(columnOf(slide, 1).captions, [photo]);
  // a part with no caption of its own: the earlier photo may be gone
  assert.deepEqual(columnOf(slide, 2).captions, []);
});

test("a part is Markdown with the typographer, as the slide's text", () => {
  assert.equal(
    partHtml({ clicks: 0, markdown: "- 4--6 _wheels_" }),
    "<ul>\n<li>4–6 <em>wheels</em></li>\n</ul>\n",
  );
});

test("the column: the parts so far, the newest those of the last click with a part", () => {
  const first = { clicks: 0, markdown: "- First" };
  const second = { clicks: 2, markdown: "- Second" };
  const adds = {
    parts: [first, second],
    captions: [],
    replaces: false,
  };
  assert.deepEqual(columnOf(adds, 0), {
    captions: [],
    earlier: [],
    newest: [first],
  });
  assert.deepEqual(columnOf(adds, 1), {
    captions: [],
    earlier: [],
    newest: [first],
  });
  assert.deepEqual(columnOf(adds, 2), {
    captions: [],
    earlier: [first],
    newest: [second],
  });
  assert.deepEqual(
    columnOf({ parts: [second], captions: [], replaces: false }, 1),
    {
      captions: [],
      earlier: [],
      newest: [],
    },
  );
});

test("a slide whose parts replace each other shows only the newest", () => {
  const first = { clicks: 0, markdown: "- First" };
  const second = { clicks: 2, markdown: "- Second" };
  const replaces = {
    parts: [first, second],
    captions: [],
    replaces: true,
  };
  assert.deepEqual(columnOf(replaces, 1), {
    captions: [],
    earlier: [],
    newest: [first],
  });
  assert.deepEqual(columnOf(replaces, 2), {
    captions: [],
    earlier: [],
    newest: [second],
  });
  assert.deepEqual(columnOf(replaces, 5), {
    captions: [],
    earlier: [],
    newest: [second],
  });
});

test("a list of clicks clears the column at each, and the parts add up between them", () => {
  const [first, second, third, fourth] = [0, 2, 4, 5].map((clicks) => ({
    clicks,
    markdown: `- Part ${String(clicks)}`,
  }));
  assert.ok(first && second && third && fourth);
  const photo = { clicks: 0, markdown: "Photo" };
  const parts = [first, second, third, fourth];
  const slide = { parts, captions: [photo], replaces: [4] };
  assert.deepEqual(columnOf(slide, 3), {
    captions: [photo],
    earlier: [first],
    newest: [second],
  });
  assert.deepEqual(columnOf(slide, 4), {
    captions: [],
    earlier: [],
    newest: [third],
  });
  assert.deepEqual(columnOf(slide, 5), {
    captions: [],
    earlier: [third],
    newest: [fourth],
  });
  // a click with no text of its own clears the column too
  assert.deepEqual(columnOf({ ...slide, replaces: [2, 3] }, 3), {
    captions: [],
    earlier: [],
    newest: [],
  });
});

test("handoutPages: a page shows the clicks since the page before it, its parts newest", () => {
  const first = { clicks: 0, markdown: "- First" };
  const second = { clicks: 2, markdown: "- Second" };
  const third = { clicks: 3, markdown: "- Third" };
  const fourth = { clicks: 5, markdown: "- Fourth" };
  const parts = [first, second, third, fourth];
  const runs = { parts, captions: [], replaces: false, pages: [3, 6] };
  assert.deepEqual(pageOf(runs, 0, 6), { first: 0, last: 3 });
  assert.deepEqual(pageOf(runs, 3, 6), { first: 0, last: 3 });
  assert.deepEqual(pageOf(runs, 4, 6), { first: 4, last: 6 });
  assert.deepEqual(pageOf(runs, 7, 7), { first: 7, last: 7 });
  assert.equal(mergedPage(pageOf(runs, 1, 6)), true);
  assert.equal(mergedPage(pageOf({ pages: [0, 2] }, 0, 2)), false);
  assert.deepEqual(columnOf(runs, 2), {
    captions: [],
    earlier: [],
    newest: [first, second],
  });
  assert.deepEqual(columnOf(runs, 3), {
    captions: [],
    earlier: [],
    newest: [first, second, third],
  });
  assert.deepEqual(columnOf(runs, 6), {
    captions: [],
    earlier: [first, second, third],
    newest: [fourth],
  });
  // a page whose clicks have no part keeps the last part newest
  assert.deepEqual(
    columnOf({ parts, captions: [], replaces: false, pages: [3, 4] }, 4),
    {
      captions: [],
      earlier: [first, second],
      newest: [third],
    },
  );
  assert.deepEqual(columnOf({ ...runs, replaces: true }, 6), {
    captions: [],
    earlier: [],
    newest: [fourth],
  });
  assert.deepEqual(pageClicks(runs, 6), [3, 6]);
});

test("handoutPages: each click has a page, or only the last, which shows them all", () => {
  assert.deepEqual(pageClicks({ pages: "each" }, 3), [0, 1, 2, 3]);
  assert.deepEqual(pageOf({ pages: "each" }, 2, 3), { first: 2, last: 2 });
  assert.deepEqual(pageClicks({ pages: "last" }, 3), [3]);
  assert.deepEqual(pageOf({ pages: "last" }, 1, 3), { first: 0, last: 3 });
  // a slide with no click has the same one page either way
  for (const pages of ["each", "last"] as const) {
    assert.deepEqual(pageClicks({ pages }, 0), [0]);
    assert.equal(mergedPage(pageOf({ pages }, 0, 0)), false);
  }
  const parts = [0, 2].map((clicks) => ({ clicks, markdown: "- Part" }));
  const last = { parts, captions: [], replaces: false, pages: "last" } as const;
  assert.deepEqual(columnOf(last, 2, 2).newest, parts);
});

test("a slide with no handout text has an empty column", () => {
  const none = {
    parts: [],
    captions: [],
    replaces: false,
    pages: "each",
  } as const;
  assert.deepEqual(columnOf(none, 0), EMPTY_COLUMN);
  // so has a click before the slide's first text
  const later = { ...none, parts: [{ clicks: 2, markdown: "- Later" }] };
  assert.deepEqual(columnOf(later, 0), EMPTY_COLUMN);
});

function slide(
  no: number,
  frontmatter: Record<string, unknown> = {},
  note = "",
): HandoutSlideInput {
  return { no, title: `Slide ${String(no)}`, frontmatter, note };
}

const SECTION = { layout: "section" };

test("the talk is every slide not hidden; a part runs from its section to the next, the cover in part 1", () => {
  const slides = [
    slide(1, { layout: "cover" }),
    slide(2, SECTION),
    slide(3),
    slide(4, SECTION),
    slide(5),
    slide(6, { handoutHidden: true }),
  ];
  const numbers = (part: number | null) =>
    handoutSlides(slides, part).map((each) => each.no);
  assert.deepEqual(numbers(null), [1, 2, 3, 4, 5]);
  assert.deepEqual(numbers(1), [1, 2, 3]);
  assert.deepEqual(numbers(2), [4, 5]);
  assert.throws(() => handoutSlides(slides, 3), { message: /no part 3/ });
  assert.throws(() => handoutSlides(slides, 0), { message: /no part 0/ });
});

test("a talk that starts with its section has it in part 1", () => {
  const slides = [slide(1, SECTION), slide(2), slide(3, SECTION)];
  assert.deepEqual(
    handoutSlides(slides, 1).map((each) => each.no),
    [1, 2],
  );
});

test("a slide's parts come from its frontmatter's text; an error names the slide", () => {
  const [found] = handoutSlides([slide(1, { handoutText: "- A point\n" })], 1);
  assert.deepEqual(found?.parts, [{ clicks: 0, markdown: "- A point" }]);
  assert.throws(
    () => handoutSlides([slide(7, { handoutText: "[click 2]\n" })], 1),
    { message: /^slide 7: handout text: not a marker/ },
  );
  assert.throws(() => handoutSlides([slide(8, { handoutHidden: "yes" })], 1), {
    message: /slide 8: handoutHidden must be true or false/,
  });
});

test("a handout comment that Slidev takes as the notes is an error", () => {
  for (const note of [
    "handout\n- A point\n",
    " HANDOUT\n- A point",
    "handout",
  ]) {
    assert.throws(() => handoutSlides([slide(5, {}, note)], null), {
      message: /slide 5: its handout comment is its last comment/,
    });
  }
  const cue = slide(5, {}, "handout: hold it up\n");
  assert.equal(handoutSlides([cue], null).length, 1);
});

test("handoutReplaces is a flag or a list of clicks, false when it is not there", () => {
  const [adds, replaces, clears] = handoutSlides(
    [
      slide(1),
      slide(2, { handoutReplaces: true }),
      slide(3, { handoutReplaces: [3, 8] }),
    ],
    1,
  );
  assert.equal(adds?.replaces, false);
  assert.equal(replaces?.replaces, true);
  assert.deepEqual(clears?.replaces, [3, 8]);
  for (const wrong of [1, "true", [], [8, 3]]) {
    assert.throws(
      () => handoutSlides([slide(9, { handoutReplaces: wrong })], 1),
      { message: /slide 9: handoutReplaces must be true, false or a list/ },
    );
  }
});

test("handoutPages is each, last or a list of clicks in order; each when it is not there", () => {
  const pages = handoutSlides(
    [undefined, "each", "last", [0, 4, 6]].map((value, index) =>
      slide(index + 1, value === undefined ? {} : { handoutPages: value }),
    ),
    1,
  ).map((each) => each.pages);
  assert.deepEqual(pages, ["each", "each", "last", [0, 4, 6]]);
  for (const wrong of [
    [],
    [4, 4],
    [6, 4],
    [-1],
    [1.5],
    ["4"],
    4,
    true,
    "all",
  ]) {
    assert.throws(() => handoutSlides([slide(9, { handoutPages: wrong })], 1), {
      message: /slide 9: handoutPages must be each, last or a list of clicks/,
    });
  }
});

/** The problems of a slide with `frontmatter` whose last click is
 *  `lastClick`. */
function problemsOf(
  frontmatter: Record<string, unknown>,
  lastClick: number,
): string[] {
  return handoutSlides([slide(1, frontmatter)], null).flatMap((each) =>
    slideProblems(each, lastClick),
  );
}

test("text, a caption or a description after the last click is a problem: it has no page", () => {
  const text =
    "- First\n[click:2]\n- Third\n\n> [!credit]\n> Photo.\n\n[visual: A wheel.]";
  assert.deepEqual(problemsOf({ handoutText: text }, 2), []);
  assert.deepEqual(problemsOf({ handoutText: text }, 1), [
    "its handout text has a part at click 2, after its last click, 1",
    "its handout text has a part at click 2, after its last click, 1",
    "its handout text has a part at click 2, after its last click, 1",
  ]);
});

test("a list of pages must end at the last click", () => {
  assert.deepEqual(problemsOf({ handoutPages: [3, 6] }, 6), []);
  assert.deepEqual(problemsOf({ handoutPages: [3, 6] }, 7), [
    "handoutPages must end at its last click, 7",
  ]);
  assert.deepEqual(problemsOf({ handoutPages: "last" }, 7), []);
});

test("a click that clears the column must be the first of its page", () => {
  const at = (pages: unknown, clear: number): number =>
    problemsOf({ handoutPages: pages, handoutReplaces: [clear] }, 6).length;
  assert.equal(at([4, 6], 5), 0);
  assert.equal(at([4, 6], 6), 1);
  assert.equal(at("each", 6), 0);
  assert.equal(at("last", 6), 1);
  assert.match(
    problemsOf({ handoutPages: "last", handoutReplaces: [2] }, 6).join(),
    /handoutReplaces clears the text at click 2/,
  );
});
