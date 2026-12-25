import assert from "node:assert/strict";
import { test } from "node:test";
import { format } from "prettier";
import { starsInMath } from "./math.ts";
import * as plugin from "./plugin.ts";

test("starsInMath finds `*` in inline and display math, with the line", () => {
  const text =
    "Intro.\n\nThe difference in $a^*$ and\n$b^*$.\n\n$$\n\\Delta L^*\n$$\n";
  assert.deepEqual(
    starsInMath(text).map((star) => star.line),
    [3, 4, 6],
  );
});

test("starsInMath ignores `*` outside math, in code, and dollar amounts", () => {
  const text = [
    "L* and *emphasis*, and $a^\\ast$ and $b^\\ast$.",
    "From $5 to $10*, not math.",
    "`$a^*$` in a code span.",
    "```ts",
    "const area = $width * $height",
    "```",
    "",
  ].join("\n");
  assert.deepEqual(starsInMath(text), []);
});

test("the plugin stops Prettier before it changes a file, and passes a file with no `*` in math", async () => {
  const options = { parser: "markdown", plugins: [plugin] };
  await assert.rejects(
    format("In $a^*$ and $b^*$.\n", options),
    /Write \\ast instead/,
  );
  assert.equal(
    await format("In $a^\\ast$ and $b^\\ast$.\n", options),
    "In $a^\\ast$ and $b^\\ast$.\n",
  );
});
