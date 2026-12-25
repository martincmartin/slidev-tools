// A page of the handout: on top, the slide at one click, as Slidev prints
// it; under it, its photos' captions and the column of the slide's handout
// text up to that click, as wide as the slide (../docs/handout.md, "The
// page"). No browser here: pdf.ts prints the page, the live page
// (../views/HandoutPage.vue) shows it, and the tests read its HTML.

import { partHtml } from "./text.ts";
import type { Column, HandoutPart } from "./text.ts";

/** The size of a slide, in CSS px: Slidev's canvas, from the deck's
 *  `canvasWidth` and `aspectRatio`, with its height rounded up, as Slidev
 *  rounds it. An iframe of another size fits the slide inside it, with a
 *  hairline of the iframe's white at its edges. */
export interface Canvas {
  readonly width: number;
  readonly height: number;
}

/** The column's least height, as a share of the slide's: its padding
 *  included. So most pages with text are the same size. A longer text makes
 *  its own page taller: no text is cut to fit. */
const COLUMN_SHARE = 0.6;
/** The page's printed width, in inches: US Letter's, so that a viewer's
 *  100% shows the whole page in a laptop's window. */
const PAGE_WIDTH_IN = 8.5;
const CSS_PX_PER_IN = 96;
/** The captions' line, in CSS px: its type, its height, and the space over
 *  it. It stands in the column's top padding, so a line of captions does not
 *  move the text; a second line does. */
const CAPTION = { fontSize: 14, lineHeight: 19, above: 8 } as const;
/** The column's padding at its top and bottom, in CSS px. */
const COLUMN_PADDING = 36;

/** The column's least height under a slide of `canvas`, in CSS px. */
export function columnHeight(canvas: Canvas): number {
  return Math.round(canvas.height * COLUMN_SHARE);
}

/** `page.pdf`'s scale: the CSS px of a page as wide as `canvas` to its
 *  printed size. */
export function pdfScale(canvas: Canvas): number {
  return (PAGE_WIDTH_IN * CSS_PX_PER_IN) / canvas.width;
}

/** The printed size of a page as wide as `canvas` and `height` CSS px tall,
 *  as `page.pdf` takes it. */
export function printedSize(
  canvas: Canvas,
  height: number,
): { readonly width: string; readonly height: string } {
  return {
    width: `${String(PAGE_WIDTH_IN)}in`,
    height: `${String((height * pdfScale(canvas)) / CSS_PX_PER_IN)}in`,
  };
}

/** What a page takes from the built deck's index.html: its style sheets'
 *  `<link>`s (the deck's fonts and colours) and the class of its
 *  `<html>`. */
export interface DeckHead {
  readonly links: readonly string[];
  readonly htmlClass: string;
}

/** The head of a built deck's index.html. */
export function deckHead(index: string): DeckHead {
  const links = index.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/g) ?? [];
  if (links.length === 0) throw new Error("index.html: no style sheet");
  const htmlClass = /<html\b[^>]*\bclass="([^"]*)"/.exec(index)?.[1] ?? "";
  return { links, htmlClass };
}

/** `text` for an HTML attribute's value in double quotes. */
function attribute(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
}

/** The address of slide `slide` printed at click `click`: the page that
 *  `slidev export --per-slide --with-clicks` prints. */
export function printedSlidePath(slide: number, click: number): string {
  return `/${String(slide)}?print=clicks&clicks=${String(click)}`;
}

function partsHtml(parts: readonly HandoutPart[], kind: string): string {
  return parts
    .map((part) => `<div class="handout-${kind}">${partHtml(part)}</div>`)
    .join("");
}

/** The style of a page, and the colours of the live page around it. Each is
 *  a `.slidev-layout`, so that it has the talk's paper, ink and type, as a
 *  slide has them; the rules here are more specific than Slidev's own for a
 *  layout's padding and lists. A colour role comes from the talk's
 *  `--palette-*` colours, if it has them, and else from the ink. */
