// The handout text of a slide: for each click, what a reader of the handout
// needs and the slide does not say (../docs/handout.md). It is a comment
// before the speaker notes (`<!-- handout ... -->`), so it shows neither on
// the slide nor in the presenter view. `[click]` (or `[click:N]`, N clicks)
// splits it into parts, as in the notes: each part is said from its click on.
// A part is Markdown. A `> [!credit]` block in it is a photo's caption: the
// page shows it small, under the slide. A `[visual: …]` marker in it describes
// what the slide shows, for a talk's text export: the page does not show it.
//
// Which slides and clicks get a page, and what the column under a page's
// slide shows, are here too. No Slidev, no DOM and no browser: the PDF tool
// (pdf.ts), the live page (../views/HandoutPage.vue) and the tests use it.

import { MARKDOWN, clickParts, splitCredits, splitVisuals } from "./comment.ts";

/** The frontmatter key that holds a slide's handout text, for the client,
 *  which has no comments (../setup/preparser.ts). */
export const TEXT_KEY = "handoutText";
/** The frontmatter key that leaves a slide out of the handout. */
export const HIDDEN_KEY = "handoutHidden";
/** The frontmatter key that clears a slide's column, where a click changes
 *  the slide's picture rather than adding to it. `true`: the column shows
 *  only its newest parts, so each click's text replaces the last. A list of
 *  clicks: the column clears at each of them, and adds up between them. */
export const REPLACES_KEY = "handoutReplaces";
/** The frontmatter key that says which clicks of a slide get a page
 *  (`PagesSetting`). The headmatter's `defaults` sets it for the talk. */
export const PAGES_KEY = "handoutPages";
/** The class that the handout puts on the `<html>` of the deck that shows a
 *  page of more than one click: the talk's style can then dim nothing on
 *  it. */
export const MERGED_CLASS = "handout-merged";

/** A part of a slide's handout text, or a photo's caption or a description
 *  in it. */
export interface HandoutPart {
  /** The click from which the part is said, the caption shows, or the slide
   *  is as described. */
  readonly clicks: number;
  readonly markdown: string;
}

const HANDOUT_COMMENT = /<!--\s*handout\s*\n([\s\S]*?)-->/i;
/** A bracket that starts with `click` but is not a marker, such as
 *  `[click 2]`: as prose, it would lose its click with no error. */
const NOT_A_MARKER = /\[\s*click\b[^\]\n]*\]?/i;
/** A bracket that starts with `visual` but is not a marker, such as
 *  `[visual]`: the page would print it. A link can start so. */
const NOT_A_VISUAL = /\[\s*visual\b(?![^\]]*\]\()[^\]\n]*\]?/i;
/** A block's marker that is left after the captions are taken out: one
 *  written wrong, such as `[!credits]`, or a second one in one block. */
const NOT_A_CAPTION = /\[![^\]\n]*\]?/;

/** The handout comment's text, or `null` if the slide has none. */
export function handoutCommentText(content: string): string | null {
  return HANDOUT_COMMENT.exec(content)?.[1] ?? null;
}

/** Whether a speaker note is the handout comment: it was the slide's last
 *  comment, so Slidev took it as the note, and the presenter view would show
 *  it. */
function noteIsHandoutText(note: string): boolean {
  return /^\s*handout\s*(\n|$)/i.test(note);
}

/** What a slide's handout comment holds. */
export interface HandoutText {
  /** The parts of its text, in order of their clicks. */
  readonly parts: readonly HandoutPart[];
  /** Its photos' captions (`> [!credit]` blocks), in order of their
   *  clicks, and at one click from left to right. */
  readonly captions: readonly HandoutPart[];
  /** What the slide shows, for a reader who cannot see it (`[visual: …]`
   *  markers), in order of their clicks. No page shows them. */
  readonly visuals: readonly HandoutPart[];
}

/** The parts, the captions and the descriptions of a slide's handout text. A
 *  part with no text is left out. Throws on a marker written wrong, and on a
 *  caption or a description with no text. */
export function parseHandoutText(text: string): HandoutText {
  const parts: HandoutPart[] = [];
  const captions: HandoutPart[] = [];
  const visuals: HandoutPart[] = [];
  for (const { clicks, text: part } of clickParts(text)) {
    const wrong = NOT_A_MARKER.exec(part);
    if (wrong) {
      throw new Error(
        `handout text: not a marker: ${wrong[0]}; the markers are [click] and [click:N]`,
      );
    }
    const described = splitVisuals(part);
    const notVisual = NOT_A_VISUAL.exec(described.text);
    if (notVisual) {
      throw new Error(
        `handout text: not a description: ${notVisual[0]}; a description is [visual: its words], with no [ or ] in its words`,
      );
    }
    if (described.visuals.includes("")) {
      throw new Error("handout text: a [visual: …] with no words");
    }
    visuals.push(
      ...described.visuals.map((markdown) => ({ clicks, markdown })),
    );
    const { text: prose, credits } = splitCredits(described.text);
    for (const markdown of [prose, ...credits]) {
      const block = NOT_A_CAPTION.exec(markdown);
      if (block) {
        throw new Error(
          `handout text: not a caption: ${block[0]}; a caption is a quote block of its own, with > [!credit] alone on its first line`,
        );
      }
    }
    if (credits.includes("")) {
      throw new Error("handout text: a caption with no text");
    }
    const markdown = prose.trim();
    if (markdown !== "") parts.push({ clicks, markdown });
    captions.push(...credits.map((credit) => ({ clicks, markdown: credit })));
  }
  return { parts, captions, visuals };
}

