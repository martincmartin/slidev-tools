// What the live page (../views/HandoutPage.vue) reads, with no Vue: the
// talk's slides from Slidev's routes, which the handout's build reads too
// (../setup/main.ts), and the deck in the page's iframe (../docs/handout.md,
// "The live page").

import { TEXT_PX, columnHeight } from "./page.ts";
import type { Canvas } from "./page.ts";
import { handoutSlides } from "./text.ts";
import type { HandoutSlide, HandoutSlideInput } from "./text.ts";

/** A slide as Slidev's routes give it: the part of a route that the handout
 *  reads. */
export interface RoutedSlide {
  readonly no: number;
  readonly meta: {
    readonly slide?: {
      readonly title?: string;
      readonly note?: string;
      readonly frontmatter?: Record<string, unknown>;
    };
  };
}

/** The tags in a slide's title: Slidev gives it as the slide's Markdown has
 *  it, with its HTML. */
const TAGS = /<\/?[a-z][^>]*>/gi;

/** The slide of `route`, as the handout reads it. */
export function routeInput(route: RoutedSlide): HandoutSlideInput {
  const { slide } = route.meta;
  return {
    no: route.no,
    title: (slide?.title ?? "").replace(TAGS, ""),
    frontmatter: slide?.frontmatter ?? {},
    note: slide?.note ?? "",
  };
}

/** A slide's handout text that does not parse, or a flag that is not
 *  one. */
export interface SlideError {
  readonly no: number;
  readonly message: string;
}

/** The talk's handout, as the live page shows it. */
export interface TalkHandout {
  /** The slides in the handout, in order. */
  readonly slides: readonly HandoutSlide[];
  readonly errors: readonly SlideError[];
}

/** The handout of the talk whose slides are `inputs`, as the PDF tool makes
 *  it (`handoutSlides`), but with each slide's error kept, so that the other
 *  slides still show. */
export function talkHandout(inputs: readonly HandoutSlideInput[]): TalkHandout {
  const slides: HandoutSlide[] = [];
  const errors: SlideError[] = [];
  for (const input of inputs) {
    try {
      slides.push(...handoutSlides([input], null));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push({ no: input.no, message });
    }
  }
  return { slides, errors };
}

/** Where the deck in a frame is. */
export interface DeckPlace {
  readonly no: number;
  readonly clicks: number;
  /** The slide's last click. */
  readonly clicksTotal: number;
}

/** The address of the deck in the page's frame. `address` is the deck's own,
 *  absolute. Slidev reads `embedded` from the address's query, and not from
 *  its hash, where the web build has the slide and its click. */
export function framedDeck(address: string): string {
  const url = new URL(address);
  url.searchParams.set("embedded", "true");
  return url.href;
}

/** The media query of a touch screen with no keys, as on a phone. */
export const TOUCH_SCREEN = "(hover: none) and (pointer: coarse)";

/** CSS px: if the PDF's page, scaled to the window, would show its text
 *  smaller than this, the slide and the text get boxes of their own. A
 *  phone's page has 6 to 8 px, and a small laptop's 14. */
const LEAST_TEXT_PX = 11;
/** CSS px: the footer's line, if the window is wide enough for one. */
export const LINE_HEIGHT = 28;
/** The slide's least share of the width, with its text beside it. */
const SLIDE_SHARE = 0.6;
/** CSS px: the width of a text beside its slide, about 40 characters. A wider
 *  window makes the slide wider, and not the text. */
const BESIDE_WIDTH = 300;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** A box in the live page, in CSS px. */
export interface Box extends Size {
  readonly left: number;
  readonly top: number;
}

/** Where the live page shows a slide and its text: as the PDF's page does,
 *  drawn at `scale`, over the footer; or, in a window too small for that, each
 *  in a box of its own, so that the text can have a size that is easy to read.
 *  The footer is then under the text only, as wide as its box. */
export type ViewLayout =
  | { readonly kind: "page"; readonly scale: number }
  | { readonly kind: "boxes"; readonly slide: Box; readonly text: Box };

/** The layout in a window of the size `view`, for a page `pageTall` CSS px
 *  tall and a footer `footerTall`. The text's box is beside the slide in a wide
 *  window, and under it in a tall one. */
export function viewLayout(
  view: Size,
  canvas: Canvas,
  pageTall: number,
  footerTall: number,
): ViewLayout {
  const { width, height } = view;
  const scaleOf = (tall: number, footer: number): number =>
    Math.max(0.1, Math.min(width / canvas.width, (height - footer) / tall));
  // from the least page and footer, not these: neither a long text nor a
  // footer that wraps, as it does in one kind only, must change the kind
  const least = scaleOf(canvas.height + columnHeight(canvas), LINE_HEIGHT);
  if (TEXT_PX * least >= LEAST_TEXT_PX) {
    return { kind: "page", scale: scaleOf(pageTall, footerTall) };
  }
  const ratio = canvas.width / canvas.height;
  const beside = width > height;
  const slideWidth = beside
    ? Math.min(
        Math.max(width * SLIDE_SHARE, width - BESIDE_WIDTH),
        height * ratio,
      )
    : width;
  const slideHeight = slideWidth / ratio;
  const left = beside ? slideWidth : 0;
  const top = beside ? 0 : slideHeight;
  return {
    kind: "boxes",
    slide: {
      left: 0,
      top: beside ? (height - slideHeight) / 2 : 0,
      width: slideWidth,
      height: slideHeight,
    },
    text: {
      left,
      top,
      width: width - left,
      height: Math.max(0, height - top - footerTall),
    },
  };
}

