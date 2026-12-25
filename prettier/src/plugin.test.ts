// The plugin as a talk has it: loaded from index.js, with one line of
// `plugins`, and an override that names the decks (../README.md).

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { format, getFileInfo } from "prettier";

const PLUGINS = [fileURLToPath(new URL("../index.js", import.meta.url))];
const LONG =
  "This sentence is long enough that a wrap at eighty columns must break it, and then once more.";
const DECK = `---
title: Example
---

# A slide

<Callout :left="680" :top="136"><span class="word">${LONG}</span></Callout>

<!-- handout
${LONG}
-->

<!--
${LONG}
-->

---
top: 6
nested:
  key: 1
---

# Another slide
`;

test("the plugin claims no file: a doc keeps Prettier's own parser", async () => {
  const info = await getFileInfo("docs/example.md", { plugins: PLUGINS });
  assert.equal(info.inferredParser, "markdown");
});

test("a deck keeps its frontmatter and its slides' lines, and its comments are wrapped", async () => {
  const out = await format(DECK, {
    parser: "slidev",
    plugins: PLUGINS,
    filepath: fileURLToPath(new URL("slides.md", import.meta.url)),
  });
  assert.ok(out.includes("\n---\ntop: 6\nnested:\n  key: 1\n---\n"), out);
  assert.ok(out.includes(`<span class="word">${LONG}</span>`), out);
  assert.match(out, /<!-- handout\n\nThis sentence .*\nthen once more\./);
  assert.match(out, /<!--\nThis sentence .*\nthen once more\.\n-->/);
});

test("`*` in math is refused in a doc and in a deck", async () => {
  const math = "In $a^*$ and $b^*$.\n";
  const filepath = fileURLToPath(new URL("slides.md", import.meta.url));
  for (const parser of ["markdown", "slidev"]) {
    await assert.rejects(
      format(math, { parser, plugins: PLUGINS, filepath }),
      /Write \\ast instead/,
    );
  }
});