/** Which clicks of a slide get a page of the handout: each of them, only
 *  the last, or those of a list, in order, the slide's last click last. A
 *  page shows the slide at its click, and stands for each click since the
 *  page before it, so those clicks must only add to the slide. */
export type PagesSetting = "each" | "last" | readonly number[];

/** A slide as the handout reads it. */
export interface HandoutSlideInput {
  /** Its number in the talk: Slidev's, which leaves the hidden slides out. */
  readonly no: number;
  readonly title: string;
  /** Its frontmatter, with the headmatter's `defaults` under it, as Slidev
   *  gives it to the client. */
  readonly frontmatter: Readonly<Record<string, unknown>>;
  /** Its speaker notes: its last comment. */
  readonly note: string;
}

/** A slide of the handout, its parts, its captions and its descriptions. */
export interface HandoutSlide extends HandoutText {
  readonly no: number;
  readonly title: string;
  /** Whether a page's parts replace the earlier ones in the column
   *  (`handoutReplaces`), rather than add to them; or the clicks that clear
   *  the column, in order, where the parts add up between them. */
  readonly replaces: boolean | readonly number[];
  readonly pages: PagesSetting;
}

/** The index in `slides` of each part's first slide: each section's but
 *  the first, whose part starts at the first slide, the cover's. */
function partStarts(slides: readonly HandoutSlideInput[]): number[] {
  const sections = slides.flatMap((slide, index) =>
    slide.frontmatter["layout"] === "section" ? [index] : [],
  );
  return [0, ...sections.slice(1)];
}

/** The slides of the handout of the talk whose slides are `slides`, in
 *  order: all of them, for `part` `null`, or those of part `part` (from 1),
 *  from its section slide to the slide before the next section. Part 1
 *  starts at the first slide, so the cover is in it. A slide with
 *  `handoutHidden: true` is left out. Throws if the talk has no such part. */
export function handoutSlides(
  slides: readonly HandoutSlideInput[],
  part: number | null,
): HandoutSlide[] {
  return partOf(slides, part).filter(shown).map(handoutSlide);
}

/** All of `slides`, for `part` `null`, or those of part `part`. */
function partOf(
  slides: readonly HandoutSlideInput[],
  part: number | null,
): readonly HandoutSlideInput[] {
  if (part === null) return slides;
  const starts = partStarts(slides);
  const start = starts[part - 1];
  if (!Number.isInteger(part) || start === undefined) {
    throw new Error(
      `the talk has no part ${String(part)}: it has ${String(starts.length)}`,
    );
  }
  return slides.slice(start, starts[part]);
}

/** Whether `slide` is in the handout: it has no `handoutHidden: true`. */
function shown(slide: HandoutSlideInput): boolean {
  const value = slide.frontmatter[HIDDEN_KEY];
  if (value !== undefined && typeof value !== "boolean") {
    throw new Error(
      `slide ${String(slide.no)}: ${HIDDEN_KEY} must be true or false`,
    );
  }
  return value !== true;
}

/** Which clicks of `slide` get a page (`handoutPages`): each, if it has no
 *  such key. */
function pagesOf(slide: HandoutSlideInput): PagesSetting {
  const value = slide.frontmatter[PAGES_KEY] ?? "each";
  if (value === "each" || value === "last" || isClicks(value)) return value;
  throw new Error(
    `slide ${String(slide.no)}: ${PAGES_KEY} must be each, last or a list of clicks, in order, such as [4, 6]`,
  );
}

/** What clears the column of `slide` (`handoutReplaces`). */
function replacesOf(slide: HandoutSlideInput): boolean | readonly number[] {
  const value = slide.frontmatter[REPLACES_KEY] ?? false;
  if (typeof value === "boolean" || isClicks(value)) return value;
  throw new Error(
    `slide ${String(slide.no)}: ${REPLACES_KEY} must be true, false or a list of clicks, in order, such as [8]`,
  );
}

/** Whether `value` is a list of one or more clicks, each after the one
 *  before it. */
function isClicks(value: unknown): value is readonly number[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  let before = -1;
  return value.every((click: unknown) => {
    if (typeof click !== "number" || !Number.isInteger(click)) return false;
    const after = click > before;
    before = click;
    return after;
  });
}

/** `slide` with what its handout text holds. */
function handoutSlide(slide: HandoutSlideInput): HandoutSlide {
  const text = slide.frontmatter[TEXT_KEY];
  const pages = pagesOf(slide);
  const replaces = replacesOf(slide);
  if (noteIsHandoutText(slide.note)) {
    throw new Error(
      `slide ${String(slide.no)}: its handout comment is its last comment, so Slidev takes it as the speaker notes: put the notes' comment after it`,
    );
  }
  try {
    return {
      no: slide.no,
      title: slide.title,
      ...parseHandoutText(typeof text === "string" ? text : ""),
      replaces,
      pages,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`slide ${String(slide.no)}: ${message}`, {
      cause: error,
    });
  }
}

