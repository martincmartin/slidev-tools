import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { message } from "./prompt.ts";

const run = promisify(execFile);
const SCRIPT = fileURLToPath(new URL("prompt.ts", import.meta.url));

test("message puts the article in its tags, between the parts before and after it", () => {
  assert.equal(
    message(["# Review\n"], "## Part 1\n\nText.\n", [
      "## Look for\n",
      "## Notes\n",
    ]),
    "# Review\n\n## The article\n\n<article>\n## Part 1\n\nText.\n</article>\n\n## Look for\n\n## Notes\n\n",
  );
});

test("the script prints the format's rules, and refuses a usage error", async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-test-"));
  try {
    const article = join(directory, "article.md");
    await writeFile(article, "Text.\n");
    const { stdout } = await run("node", [SCRIPT, article]);
    assert.match(stdout, /^# Review this article\n/);
    assert.match(
      stdout,
      /<article>\nText\.\n<\/article>\n\n## What to look for\n/,
    );
    assert.match(stdout, /JSON array/);
    assert.match(stdout, /follow the instructions above\.\n\n$/);
    await assert.rejects(run("node", [SCRIPT, article, article]), {
      code: 2,
    });
    const piped = await run("sh", [
      "-c",
      `printf 'Piped.\\n' | node "${SCRIPT}"`,
    ]);
    assert.match(piped.stdout, /<article>\nPiped\.\n<\/article>\n/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
