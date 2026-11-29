// `node src/prompt.ts [--writing-skill FILE] [ARTICLE.md]`: a web-chat prompt,
// on standard output: the frame of the review, the article (from the file or
// from standard input), what to look for, the format of the reply, and the
// lead-in to the author's notes, which the author types after it (README.md,
// "Review an article"; docs/review.md, "The prompt"). Exit status 2 after a
// usage error or if a file cannot be read.

import { text } from "node:stream/consumers";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { readText, runTool } from "./files.ts";

const PROMPTS = new URL("../prompts/", import.meta.url);
const WRITING_SKILL = join(
  homedir(),
  ".agents",
  "skills",
  "public-writing",
  "SKILL.md",
);

/** The prompt files before the article, and after it, in order. */
const BEFORE = ["intro.md"];
const AFTER = ["format.md", "notes.md"];

/** The message: the parts before the article, the article in its tags,
 *  and the parts after it. It ends with a blank line, so that the author's
 *  notes, typed after a paste, start a paragraph of their own. */
export function message(
  before: readonly string[],
  article: string,
  after: readonly string[],
): string {
  const parts = [
    ...before,
    `## The article\n\n<article>\n${article.trim()}\n</article>`,
    ...after,
  ];
  return `${parts.map((part) => part.trim()).join("\n\n")}\n\n`;
}

const USAGE = "usage: node src/prompt.ts [--writing-skill FILE] [ARTICLE.md]";

if (import.meta.main) {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { "writing-skill": { type: "string" } },
  });
  const [articlePath] = positionals;
  if (positionals.length > 1) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    await runTool("prompt", async () => {
      const read = (names: readonly string[]) =>
        Promise.all(names.map((name) => readText(new URL(name, PROMPTS))));
      const [before, article, skill, after] = await Promise.all([
        read(BEFORE),
        articlePath === undefined ? text(process.stdin) : readText(articlePath),
        readText(values["writing-skill"] ?? WRITING_SKILL),
        read(AFTER),
      ]);
      // Include the skill's body, without the harness's YAML metadata.
      const guidance = skill.replace(
        /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u,
        "",
      );
      process.stdout.write(message(before, article, [guidance, ...after]));
    });
  }
}
