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

test("the script includes the writing skill before the format, without its metadata", async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-test-"));
  try {
    const article = join(directory, "article.md");
    const skill = join(directory, "writing.md");
    const guidance =
      "# Public writing\n\nKeep the reasoning.\n\n---\n\nKeep the voice.";
    await writeFile(article, "Text.\n");
    await writeFile(
      skill,
      `---\r\nname: public-writing\r\ndescription: Skill metadata.\r\n---\r\n${guidance}\n`,
    );
    const args = [SCRIPT, "--writing-skill", skill, article];
    const { stdout } = await run("node", args, { cwd: directory });
    assert.match(stdout, /^# Review this article\n/);
    assert.match(
      stdout,
      /<article>\nText\.\n<\/article>\n\n# Public writing\n/,
    );
    assert.ok(
      stdout.includes(`${guidance}\n\n## How to give your suggestions`),
    );
    assert.doesNotMatch(stdout, /Skill metadata|name: public-writing/);
    assert.match(stdout, /JSON array/);
    assert.match(stdout, /follow the instructions above\.\n\n$/);
    await assert.rejects(run("node", [...args, article]), {
      code: 2,
    });
    await writeFile(skill, `${guidance}\n`);
    const piped = await run("sh", [
      "-c",
      'printf \'Piped.\\n\' | node "$1" --writing-skill "$2"',
      "prompt-test",
      SCRIPT,
      skill,
    ]);
    assert.match(piped.stdout, /<article>\nPiped\.\n<\/article>\n/);
    assert.ok(piped.stdout.includes(guidance));
    const missing = join(directory, "missing.md");
    await assert.rejects(
      run("node", [SCRIPT, "--writing-skill", missing, article]),
      {
        code: 2,
        stdout: "",
        stderr: `prompt: cannot read ${missing}: no such file\n`,
      },
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
