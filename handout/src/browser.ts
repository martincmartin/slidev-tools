// The browser that prints the handout: Chromium, from the talk's own
// Playwright, with the built deck's files as its only source. No server and
// no port, and no request to any other host.

import { stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve, sep } from "node:path";
import type {
  Browser,
  BrowserContextOptions,
  Frame,
  Page,
} from "playwright-chromium";

/** Chromium's arguments on macOS: WebGL on the GPU, as Chrome draws a talk. */
const MAC_ARGUMENTS = [
  "--use-angle=metal",
  "--enable-gpu",
  "--ignore-gpu-blocklist",
];
/** ms: the longest wait for a page. */
const TIMEOUT_MS = 60_000;
/** The host that a served page answers for. No real host ends in `.test`. */
const HOST = "files.test";
/** Where to load a served page from: https, a secure context, as a published
 *  deck is. */
export const ORIGIN = `https://${HOST}`;

/** The Playwright of the talk in `root`: `slidev export` needs it too, and
 *  its browser is installed. Not this package's own import: while the talk
 *  links to a working copy of this package, that is another version, whose
 *  browser may not be there. */
function talkPlaywright(root: string): typeof import("playwright-chromium") {
  const require = createRequire(join(root, "package.json"));
  try {
    return require("playwright-chromium") as typeof import("playwright-chromium");
  } catch (error) {
    throw new Error(
      "the talk has no playwright-chromium: run `pnpm add -D playwright-chromium`",
      { cause: error },
    );
  }
}

/** Start the talk's Chromium, give `use` the browser, and close it after. */
export async function withBrowser<T>(
  root: string,
  use: (browser: Browser) => Promise<T>,
): Promise<T> {
  const browser = await talkPlaywright(root).chromium.launch({
    args: process.platform === "darwin" ? MAC_ARGUMENTS : [],
  });
  try {
    return await use(browser);
  } finally {
    await browser.close();
  }
}

/** The file of `directory` that answers `pathname`: the file at that path, or
 *  else the deck's index.html, as Slidev's routes need. */
async function servedFile(
  directory: string,
  pathname: string,
): Promise<string> {
  const root = resolve(directory);
  const path = resolve(root, `.${decodeURIComponent(pathname)}`);
  const inside = path.startsWith(root + sep);
  const found = inside ? await stat(path).catch(() => undefined) : undefined;
  return found?.isFile() === true ? path : join(root, "index.html");
}

/** A tab in a context of its own, served from a directory. */
export interface ServedTab {
  readonly page: Page;
  /** The errors of the context's pages, and their requests to other hosts,
   *  so far. */
  readonly problems: readonly string[];
}

/** Open a tab in `browser`, in a new context with `options`, served from
 *  `directory`. */
export async function openTab(
  browser: Browser,
  directory: string,
  options: BrowserContextOptions,
): Promise<ServedTab> {
  const context = await browser.newContext(options);
  context.setDefaultTimeout(TIMEOUT_MS);
  const problems: string[] = [];
  context.on("weberror", (error) => {
    problems.push(`page error: ${error.error().message}`);
  });
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === "blob:" || url.protocol === "data:") {
      await route.continue();
    } else if (url.host === HOST) {
      // Playwright gives the content type from the file's extension
      await route.fulfill({ path: await servedFile(directory, url.pathname) });
    } else {
      problems.push(`outside request: ${url.href}`);
      await route.abort();
    }
  });
  // Slidev asks for a screen wake lock, which a headless browser denies with
  // a page error
  await context.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, "wakeLock");
  });
  return { page: await context.newPage(), problems };
}

/** Let Vue apply its changes and the browser paint them, in `target`. */
export async function paint(target: Page | Frame): Promise<void> {
  await target.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(resolve);
        });
      }),
  );
}

/** The selector of slide `slide`'s page. */
export function slideSelector(slide: number): string {
  return `[data-slidev-no="${String(slide)}"]`;
}

/** Wait until `slide` is on the screen in `frame` and settled: each
 *  `data-waitfor` of the slide has its target, and an image target has
 *  loaded, as `slidev export` waits for them. */
export async function slideSettled(frame: Frame, slide: number): Promise<void> {
  const selector = slideSelector(slide);
  await frame.waitForSelector(selector, { state: "visible" });
  await frame.waitForFunction((selector) => {
    const slide = document.querySelector(selector);
    if (slide === null) return false;
    const hosts = [...slide.querySelectorAll<HTMLElement>("[data-waitfor]")];
    return hosts.every((host) => {
      const target = host.querySelector(host.dataset["waitfor"] ?? "");
      if (target === null) return false;
      return (
        !(target instanceof HTMLImageElement) ||
        (target.complete && target.naturalWidth > 0)
      );
    });
  }, selector);
  await paint(frame);
}
