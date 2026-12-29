// A Markdown text as Prettier's Markdown parser reads it: the part of its tree
// (mdast) that this plugin uses.
import type { ParserOptions } from "prettier";
import { parsers as markdownParsers } from "prettier/plugins/markdown";

/** A node of Prettier's Markdown tree. */
export interface MarkdownNode {
  readonly type?: string;
  readonly value?: unknown;
  readonly children?: readonly MarkdownNode[];
  readonly position?: {
    readonly start: { readonly line: number; readonly offset: number };
    readonly end: { readonly offset: number };
  };
}

/** The tree of `markdown`, as Prettier's Markdown parser reads it. */
export async function markdownTree(markdown: string): Promise<MarkdownNode> {
  // the Markdown parser reads no option
  return (await markdownParsers.markdown.parse(
    markdown,
    {} as ParserOptions<unknown>,
  )) as MarkdownNode;
}
