// How the handout text is split: at its `[click]` markers, as Slidev splits
// the speaker notes, and into its text and its `> [!credit]` blocks. Its
// Markdown is here too. No Slidev, no DOM: the preparser, the page and the
// tests use it.

import MarkdownExit from "markdown-exit";

/** The handout text's Markdown, with the typographer: smart quotes, and `--`
 *  as an en dash, as Slidev shows a slide's own text. */
export const MARKDOWN = MarkdownExit({ html: true, typographer: true });

const CLICK = /\[click(?::(\d+))?\]/gi;
const CREDIT = /^>\s*\[!credit\]\s*$/i;

/** A piece of a comment that is said from one click on. */
export interface ClickPart {
  /** The click from which the piece is said. */
  readonly clicks: number;
  readonly text: string;
}

/** `text` split at its `[click]` and `[click:N]` markers: each piece, empty
 *  ones too, in order. */
export function clickParts(text: string): ClickPart[] {
  const parts: ClickPart[] = [];
  let clicks = 0;
  let start = 0;
  for (const match of text.matchAll(CLICK)) {
    parts.push({ clicks, text: text.slice(start, match.index) });
    clicks += Number(match[1] ?? 1);
    start = match.index + match[0].length;
  }
  parts.push({ clicks, text: text.slice(start) });
  return parts;
}

/** The lines of the quote block whose first line is `lines[index]`, after
 *  that line, without their `>`. */
function quoteBody(lines: readonly string[], index: number): string[] {
  const body: string[] = [];
  for (const line of lines.slice(index + 1)) {
    if (!/^\s*>/.test(line)) break;
    body.push(line.replace(/^\s*>\s?/, ""));
  }
  return body;
}

/** `text` without its `> [!credit]` blocks, and the Markdown of each, in
 *  order. */
export function splitCredits(text: string): {
  readonly text: string;
  readonly credits: readonly string[];
} {
  const lines = text.split("\n");
  const rest: string[] = [];
  const credits: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? "";
    if (!CREDIT.test(line.trim())) {
      rest.push(line);
      continue;
    }
    const body = quoteBody(lines, index);
    index += body.length;
    credits.push(body.join("\n").trim());
  }
  return { text: rest.join("\n"), credits };
}
