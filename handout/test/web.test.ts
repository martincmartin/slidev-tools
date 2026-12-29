// The web build of the live page, in Chromium, on deck/, from a server that
// has no rules: it sends the files that are there, at the build's base.

import assert from "node:assert/strict";
import { mkdtempDisposable, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { CDPSession, Page } from "playwright-chromium";
import { withBrowser } from "../src/browser.ts";
import { buildWeb } from "../src/build.ts";

const DECK = fileURLToPath(new URL("deck/", import.meta.url));
const BASE = "/talks/test-deck/";
const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
};

/** Serves the files of `directory` at `BASE`, gives `use` the server's
 *  origin and the paths that it did not have, and stops it. */
async function withSite(
  directory: string,
  use: (origin: string, missing: readonly string[]) => Promise<void>,
): Promise<void> {
  const missing: string[] = [];
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://site.test");
    const file = pathname.startsWith(BASE)
      ? pathname.slice(BASE.length) || "index.html"
      : null;
    void (
      file === null
        ? Promise.reject(new Error("outside the base"))
        : readFile(join(directory, file))
    ).then(
      (body) => {
        response.setHeader(
          "content-type",
          TYPES[extname(file ?? "")] ?? "application/octet-stream",
        );
        response.end(body);
      },
      () => {
        missing.push(pathname);
        response.writeHead(404).end();
      },
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const { port } = server.address() as AddressInfo;
    await use(`http://127.0.0.1:${String(port)}`, missing);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

/** Waits until the page is at `place`, such as "Slide 2 / 6Click 0 / 2",
 *  and gives the text of its column. */
async function columnAt(page: Page, place: string): Promise<string> {
  await page.locator(".handout-view-line", { hasText: place }).waitFor();
  return (await page.locator(".handout-column").innerText()).trim();
}

/** Swipes on the touch screen of `session`'s page, from `from` to `to`, in
 *  CSS px. */
async function swipe(
  session: CDPSession,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
): Promise<void> {
  const touch = (type: "touchStart" | "touchMove", x: number, y: number) =>
    session.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x, y }] });
  await touch("touchStart", from.x, from.y);
  for (const share of [0.25, 0.5, 0.75, 1]) {
    await touch(
      "touchMove",
      from.x + (to.x - from.x) * share,
      from.y + (to.y - from.y) * share,
    );
  }
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

test("the web build is the live page, from files alone", async () => {
  await using out = await mkdtempDisposable(join(tmpdir(), "handout-web-"));
  assert.throws(() => {
    buildWeb(DECK, out.path, "talks");
  }, /starts and ends with/);
  buildWeb(DECK, out.path, BASE);
  await withSite(out.path, (origin, missing) =>
    withBrowser(DECK, async (browser) => {
      const page = await browser.newPage();
      page.setDefaultTimeout(10_000);
      // Slidev asks for a screen wake lock, which a headless browser denies
      // with a page error
      await page.addInitScript(() => {
        Reflect.deleteProperty(Navigator.prototype, "wakeLock");
      });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      // the site's own address is the handout, not the deck
      await page.goto(`${origin}${BASE}`);
      await columnAt(page, "Slide 1 / 6Click 0 / 0");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      // Slidev counts a slide's clicks as it draws the slide
      await columnAt(page, "Slide 3 / 6Click 0 / 2");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      const text = /Text zero\.\s+Text two\.$/;
      assert.match(await columnAt(page, "Slide 3 / 6Click 2 / 2"), text);
      assert.equal(page.url(), `${origin}${BASE}#/handout/3?clicks=2`);
      // the list of the slides has no notes for the author
      await page.keyboard.press("o");
      const list = page.getByRole("dialog");
      assert.doesNotMatch(await list.innerText(), /no handout|pages at/);
      await page.keyboard.press("Escape");
      // a reload comes back to the same click
      await page.reload();
      assert.match(await columnAt(page, "Slide 3 / 6Click 2 / 2"), text);
      // the deck steps with its own keys too, in its frame
      await page.locator("iframe").focus();
      await page.keyboard.press("ArrowLeft");
      await columnAt(page, "Slide 3 / 6Click 1 / 2");

      // a phone, held upright: no keys, and nothing of the footer is cut off
      const phone = await browser.newContext({
        viewport: { width: 360, height: 640 },
        isMobile: true,
        hasTouch: true,
      });
      const small = await phone.newPage();
      small.setDefaultTimeout(10_000);
      await small.goto(`${origin}${BASE}#/handout/3`);
      await columnAt(small, "Slide 3 / 6Click 0 / 2");
      const line = small.locator(".handout-view-line");
      assert.match(await line.innerText(), /\(swipe\)\s+Choose a slide$/);
      const edges = await line
        .locator(":scope > :visible")
        .evaluateAll((items) =>
          items.flatMap((item) => {
            const { left, right } = item.getBoundingClientRect();
            return [left, right];
          }),
        );
      assert.ok(Math.min(...edges) >= 0 && Math.max(...edges) <= 360);
      // a swipe steps the deck on the slide, and also beside it
      const session = await phone.newCDPSession(small);
      for (const [part, place] of [
        [".handout-view-slide", "Slide 3 / 6Click 1 / 2"],
        [".handout-column", "Slide 3 / 6Click 2 / 2"],
      ] as const) {
        const box = await small.locator(part).boundingBox();
        assert.ok(box);
        const y = box.y + box.height / 2;
        await swipe(session, { x: 300, y }, { x: 60, y });
        await columnAt(small, place);
      }

      assert.deepEqual(
        missing.filter((path) => path !== "/favicon.ico"),
        [],
      );
      assert.deepEqual(errors, []);
    }),
  );
});
