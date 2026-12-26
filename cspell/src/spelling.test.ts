// The shared rules, ../cspell.json: which text of a deck file does each pattern
// leave out, and which British spellings and typos does cspell report?

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/** A path from this directory. */
function path(file: string): string {
  return fileURLToPath(new URL(file, import.meta.url));
}
const CSPELL = path("../node_modules/.bin/cspell");
/** The rules alone, and a talk that uses every pattern. */
const RULES = path("../cspell.json");
const TALK = path("../test/cspell.json");

/** The words that cspell reports in `source`, a deck file, in order. */
function reported(source: string, config: string): string[] {
  const result = spawnSync(
    CSPELL,
    [
      ...["--config", config, "--words-only"],
      ...["--no-progress", "--no-summary", "stdin://slides.md"],
    ],
    { input: source, encoding: "utf8" },
  );
  if (result.error) throw result.error;
  // 1: it reports a word. Another status, or no word with it, is an error.
  const words = result.stdout.split("\n").filter(Boolean);
  assert.equal(result.status, words.length > 0 ? 1 : 0, result.stderr);
  return words;
}

// In these decks, a word that starts with "qq" shows, and a word that starts
// with "zz" does not.

test("the handout text, the article text and the speaker note are checked, and no other comment", () => {
  const deck = `---
title: Gears
---

<!-- zzcomment -->

qqbody

<!-- Article

qqarticle
-->

<!-- handout

- qqhandout
-->

<!-- qqnote -->

---

<!-- zzsecond -->

qqlast

<!--
qqending
-->
`;
  assert.deepEqual(reported(deck, TALK), [
    "qqbody",
    "qqarticle",
    "qqhandout",
    "qqnote",
    "qqlast",
    "qqending",
  ]);
});

const MARKUP = `# qqheading

<script setup>
const zzscript = 1;
</script>

<div v-click :class="{ zzname: $clicks >= 4 }">qqshown</div>

\`zzcode\` and {{ zzexpression }}

\`\`\`ts
const zzblock = 1;
\`\`\`

qqafter

<style>
.zzstyle {
}
</style>
`;

test("styles, scripts, code, tags and expressions are not checked", () => {
  assert.deepEqual(reported(MARKUP, TALK), ["qqheading", "qqshown", "qqafter"]);
});

test("a talk that chooses no pattern has all of its deck checked", () => {
  assert.deepEqual(reported(MARKUP, RULES), [
    "qqheading",
    "zzscript",
    "zzname",
    "qqshown",
    "zzcode",
    "zzexpression",
    "zzblock",
    "qqafter",
    "zzstyle",
  ]);
});

test("British spellings and typos are reported, in any case and in a compound", () => {
  assert.deepEqual(
    reported(
      "Centre, grey-green, JEWELLED, colour. Thats it: we cant.\n",
      RULES,
    ),
    ["Centre", "grey", "JEWELLED", "colour", "Thats", "cant"],
  );
  assert.deepEqual(
    reported("The center, gray-green, jeweled. That's it: we can’t.\n", RULES),
    [],
  );
});
