// The handout of a talk, or of one part of it, as a PDF: each slide on top,
// and its handout text under it (../docs/handout.md). It builds the deck for
// the handout, asks the deck for its slides and their clicks (deck.ts), prints
// each page in Chromium (page.ts), several at once, and joins them with
// pdf-lib, as Slidev's export does, with one copy of each shared stream
// (dedupe.ts).

import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PDFDocument } from "pdf-lib";
import type { Frame, Page } from "playwright-chromium";
import {
  ORIGIN,
  openTab,
  paint,
  slideSelector,
  slideSettled,
  withBrowser,
} from "./browser.ts";
import { BUILD_VARIABLE } from "./deck.ts";
import type { HandoutDeck } from "./deck.ts";
import { dedupeStreams } from "./dedupe.ts";
import {
  deckHead,
  pageHeight,
  pageHtml,
  pdfScale,
  printedSize,
  printedSlidePath,
} from "./page.ts";
import type { Canvas, DeckHead } from "./page.ts";
import {
  MERGED_CLASS,
  columnAt,
  handoutSlides,
  mergedPage,
  pageClicks,
  pageOf,
  slideProblems,
} from "./text.ts";
import type { HandoutSlide, PageRun } from "./text.ts";

/** The address of the page that this tool writes for each click. */
const PAGE_URL = `${ORIGIN}/__handout__.html`;
/** How many pages print at once, each in a tab of its own: each loads the
 *  deck in its iframe, which takes most of a page's time. More than six was
 *  no faster (../docs/handout.md, "How it works"). */
const PRINTERS = 6;
/** Device pixels for each CSS px: a canvas prints as an image, and a monitor
 *  shows the slide at about 1.4 times its size. */
const DEVICE_SCALE = 2;
/** The tab, before the deck gives its own size. */
const FIRST_VIEWPORT = { width: 980, height: 980 };

/** Builds the deck of the talk in `root` into `out`, for the handout, with
 *  the talk's own Slidev. Its output goes to stderr. */
function buildDeck(root: string, out: string): void {
  const require = createRequire(join(root, "package.json"));
  const slidev = join(
    dirname(require.resolve("@slidev/cli/package.json")),
    "bin",
    "slidev.mjs",
  );
  execFileSync(
    process.execPath,
    // the tool opens a slide at /N, from the root of a site
    [slidev, "build", `--out=${out}`, "--base=/", "--router-mode=history"],
    {
      cwd: root,
      env: { ...process.env, [BUILD_VARIABLE]: "1" },
      stdio: ["ignore", 2, 2],
    },
  );
}

/** A deck in a tab, without its functions, which a tab cannot give. */
type DeckFacts = Pick<HandoutDeck, "canvas" | "title" | "slides">;

/** What the deck in `page` says of itself. */
async function deckFacts(page: Page): Promise<DeckFacts> {
  await page.goto(`${ORIGIN}/1`);
  await page.waitForFunction(() => window.__handout__ !== undefined);
  // through JSON: a frontmatter value can be something that a tab cannot give
  const facts = await page.evaluate(() => {
    const deck = window.__handout__;
    return JSON.stringify({
      canvas: deck?.canvas,
      title: deck?.title,
      slides: deck?.slides,
    });
  });
  return JSON.parse(facts) as DeckFacts;
}

/** The last click of slide `slide` of the deck in `page`: goes to the slide,
 *  and waits until its content is there. Slidev loads a slide's code apart
 *  from the deck's, and counts its clicks as it draws it: before that, the
 *  slide has none, and the handout would lose pages with no error. */
async function lastClick(page: Page, slide: number): Promise<number> {
  await page.evaluate((no) => window.__handout__?.go(no), slide);
  await page.waitForSelector(`${slideSelector(slide)} .slidev-layout`, {
    state: "attached",
  });
  await paint(page);
  return page.evaluate(() => window.__handout__?.lastClick() ?? 0);
}

/** A page of the handout: a slide, and the clicks that the page shows. */
interface HandoutPage {
  readonly slide: HandoutSlide;
  readonly run: PageRun;
}

/** The pages of `slide`, whose last click is `last`. */
function pagesOfSlide(slide: HandoutSlide, last: number): HandoutPage[] {
  return pageClicks(slide, last).map((click) => ({
    slide,
    run: pageOf(slide, click, last),
  }));
}

/** Throws if there are `problems`: one error, with a line for each. */
function refuse(problems: readonly string[]): void {
  if (problems.length > 0) throw new Error([...new Set(problems)].join("\n"));
}

/** What every page is printed with. */
interface Printing {
  readonly head: DeckHead;
  readonly canvas: Canvas;
}

/** Dims nothing on the slide in `frame`, for a page of more than one click
 *  (`MERGED_CLASS`), and waits until its text's fades end. */
async function undim(frame: Frame): Promise<void> {
  await frame.evaluate(async (name) => {
    document.documentElement.classList.add(name);
    // getAnimations() applies the new style first, so the fades have begun
    const fades = document
      .getAnimations()
      .filter((animation) => animation instanceof CSSTransition);
    await Promise.all(
      fades.map((fade) => fade.finished.catch(() => undefined)),
    );
  }, MERGED_CLASS);
  await paint(frame);
}

/** Show `html` in `tab`, at `PAGE_URL`, so that the deck's style sheets load
 *  from the served build. */
