// The Prettier plugin of a Slidev talk (../docs/format.md): Prettier's
// Markdown parser, which first refuses `*` in math, and the parser and the
// printer of a deck. It names no language: with one, as in
// prettier-plugin-slidev, it would claim every .md file, and Prettier would
// not format the docs. So a talk's config says which files are decks.
import type { Parser, Printer } from "prettier";
import { parsers as markdownParsers } from "prettier/plugins/markdown";
import slidevPlugin from "prettier-plugin-slidev";
import { deckParser } from "./deck.ts";
import { refusingStarsInMath } from "./math.ts";

export { options } from "./deck.ts";

export const parsers: Record<string, Parser<unknown>> = {
  markdown: refusingStarsInMath(markdownParsers.markdown),
  slidev: deckParser,
};

export const printers: Record<string, Printer> = slidevPlugin.printers ?? {};