export function pageStyle(canvas: Canvas): string {
  return `
html, body { margin: 0; }
.slidev-layout.handout-colours {
  --handout-muted: var(--palette-muted, color-mix(in srgb, currentColor 65%, transparent));
  --handout-border: var(--palette-border, color-mix(in srgb, currentColor 20%, transparent));
  --handout-wash: color-mix(in srgb, currentColor 12%, transparent);
  --handout-accent: var(--palette-accent, var(--slidev-theme-primary));
}
.slidev-layout.handout-page {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: ${String(canvas.width)}px;
  height: auto;
  min-height: ${String(canvas.height)}px;
  padding: 0;
  overflow: hidden;
}
.handout-page .handout-slide {
  display: block;
  flex: none;
  width: ${String(canvas.width)}px;
  height: ${String(canvas.height)}px;
  border: 0;
}
.handout-page .handout-column {
  flex: none;
  min-height: ${String(columnHeight(canvas))}px;
  box-sizing: border-box;
  padding: ${String(COLUMN_PADDING)}px 32px;
  border-top: 1px solid var(--handout-border);
  font-size: 18px;
  line-height: 1.45;
  overflow: hidden;
}
.handout-page .handout-captions {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  margin: ${String(CAPTION.above - COLUMN_PADDING)}px 0 ${String(COLUMN_PADDING - CAPTION.above - CAPTION.lineHeight)}px;
  color: var(--handout-muted);
  font-size: ${String(CAPTION.fontSize)}px;
  line-height: ${String(CAPTION.lineHeight)}px;
}
.handout-page .handout-captions .handout-caption p { margin: 0; }
.handout-page .handout-earlier { color: var(--handout-muted); }
.handout-page .handout-column p { margin: 0 0 0.6em; line-height: inherit; }
.handout-page .handout-column ul,
.handout-page .handout-column ol { margin: 0 0 0.6em; padding-left: 1.2em; }
.handout-page .handout-column ul { list-style: disc; }
.handout-page .handout-column ol { list-style: decimal; }
.handout-page .handout-column li {
  margin: 0 0 0.3em;
  padding-left: 0;
  line-height: inherit;
}
.handout-page .handout-column a { color: var(--handout-accent); }
.handout-page .handout-column sup { line-height: 0; }
`;
}

/** The HTML inside a column: its photos' captions in a row, if it has any,
 *  then its earlier parts, then its newest. */
export function columnHtml(column: Column): string {
  const captions =
    column.captions.length === 0
      ? ""
      : `<div class="handout-captions">${partsHtml(column.captions, "caption")}</div>`;
  return `${captions}${partsHtml(column.earlier, "earlier")}${partsHtml(column.newest, "newest")}`;
}

/** A page's HTML, with `slide` (HTML) on top and `column`, if there is one,
 *  under it. */
function pageBody(slide: string, column: Column | null): string {
  const under =
    column === null
      ? ""
      : `\n<div class="handout-column">${columnHtml(column)}</div>`;
  return `<div class="slidev-layout handout-colours handout-page">
${slide}${under}
</div>`;
}

/** The HTML of the page of one click: the deck's style sheets, the slide
 *  in an iframe at `slidePath` (`printedSlidePath`), and `column`. */
export function pageHtml(
  head: DeckHead,
  canvas: Canvas,
  slidePath: string,
  column: Column | null,
): string {
  const slide = `<iframe class="handout-slide" src="${attribute(slidePath)}" scrolling="no"></iframe>`;
  return `<!DOCTYPE html>
<html lang="en" class="${attribute(head.htmlClass)}">
<head>
<meta charset="utf-8">
${head.links.join("\n")}
<style>${pageStyle(canvas)}</style>
</head>
<body>
${pageBody(slide, column)}
</body>
</html>
`;
}

/** A page with an empty box for its slide, as HTML: the live page puts the
 *  deck over the box. */
export function slidelessPage(column: Column | null): string {
  return pageBody('<div class="handout-slide"></div>', column);
}

/** The height of the one page in `root`, in whole CSS px. It runs in the
 *  page, so it uses no import: pdf.ts gives it to Playwright, and
 *  HandoutPage.vue calls it. The page's scale does not change it. */
export function pageHeight(root: ParentNode): number {
  const page = root.querySelector<HTMLElement>(".handout-page");
  if (page === null) throw new Error("no page of the handout");
  return Math.ceil(Number.parseFloat(getComputedStyle(page).height));
}
