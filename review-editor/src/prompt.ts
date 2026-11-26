// `node src/prompt.ts [ARTICLE.md]`: the message for an LLM in a web chat,
// on standard output: the frame of the review, the article (from the file or
// from standard input), what to look for, the format of the reply, and the
// lead-in to the author's notes, which the author types after it (README.md,
// "Review an article"; docs/review.md, "The prompt"). Exit status 2 after a
// usage error or if a file cannot be read.

import { text } from "node:stream/consumers";
import { parseArgs } from "node:util";
import { readText, runTool } from "./files.ts";

const PROMPTS = new URL("../prompts/", import.meta.url);

/** The prompt files before the article, and after it, in order. */
const BEFORE = ["intro.md"];
const AFTER = ["criteria.md", "format.md", "notes.md"];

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

const USAGE = "usage: node src/prompt.ts [ARTICLE.md]";

if (import.meta.main) {
  const { positionals } = parseArgs({ allowPositionals: true });
  const [articlePath] = positionals;
  if (positionals.length > 1) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    await runTool("prompt", async () => {
      const read = (names: readonly string[]) =>
        Promise.all(names.map((name) => readText(new URL(name, PROMPTS))));
      const [before, article, after] = await Promise.all([
        read(BEFORE),
        articlePath === undefined ? text(process.stdin) : readText(articlePath),
        read(AFTER),
      ]);
      process.stdout.write(message(before, article, after));
    });
  }
}
