// The words that an edit changes: a word diff of the source text and an
// alternative, so that an editor can show only the changed words
// (docs/extension.md, "What you see"). A mark of punctuation is a token of
// its own, so that a comma added after a word does not change the word.

import { normalQuote } from "./match.ts";
import type { Span } from "./match.ts";

/** One change of tokens: the source text in `removed` (empty for tokens
 *  only added) gives way to `added` (empty for tokens only removed). */
export interface Hunk {
  readonly removed: Span;
  readonly added: string;
  /** Whether to show a space between the text before `removed.end` and
   *  `added`: the struck-out text ends there, or the alternative has a
   *  space before `added`. */
  readonly spaceBefore: boolean;
  /** Whether to show a space between `added` and the source text after
   *  `removed.end`: the alternative has a space after `added`, and the
   *  source has none. */
  readonly spaceAfter: boolean;
}

interface Token {
  readonly text: string;
  readonly span: Span;
}

/** The tokens of a span of a text, with their spans: each run of letters
 *  and digits, and each other character that is not a space. A quote's `>`
 *  marks at the start of a line are not tokens. */
function tokens(text: string, span: Span): Token[] {
  const found: Token[] = [];
  const token = /[\p{L}\p{M}\p{N}]+|[^\s\p{L}\p{M}\p{N}]/gu;
  token.lastIndex = span.start;
  for (
    let match = token.exec(text);
    match !== null && match.index < span.end;
    match = token.exec(text)
  ) {
    const start = match.index;
    const end = Math.min(start + match[0].length, span.end);
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const isMark =
      match[0] === ">" && /^[\s>]*$/.test(text.slice(lineStart, start));
    if (!isMark)
      found.push({ text: text.slice(start, end), span: { start, end } });
  }
  return found;
}

/** The hunks that change the tokens of `span` in `source` into
 *  `alternative`, in order. Tokens are compared as quotes are matched:
 *  curly and straight quotes are the same (`normalQuote`). */
export function wordHunks(
  source: string,
  span: Span,
  alternative: string,
): Hunk[] {
  const before = tokens(source, span);
  const after = tokens(alternative, { start: 0, end: alternative.length });
  const same = (beforeIndex: number, afterIndex: number): boolean =>
    normalQuote(before[beforeIndex]?.text ?? "") ===
    normalQuote(after[afterIndex]?.text ?? "");
  // longest[i][j]: the length of the longest common run of tokens of
  // before[i..] and after[j..]
  const longest = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  for (
    let beforeIndex = before.length - 1;
    beforeIndex >= 0;
    beforeIndex -= 1
  ) {
    for (let afterIndex = after.length - 1; afterIndex >= 0; afterIndex -= 1) {
      const row = longest[beforeIndex];
      const next = longest[beforeIndex + 1];
      if (row === undefined || next === undefined) continue;
      row[afterIndex] = same(beforeIndex, afterIndex)
        ? (next[afterIndex + 1] ?? 0) + 1
        : Math.max(next[afterIndex] ?? 0, row[afterIndex + 1] ?? 0);
    }
  }
  const hunks: Hunk[] = [];
  // the hunk that is open: the source text that it removes, and the text
  // of the alternative that it adds
  const open: { removed: Span | null; added: Span | null } = {
    removed: null,
    added: null,
  };
  // where a hunk with no removed tokens goes: after the last token kept
  let place = span.start;
  const isSpace = (character: string | undefined): boolean =>
    character !== undefined && /\s/.test(character);
  const close = (): void => {
    if (open.removed !== null || open.added !== null) {
      const removed = open.removed ?? { start: place, end: place };
      const added = open.added ?? { start: 0, end: 0 };
      hunks.push({
        removed,
        added: alternative.slice(added.start, added.end).replace(/\s+/g, " "),
        spaceBefore:
          open.removed !== null || isSpace(alternative[added.start - 1]),
        spaceAfter:
          isSpace(alternative[added.end]) && !isSpace(source[removed.end]),
      });
    }
    open.removed = null;
    open.added = null;
  };
  let beforeIndex = 0;
  let afterIndex = 0;
  while (beforeIndex < before.length || afterIndex < after.length) {
    const word = before[beforeIndex];
    const here = longest[beforeIndex]?.[afterIndex] ?? 0;
    if (
      word !== undefined &&
      afterIndex < after.length &&
      same(beforeIndex, afterIndex)
    ) {
      close();
      place = word.span.end;
      beforeIndex += 1;
      afterIndex += 1;
    } else if (
      word !== undefined &&
      (afterIndex >= after.length ||
        (longest[beforeIndex + 1]?.[afterIndex] ?? 0) >= here)
    ) {
      open.removed = {
        start: open.removed?.start ?? word.span.start,
        end: word.span.end,
      };
      beforeIndex += 1;
    } else {
      const token = after[afterIndex]?.span ?? { start: 0, end: 0 };
      open.added = { start: open.added?.start ?? token.start, end: token.end };
      afterIndex += 1;
    }
  }
  close();
  return hunks;
}