async function showPage(tab: Page, html: string): Promise<void> {
  await tab.route(PAGE_URL, (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  try {
    await tab.goto(PAGE_URL);
  } finally {
    await tab.unroute(PAGE_URL);
  }
}

/** The PDF of `page`: one page, as tall as its text needs. */
async function printPage(
  tab: Page,
  { head, canvas }: Printing,
  { slide, run }: HandoutPage,
): Promise<Uint8Array> {
  const path = printedSlidePath(slide.no, run.last);
  await showPage(
    tab,
    pageHtml(head, canvas, path, columnAt(slide, run.last, run)),
  );
  const frame = await (await tab.waitForSelector("iframe")).contentFrame();
  if (frame === null) throw new Error("the slide's iframe has no frame");
  await slideSettled(frame, slide.no);
  if (mergedPage(run)) await undim(frame);
  await frame.evaluate(() => document.fonts.ready.then(() => undefined));
  await tab.evaluate(() => document.fonts.ready.then(() => undefined));
  const height = await tab.locator("body").evaluate(pageHeight);
  // a whole number of px, so that no hairline of the paper shows under it
  await tab.addStyleTag({
    content: `.slidev-layout.handout-page { min-height: ${String(height)}px; }`,
  });
  return tab.pdf({
    ...printedSize(canvas, height),
    scale: pdfScale(canvas),
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
    printBackground: true,
    pageRanges: "1",
  });
}

/** The PDF of each of `pages`, in order, printed in `PRINTERS` tabs of
 *  `first`'s context at once: `first` and new ones, which it closes. */
async function printAll(
  first: Page,
  printing: Printing,
  pages: readonly HandoutPage[],
): Promise<Uint8Array[]> {
  const more = await Promise.all(
    Array.from({ length: Math.min(PRINTERS, pages.length) - 1 }, () =>
      first.context().newPage(),
    ),
  );
  try {
    const tabs = [first, ...more];
    await Promise.all(tabs.map((tab) => tab.emulateMedia({ media: "screen" })));
    const printed: Uint8Array[] = [];
    let next = 0;
    await Promise.all(
      tabs.map(async (tab) => {
        for (;;) {
          const index = next++;
          const page = pages[index];
          if (page === undefined) return;
          printed[index] = await printPage(tab, printing, page);
        }
      }),
    );
    return printed;
  } finally {
    await Promise.all(more.map((tab) => tab.close()));
  }
}

/** One PDF of `pages`, each one page, in order, with `title`, and one copy
 *  of each stream that they share. */
async function joined(
  pages: readonly Uint8Array[],
  title: string,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  for (const bytes of pages) {
    const source = await PDFDocument.load(bytes);
    for (const copied of await pdf.copyPages(source, source.getPageIndices())) {
      pdf.addPage(copied);
    }
  }
  dedupeStreams(pdf);
  pdf.setTitle(title);
  return pdf.save();
}

/** What to make the handout of. */
export interface HandoutRequest {
  /** The talk's directory: the one with its slides.md and package.json. */
  readonly root: string;
  /** A part of the talk (from 1), or `null`: the whole talk. */
  readonly part: number | null;
  /** Whether to print it, or only to check it. */
  readonly print: boolean;
}

/** A handout that was found and checked. */
export interface Handout {
  readonly pages: number;
  /** The slides in the handout that have no handout text. */
  readonly withoutText: readonly { readonly no: number }[];
  /** The PDF, or `null` if it was only checked. */
  readonly pdf: Uint8Array | null;
}

/** Makes the handout that `request` asks for. Throws if a slide's handout
 *  has a problem, and if the deck has a page error or asks another host for
 *  something: the handout must show what a viewer without a network sees. */
export async function makeHandout({
  root,
  part,
  print,
}: HandoutRequest): Promise<Handout> {
  const built = await mkdtemp(join(tmpdir(), "handout-"));
  try {
    buildDeck(root, built);
    const head = deckHead(await readFile(join(built, "index.html"), "utf8"));
    return await withBrowser(root, async (browser) => {
      const { page, problems } = await openTab(browser, built, {
        viewport: FIRST_VIEWPORT,
        deviceScaleFactor: DEVICE_SCALE,
      });
      const { canvas, title, slides: inputs } = await deckFacts(page);
      const slides = handoutSlides(inputs, part);
      const [first] = slides;
      if (first === undefined) throw new Error("no slide is in the handout");
      const pages: HandoutPage[] = [];
      const wrong: string[] = [];
      for (const slide of slides) {
        const last = await lastClick(page, slide.no);
        pages.push(...pagesOfSlide(slide, last));
        for (const problem of slideProblems(slide, last)) {
          wrong.push(`slide ${String(slide.no)} (${slide.title}): ${problem}`);
        }
      }
      refuse([...wrong, ...problems]);
      const pdf = print
        ? await joined(
            await printAll(page, { head, canvas }, pages),
            // a part's title is its first slide's: its section's
            part === null ? title : `${title}: ${first.title}`,
          )
        : null;
      refuse(problems);
      return {
        pages: pages.length,
        withoutText: slides.filter(
          (slide) => slide.parts.length === 0 && slide.captions.length === 0,
        ),
        pdf,
      };
    });
  } finally {
    await rm(built, { recursive: true, force: true });
  }
}
