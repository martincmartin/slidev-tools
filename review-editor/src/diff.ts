// The words that an edit changes: a word diff of the source text and an
// alternative, so that an editor can show only the changed words
// (docs/extension.md, "What you see").

import { normalQuote } from "./match.ts";
import type { Span } from "./match.ts";

/** One change of words: the source text in `removed` (empty for words
 *  only added) gives way to `added` (empty for words only removed). */
export interface Hunk {
  readonly removed: Span;
  readonly added: string;
}

/** The words of a span of a source text, with their spans. A quote's `>`
 *  marks at the start of a line are not words. */
function sourceWords(
  source: string,
  span: Span,
): { readonly text: string; readonly span: Span }[] {
  const words: { text: string; span: Span }[] = [];
  const word = /\S+/g;
  word.lastIndex = span.start;
  for (
    let match = word.exec(source);
    match !== null && match.index < span.end;
    match = word.exec(source)
  ) {
    const start = match.index;
    const end = Math.min(start + match[0].length, span.end);
    const lineStart = source.lastIndexOf("\n", start - 1) + 1;
    const isMark =
      /^[\s>]*$/.test(source.slice(lineStart, start)) && /^>+$/.test(match[0]);
    if (!isMark)
      words.push({ text: source.slice(start, end), span: { start, end } });
  }
  return words;
}

/** The hunks that change the words of `span` in `source` into
 *  `alternative`, in order. Words are compared as quotes are matched:
 *  curly and straight quotes are the same (`normalQuote`). */
export function wordHunks(
  source: string,
  span: Span,
  alternative: string,
): Hunk[] {
  const before = sourceWords(source, span);
  const after = alternative.split(/\s+/).filter((word) => word !== "");
  const same = (beforeIndex: number, afterIndex: number): boolean =>
    normalQuote(before[beforeIndex]?.text ?? "") ===
    normalQuote(after[afterIndex] ?? "");
  // longest[i][j]: the length of the longest common run of words of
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
  // the hunk that is open: the source words that it removes, and the words
  // that it adds
  const open: { removed: Span | null; added: string[] } = {
    removed: null,
    added: [],
  };
  // where a hunk with no removed words goes: after the last word kept
  let place = span.start;
  const close = (): void => {
    if (open.removed !== null || open.added.length > 0) {
      hunks.push({
        removed: open.removed ?? { start: place, end: place },
        added: open.added.join(" "),
      });
    }
    open.removed = null;
    open.added = [];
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
      open.added.push(after[afterIndex] ?? "");
      afterIndex += 1;
    }
  }
  close();
  return hunks;
}
