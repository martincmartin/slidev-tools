// Refuses a Markdown file with a fence (``` or ~~~) that is indented too far
// to be one: by four spaces or more from the text of the block that holds it.
// Markdown then reads the fence as text, with no error. After a blank line, the
// code and the text after it are one block of indented code, and a reader sees
// the backticks. With no blank line, they are part of the paragraph, and
// Prettier joins the fences to the code.
//
// The usual case is a list item with a checkbox. Prettier aligns the lines of
// its first paragraph with the text after `- [ ] `, by 6 spaces. But for
// Markdown the text of the item starts after `- `, so a block in the item is
// indented by 2 spaces.
//
// A deck is not checked: its author sees each slide, and a component's markup
// can be indented by four spaces.
import type { Parser } from "prettier";
import type { MarkdownNode } from "./markdown.ts";

/** A fence that Markdown reads as text, and its line (from 1). */
export interface DeepFence {
  readonly line: number;
  readonly fence: string;
}

/** A line that is a fence, if its indent is right. A line that starts with
 *  inline code has a second run of backticks, so it is not one. */
const FENCE_LINE = /^[ \t>]*(`{3,}[^`\n]*|~{3,}[^\n]*)$/m;
/** The start of indented code, as Prettier's own printer tells it from fenced
 *  code: the block can start at the end of the line before it. */
const INDENTED_CODE = /^\n?(?: {4}|\t)/;

/** The first such fence of each block in `node`, a node of the tree of
 *  `text`. */
export function deepFences(node: MarkdownNode, text: string): DeepFence[] {
  const start = node.position?.start.offset ?? 0;
  const source = text.slice(start, node.position?.end.offset);
  const isText =
    node.type === "paragraph" ||
    (node.type === "code" && INDENTED_CODE.test(source));
  if (!isText) {
    return (node.children ?? []).flatMap((child) => deepFences(child, text));
  }
  const match = FENCE_LINE.exec(source);
  if (match === null) return [];
  return [
    {
      line: text.slice(0, start + match.index).split("\n").length,
      fence: match[1] ?? "",
    },
  ];
}

/** The parser, but it refuses a text with a fence that is indented too
 *  far. */
export function refusingDeepFences(parser: Parser<unknown>): Parser<unknown> {
  return {
    ...parser,
    async parse(text, options) {
      const tree: unknown = await parser.parse(text, options);
      // Prettier's Markdown parser gives this tree
      const fences = deepFences(tree as MarkdownNode, text);
      if (fences.length > 0) {
        const where = fences
          .map(({ line, fence }) => `  line ${String(line)}: ${fence}`)
          .join("\n");
        throw new Error(
          `a fence that is indented too far: Markdown reads it as text, so a reader sees its backticks, and the text after it can show as code. In a list item, indent a block 2 spaces more than the \`-\`, also in \`- [ ] \`, or 3 more than the \`1.\`. To show a fence as text, put a longer fence around it.\n${where}`,
        );
      }
      return tree;
    },
  };
}
