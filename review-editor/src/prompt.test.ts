import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { message } from "./prompt.ts";

const run = promisify(execFile);
const SCRIPT = fileURLToPath(new URL("prompt.ts", import.meta.url));

/** A talk's export: it prints its arguments, and fails for part 9. */
const EXPORT = `
const args = process.argv.slice(2);
console.error("a build's progress");
if (args.includes("--part=9")) {
  console.error("no part 9");
  process.exit(1);
}
console.log("Exported: " + JSON.stringify(args));
`;

const GUIDANCE =
  "# Public writing\n\nKeep the reasoning.\n\n---\n\nKeep the voice.";

/** Runs `use` in a talk's directory, with a writing skill in `skill.md`. */
async function inTalk(
  use: (
    prompt: (
      ...args: readonly string[]
    ) => Promise<{ stdout: string; stderr: string }>,
  ) => Promise<void>,
): Promise<void> {
  const directory = await mkdtemp(join(tmpdir(), "prompt-test-"));
  try {
    await writeFile(join(directory, "export.js"), EXPORT);
    await writeFile(
      join(directory, "package.json"),
      JSON.stringify({
        scripts: {
          "article:text": "node export.js article",
          "handout:text": "node export.js handout",
        },
      }),
    );
    await writeFile(
      join(directory, "skill.md"),
      `---\r\nname: public-writing\r\ndescription: Skill metadata.\r\n---\r\n${GUIDANCE}\n`,
    );
    await use((...args) =>
      // not the clipboard: it is the user's
      run(
        "node",
        [SCRIPT, "--stdout", "--writing-skill", "skill.md", ...args],
        {
          cwd: directory,
        },
      ),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/** Fails unless each text is in `whole` once, after the one before it. */
function assertInOrder(whole: string, texts: readonly string[]): void {
  let from = 0;
  for (const text of texts) {
    assert.equal(whole.split(text).length, 2, `"${text}" is there once`);
    const place = whole.indexOf(text);
    assert.ok(place >= from, `"${text}" is in its place`);
    from = place + text.length;
  }
}

test("message puts the text in its tags, between the parts before and after it", () => {
  assert.equal(
    message("handout", ["# Review\n"], "## Part 1\n\nText.\n", [
      "## Look for\n",
      "## Notes\n",
    ]),
    "# Review\n\n## The handout\n\n<handout>\n## Part 1\n\nText.\n</handout>\n\n## Look for\n\n## Notes\n\n",
  );
});

test("each text has its own prompt and its own export", async () => {
  await inTalk(async (prompt) => {
    const article = await prompt("article", "--part", "2");
    assertInOrder(article.stdout, [
      "# Review this article\n",
      '<article>\nExported: ["article","--part=2"]\n</article>',
      GUIDANCE,
      "\n## How to give your suggestions\n",
      "\n## The author's notes for this review\n",
    ]);
    assert.match(article.stdout, /follow the instructions above\.\n\n$/);
    assert.doesNotMatch(article.stdout, /handout/i);
    assert.doesNotMatch(article.stdout, /Skill metadata|name: public-writing/);
    assert.equal(article.stderr, "", "a build's progress does not show");

    const handout = await prompt("handout", "--section", "the clock");
    assertInOrder(handout.stdout, [
      "# Review this handout\n",
      '<handout>\nExported: ["handout","--live","--section=the clock"]\n</handout>',
      GUIDANCE,
      "\n## What a handout's text must do\n",
      "\n## How to give your suggestions\n",
      "\n## The author's notes for this review\n",
    ]);
  });
});

test("wrong arguments, a failed export and a missing skill give no message", async () => {
  await inTalk(async (prompt) => {
    for (const args of [[], ["slides"], ["article", "extra"], ["--part"]]) {
      await assert.rejects(prompt(...args), { code: 2, stdout: "" });
    }
    await assert.rejects(prompt("handout", "--part", "9"), {
      code: 2,
      stdout: "",
      stderr: "prompt: handout:text: a build's progress\nno part 9\n",
    });
    await assert.rejects(prompt("article", "--writing-skill", "missing.md"), {
      code: 2,
      stdout: "",
      stderr: "prompt: cannot read missing.md: no such file\n",
    });
  });
});
