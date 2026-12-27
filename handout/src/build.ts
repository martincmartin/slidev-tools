// The build that the handout is made from, for the PDF tool (pdf.ts), and for
// a talk's own scripts that read the same deck.

import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { BUILD_VARIABLE } from "./deck.ts";

/** Builds the deck of the talk in `root` into `out`, for the handout, with
 *  the talk's own Slidev. Its output goes to stderr. */
export function buildDeck(root: string, out: string): void {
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