/** The clicks of `slide` that get a page, in order, of the clicks from 0
 *  through `lastClick`, its last. */
export function pageClicks(
  { pages }: Pick<HandoutSlide, "pages">,
  lastClick: number,
): readonly number[] {
  switch (pages) {
    case "each":
      return Array.from({ length: lastClick + 1 }, (_, click) => click);
    case "last":
      return [lastClick];
    default:
      return pages;
  }
}

/** The clicks that one page of the handout shows, from `first` through
 *  `last`: the page is at `last`. */
export interface PageRun {
  readonly first: number;
  readonly last: number;
}

/** The page of `slide` that shows `click`, where the slide's last click is
 *  `lastClick`. A click after the slide's pages has a page of its own:
 *  `slideProblems` reports such a slide. */
export function pageOf(
  slide: Pick<HandoutSlide, "pages">,
  click: number,
  lastClick: number,
): PageRun {
  const pages = pageClicks(slide, lastClick);
  const index = pages.findIndex((page) => page >= click);
  const last = pages[index];
  if (last === undefined) return { first: click, last: click };
  return { first: index === 0 ? 0 : (pages[index - 1] ?? 0) + 1, last };
}

/** Whether `page` shows more than one click: then nothing on its slide
 *  dims (`MERGED_CLASS`). */
export function mergedPage(page: PageRun): boolean {
  return page.first < page.last;
}

/** What is wrong with the handout of `slide`, whose last click is
 *  `lastClick`: text or a description after its last click, which has no
 *  page; pages that
 *  do not end there; or a click that clears the column inside a page, which
 *  would lose the text of the page's earlier clicks. Slidev counts a slide's
 *  clicks only as it draws the slide, so these are checked apart from the
 *  text itself. */
export function slideProblems(
  slide: HandoutSlide,
  lastClick: number,
): string[] {
  const problems = [...slide.parts, ...slide.captions, ...slide.visuals]
    .filter((part) => part.clicks > lastClick)
    .map(
      (part) =>
        `its handout text has a part at click ${String(part.clicks)}, after its last click, ${String(lastClick)}`,
    );
  if (pageClicks(slide, lastClick).at(-1) !== lastClick) {
    problems.push(
      `${PAGES_KEY} must end at its last click, ${String(lastClick)}`,
    );
  }
  const clears = typeof slide.replaces === "boolean" ? [] : slide.replaces;
  for (const clear of clears) {
    if (pageOf(slide, clear, lastClick).first < clear) {
      problems.push(
        `${REPLACES_KEY} clears the text at click ${String(clear)}, which must be the first click of a page (${PAGES_KEY})`,
      );
    }
  }
  return problems;
}

/** What the column under a page's slide shows: the slide's parts up to the
 *  page's click. The newest are the parts of the page's clicks. A page whose
 *  clicks have no part keeps the last part newest. A slide whose parts
 *  replace each other shows no earlier ones. The captions are those of the
 *  photos on the slide: all so far, or, where the parts replace each other,
 *  those of the newest click that has a part or a caption. A click that
 *  clears the column takes away the parts and the captions before it. */
export interface Column {
  readonly captions: readonly HandoutPart[];
  readonly earlier: readonly HandoutPart[];
  readonly newest: readonly HandoutPart[];
}

/** A column with nothing in it: its box still shows. */
export const EMPTY_COLUMN: Column = { captions: [], earlier: [], newest: [] };

/** The column of `slide` at `click`, which `page` shows: on the page, or on
 *  the live page, at a click on the way to it. */
export function columnAt(
  slide: Pick<HandoutSlide, "parts" | "captions" | "replaces">,
  click: number,
  page: PageRun,
): Column {
  const { replaces } = slide;
  const cleared =
    typeof replaces === "boolean"
      ? 0
      : (replaces.findLast((clear) => clear <= click) ?? 0);
  const inColumn = (part: HandoutPart): boolean =>
    part.clicks >= cleared && part.clicks <= click;
  const said = slide.parts.filter(inColumn);
  const captions = slide.captions.filter(inColumn);
  const from = Math.min(page.first, lastClickOf(said));
  const captionsFrom = Math.min(
    page.first,
    lastClickOf([...said, ...captions]),
  );
  return {
    captions:
      replaces === true
        ? captions.filter((caption) => caption.clicks >= captionsFrom)
        : captions,
    earlier: replaces === true ? [] : said.filter((part) => part.clicks < from),
    newest: said.filter((part) => part.clicks >= from),
  };
}

/** The last click of `parts`: before every click, if there are none. */
function lastClickOf(parts: readonly HandoutPart[]): number {
  return Math.max(...parts.map((part) => part.clicks));
}

/** A part's or a caption's Markdown as HTML, with the typographer. */
export function partHtml(part: HandoutPart): string {
  return MARKDOWN.render(part.markdown);
}
