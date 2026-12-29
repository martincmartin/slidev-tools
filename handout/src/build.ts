// The builds of a talk for its handout: the one that the PDF tool reads
// (pdf.ts), and the live page as static files. For a talk's own scripts too.

import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { BUILD_VARIABLE } from "./deck.ts";
import type { HandoutBuild } from "./deck.ts";

/** Builds the deck of the talk in `root` as `build`, with the talk's own
 *  Slidev and its `options`. Its output goes to stderr. */
function slidevBuild(
  root: string,
  build: HandoutBuild,
  options: readonly string[],
): void {
  const require = createRequire(join(root, "package.json"));
  const slidev = join(
    dirname(require.resolve("@slidev/cli/package.json")),
    "bin",
    "slidev.mjs",
  );
  execFileSync(process.execPath, [slidev, "build", ...options], {
    cwd: root,
    env: { ...process.env, [BUILD_VARIABLE]: build },
    stdio: ["ignore", 2, 2],
  });
}

/** Builds the deck of the talk in `root` into `out`, for the PDF tool, which
 *  opens a slide at /N, from the root of a site. */
export function buildDeck(root: string, out: string): void {
  slidevBuild(root, "1", [`--out=${out}`, "--base=/", "--router-mode=history"]);
}

/** Builds the live page of the talk in `root` into `out`, as static files for
 *  a web server to serve at `base`, a path such as `/talks/watches/`. `base`
 *  opens the first slide's page. The slide and the click are in the address's
 *  hash, so the server needs no rule for them: it sends index.html only for
 *  `base` itself. */
export function buildWeb(root: string, out: string, base: string): void {
  if (!/^\/(.*\/)?$/.test(base)) {
    throw new Error(`${base}: not a path that starts and ends with "/"`);
  }
  slidevBuild(root, "web", [
    `--out=${resolve(out)}`,
    `--base=${base}`,
    "--router-mode=hash",
  ]);
}
