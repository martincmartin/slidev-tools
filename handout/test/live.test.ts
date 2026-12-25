// The live page on the dev server, in Chromium, on deck/.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import type { Page } from "playwright-chromium";
import { withBrowser } from "../src/browser.ts";

const DECK = fileURLToPath(new URL("deck/", import.meta.url));
/** ms: the longest wait for the dev server. */
const START_MS = 30_000;

/** A TCP port that is free now. */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Runs the deck's dev server, gives `use` its address and what it has
 *  printed so far, and stops it. */
async function withDevServer(
  use: (address: string, printed: () => string) => Promise<void>,
): Promise<void> {
  const { resolve } = createRequire(import.meta.url);
  const cli = dirname(resolve("@slidev/cli/package.json"));
  const port = String(await freePort());
  const server = spawn(
    process.execPath,
    [join(cli, "bin", "slidev.mjs"), "--port", port],
    // Slidev reads its keys from stdin, and stops when it closes
    { cwd: DECK, stdio: ["pipe", "pipe", "inherit"] },
  );
  let output = "";
  server.stdout.setEncoding("utf8").on("data", (text: string) => {
    output += text;
  });
  try {
    const address = `http://localhost:${port}`;
    const end = Date.now() + START_MS;
    while (!(await fetch(address).then(Boolean, () => false))) {
      if (Date.now() > end) throw new Error("the dev server did not start");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    await use(address, () => stripVTControlCharacters(output));
  } finally {
    server.kill();
  }
}

/** Waits until the page is at `place`, such as "Slide 2 / 6 Click 0 / 2",
 *  and gives the text of its column. */
async function columnAt(page: Page, place: string): Promise<string> {
  await page
    .locator(".handout-view-line", {
      hasText: place.replace(" Click", "Click"),
    })
    .waitFor();
  return (await page.locator(".handout-column").innerText()).trim();
}

test("the live page shows the deck and its text, and steps with the deck's keys", async () => {
  await withDevServer((address, printed) =>
    withBrowser(DECK, async (browser) => {
      const page = await browser.newPage();
      // the address that `pnpm dev` prints goes to the first slide
      const url = /^ {2}handout +> (\S+)$/m.exec(printed())?.[1];
      assert.equal(url, `${address}/handout`);
      await page.goto(url);
      assert.equal(await columnAt(page, "Slide 1 / 6 Click 0 / 0"), "");
      // its style has an id that no other copy of VueUse gives
      assert.equal(await page.locator("style#handout-page-style").count(), 1);
      // the box is there with no text in it, 60% as tall as the slide
      const box = await page.locator(".handout-column").boundingBox();
      const slide = await page.locator("iframe").boundingBox();
      assert.ok(box && slide);
      assert.ok(Math.abs(box.height / slide.height - 0.6) < 0.01);
      await page.goto(`${address}/handout/3`);
      assert.match(
        await columnAt(page, "Slide 3 / 6 Click 0 / 2"),
        /^A caption\.\s+Text zero\.$/,
      );
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      assert.match(
        await columnAt(page, "Slide 3 / 6 Click 2 / 2"),
        /Text zero\.\s+Text two\.$/,
      );
      assert.equal(new URL(page.url()).pathname, "/handout/3");
      assert.equal(new URL(page.url()).search, "?clicks=2");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      assert.equal(await columnAt(page, "Slide 5 / 6 Click 0 / 0"), "");
      // the chooser goes to a slide by the words of its title
      await page.keyboard.press("o");
      await page.keyboard.type("three clicks");
      await page.keyboard.press("Enter");
      assert.equal(
        await columnAt(page, "Slide 2 / 6 Click 0 / 2"),
        "Before the clicks.",
      );
    }),
  );
});