/** A step of the deck, by the name of its nav's function. */
export type DeckStep = "next" | "prev" | "nextSlide" | "prevSlide";

/** `object[key]`, or `undefined` if `object` is not an object. */
function field(object: unknown, key: string): unknown {
  return typeof object === "object" && object !== null
    ? (object as Record<string, unknown>)[key]
    : undefined;
}

/** The nav of the deck in `view`: its `$slidev.nav`, on `window.__slidev__`.
 *  Slidev puts it there on the dev server only, and ../setup/main.ts in the web
 *  build. Nothing while the deck loads:
 *  until its router has read the address, `hasPrimarySlide` is false, and its
 *  slide is slide 1, whatever the address says. */
function navOf(view: Window | null): unknown {
  const nav = field(field(view, "__slidev__"), "nav");
  return field(nav, "hasPrimarySlide") === true ? nav : undefined;
}

/** Where the deck in `view` is, or `null` while it loads. */
export function deckPlace(view: Window | null): DeckPlace | null {
  const nav = navOf(view);
  const no = field(nav, "currentSlideNo");
  const clicks = field(nav, "clicks");
  const clicksTotal = field(nav, "clicksTotal");
  return typeof no === "number" &&
    typeof clicks === "number" &&
    typeof clicksTotal === "number"
    ? { no, clicks, clicksTotal }
    : null;
}

/** Calls the deck's nav's `name` with `args`: a step, or `go`. Does
 *  nothing while the deck loads. */
export async function moveDeck(
  view: Window | null,
  name: DeckStep | "go",
  ...args: number[]
): Promise<void> {
  const nav = navOf(view);
  const move = field(nav, name);
  if (typeof move !== "function") return;
  await (move as (...args: number[]) => unknown)(...args);
}

/** The keys of a key press that the page reads. */
export interface KeyPress {
  readonly key: string;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
  /** Where the key went: an element of the page or of the deck's frame. */
  readonly target: unknown;
}

/** Whether `target` takes typed text, so that its keys are not the
 *  page's. By tag name: the target can be in the deck's frame, another
 *  document, whose classes `instanceof` does not know. */
function takesText(target: unknown): boolean {
  const tag = field(target, "tagName");
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Whether `press` is a plain key, with no Command, Control or Alt, and
 *  not typed into a field. */
function plain(press: KeyPress): boolean {
  return (
    !press.metaKey &&
    !press.ctrlKey &&
    !press.altKey &&
    !takesText(press.target)
  );
}

/** The step of the deck that `press` makes, as the deck's own keys
 *  (Slidev's `setup/shortcuts.ts`), or `undefined`. */
export function stepOf(press: KeyPress): DeckStep | undefined {
  if (!plain(press)) return undefined;
  switch (press.key) {
    case " ":
      return press.shiftKey ? "prev" : "next";
    case "ArrowRight":
      return press.shiftKey ? "nextSlide" : "next";
    case "ArrowLeft":
      return press.shiftKey ? "prevSlide" : "prev";
    case "PageDown":
      return "next";
    case "PageUp":
      return "prev";
    case "ArrowDown":
      return "nextSlide";
    case "ArrowUp":
      return "prevSlide";
    default:
      return undefined;
  }
}

/** The keys that open the chooser: the keys of the deck's own overview
 *  and its "go to" box. */
const CHOOSER_KEYS = new Set(["o", "`", "g"]);

/** Whether `press` opens the chooser. */
export function opensChooser(press: KeyPress): boolean {
  return plain(press) && !press.shiftKey && CHOOSER_KEYS.has(press.key);
}

/** A slide as the chooser lists it. */
export interface ChooserRow {
  readonly no: number;
  readonly title: string;
  /** What the handout has of it, or its problem; empty if nothing to say. */
  readonly note: string;
  readonly problem: boolean;
}

/** The rows of `rows` (in the talk's order) that `query` names. Digits name
 *  each slide whose number starts with them, so the slide with that number
 *  comes first. Other text names each slide whose title has each of its
 *  words, in any case. An empty query names every slide. */
export function matchingRows(
  rows: readonly ChooserRow[],
  query: string,
): ChooserRow[] {
  const text = query.trim().toLowerCase();
  if (text === "") return [...rows];
  if (/^\d+$/.test(text)) {
    return rows.filter((row) => String(row.no).startsWith(text));
  }
  const words = text.split(/\s+/);
  return rows.filter((row) => {
    const title = row.title.toLowerCase();
    return words.every((word) => title.includes(word));
  });
}
