// `node src/apply.ts --article article.md --slides slides.md reply.txt`, or
// `--handout handout.md` for a review of the handout: make each edit of an
// LLM's review that the check finds once in that text's comments, with its
// first alternative, and wrap each changed paragraph
// again (docs/review.md, "Apply a reply"). It prints the new `slides.md`,
// or with `--write` it writes it. Exit status as for the check: 1 if a
// suggestion cannot be used as it is, 2 after a usage error or if a file
// cannot be read.

import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import {
  checkReply,
  FILE_OPTIONS,
  report,
  reviewedFile,
  usable,
} from "./check.ts";
import type { CheckResult, Reviewed } from "./check.ts";
import { readText, runTool } from "./files.ts";
import { STRAIGHT_QUOTES } from "./match.ts";
import type { Span } from "./match.ts";
import type { Edit } from "./suggestions.ts";

/** The column at which to wrap text in the comments. */
export const COMMENT_WIDTH = 80;

/** A change to a text: `text` takes the place of `span`. */
export interface Change {
  readonly span: Span;
  readonly text: string;
}

/** The text with each change made, and the span of each new text in it, in
 *  the order of the text. Throws if two changes overlap. */
export function applyChanges(
  text: string,
  changes: readonly Change[],
): { readonly text: string; readonly changed: readonly Span[] } {
  const sorted = [...changes].sort(
    (first, second) => first.span.start - second.span.start,
  );
  const parts: string[] = [];
  const changed: Span[] = [];
  let place = 0;
  let length = 0;
  for (const change of sorted) {
    if (change.span.start < place) {
      throw new Error("two changes overlap");
    }
    const kept = text.slice(place, change.span.start);
    parts.push(kept, change.text);
    length += kept.length;
    changed.push({ start: length, end: length + change.text.length });
    length += change.text.length;
    place = change.span.end;
  }
  parts.push(text.slice(place));
  return { text: parts.join(""), changed };
}

/** The marks at the start of a line: indentation and a quote's `>`. */
function prefixOf(line: string): string {
  return /^(?:[ \t]*>)*[ \t]*/.exec(line)?.[0] ?? "";
}

/** `[click]` or `[click:N]` at the start of a line. It starts a new part of
 *  the article text (stem/main/watches/addons/article/comment.ts, `CLICK`). */
const CLICK_START = /^\[click(?::\d+)?\]/i;

/** Whether a line starts with a `[click]`, after its prefix. */
function startsWithClick(line: string): boolean {
  return CLICK_START.test(line.slice(prefixOf(line).length));
}

/** Whether a line is prose that a rewrap can join with its neighbours: not
 *  blank, not a line that starts with a marker (`[figure …]`, `[visual: …]`,
 *  `[!aside]`;
 *  `[click]` is prose, but starts its run), a table row, a heading, a list
 *  item, code, or the start or end of a comment, and not ended by a hard
 *  break. */
function isProse(line: string): boolean {
  const content = line.slice(prefixOf(line).length);
  return (
    content.trim() !== "" &&
    (startsWithClick(line) ||
      !/^(?:\[|\||#|<|`{3}|~{3}|\$\$|[-*+]\s|\d+[.)]\s)/.test(content)) &&
    !/<!--|-->|\[!/.test(content) &&
    !/(?:\\| {2})$/.test(content)
  );
}

/** A word that, at the start of a line, would make it a list item, a
 *  heading or a quote. */
const STARTS_A_BLOCK = /^(?:[-*+]|#{1,6}|>|\d+[.)])$/;

/** The words, with `prefix` at the start of each line, in lines of at most
 *  `width` characters where the words allow. A word that would start a
 *  block stays at the end of the line before. */
function wrapWords(
  words: readonly string[],
  prefix: string,
  width: number,
): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const longer = line === "" ? word : `${line} ${word}`;
    if (
      line === "" ||
      prefix.length + longer.length <= width ||
      STARTS_A_BLOCK.test(word)
    ) {
      line = longer;
    } else {
      lines.push(prefix + line);
      line = word;
    }
  }
  if (line !== "") lines.push(prefix + line);
  return lines;
}

/** The text with each paragraph that a span touches wrapped again at
 *  `width`. A paragraph here is a run of prose lines with the same prefix
 *  (`isProse`); a line that is not prose does not change. */
export function rewrap(
  text: string,
  spans: readonly Span[],
  width: number = COMMENT_WIDTH,
): string {
  const lines = text.split("\n");
  const starts: number[] = [];
  let offset = 0;
  for (const line of lines) {
    starts.push(offset);
    offset += line.length + 1;
  }
  const lineAt = (place: number): number => {
    let index = 0;
    while (index + 1 < starts.length && (starts[index + 1] ?? 0) <= place) {
      index += 1;
    }
    return index;
  };
  const prose = (index: number, prefix: string): boolean => {
    const line = lines[index];
    return line !== undefined && isProse(line) && prefixOf(line) === prefix;
  };
  // each run as [first line, last line], from the touched prose lines
  const runs: [number, number][] = [];
  for (const span of spans) {
    for (
      let index = lineAt(span.start);
      index <= lineAt(span.end);
      index += 1
    ) {
      const line = lines[index] ?? "";
      if (!isProse(line)) continue;
      const prefix = prefixOf(line);
      let first = index;
      let last = index;
      // a `[click]` line can only be the first line of a run
      const startsRun = (lineIndex: number): boolean =>
        startsWithClick(lines[lineIndex] ?? "");
      while (!startsRun(first) && prose(first - 1, prefix)) first -= 1;
      while (prose(last + 1, prefix) && !startsRun(last + 1)) last += 1;
      runs.push([first, last]);
    }
  }
  runs.sort((first, second) => first[0] - second[0]);
  const merged: [number, number][] = [];
  for (const run of runs) {
    const previous = merged.at(-1);
    if (previous !== undefined && run[0] <= previous[1]) {
      previous[1] = Math.max(previous[1], run[1]);
    } else {
      merged.push([run[0], run[1]]);
    }
  }
  for (const [first, last] of merged.reverse()) {
    const prefix = prefixOf(lines[first] ?? "");
    const words = lines
      .slice(first, last + 1)
      .flatMap((line) => line.slice(prefix.length).split(/\s+/))
      .filter((word) => word !== "");
    lines.splice(first, last - first + 1, ...wrapWords(words, prefix, width));
  }
  return lines.join("\n");
}

/** An alternative as it goes into the source at a line with `prefix`: one
 *  space for each run of white space, a blank line (with the prefix) for
 *  each paragraph break, and straight quotes, as the source has. */
export function sourceText(alternative: string, prefix: string): string {
  const blank = prefix.trimEnd();
  return alternative
    .trim()
    .split(/\n[ \t]*\n\s*/)
    .map((paragraph) =>
      paragraph
        .replace(/\s+/g, " ")
        .replace(/./gu, (character) => STRAIGHT_QUOTES[character] ?? character),
    )
    .join(`\n${blank}\n${prefix}`);
}

/** The change that puts `alternative` in the place of `span` of `slides`,
 *  as `sourceText` writes it for the line where `span` starts. */
export function editChange(
  slides: string,
  span: Span,
  alternative: string,
): Change {
  const lineStart = slides.lastIndexOf("\n", span.start - 1) + 1;
  const prefix = prefixOf(slides.slice(lineStart, span.start));
  return { span, text: sourceText(alternative, prefix) };
}

/** `slides` with `alternative` in the place of `span`, and the changed
 *  paragraph wrapped again: one edit, as an editor applies it. */
export function applyEdit(
  slides: string,
  span: Span,
  alternative: string,
): string {
  const { text, changed } = applyChanges(slides, [
    editChange(slides, span, alternative),
  ]);
  return rewrap(text, changed);
}

/** The one change that makes `before` into `after`: the part between their
 *  common start and their common end. An editor can apply it as one edit,
 *  so that the text outside it, and the cursor there, do not move. */
export function minimalChange(before: string, after: string): Change {
  let start = 0;
  const shorter = Math.min(before.length, after.length);
  while (start < shorter && before[start] === after[start]) start += 1;
  let end = 0;
  while (
    end < shorter - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end += 1;
  }
  return {
    span: { start, end: before.length - end },
    text: after.slice(start, after.length - end),
  };
}

/** The result of `applyReply`: the new slides, the check, and the edits
 *  that it made. */
export interface Applied {
  readonly slides: string;
  readonly result: CheckResult;
  readonly edits: readonly Edit[];
}

/** `slides` with each edit of `reply` that is found once in its reviewed text's
 *  comments, with the edit's first alternative, and each changed paragraph wrapped
 *  again. With no such edit, `slides` is the same, byte for byte. */
export function applyReply(
  reply: string,
  reviewed: Reviewed,
  slides: string,
): Applied {
  const result = checkReply(reply, reviewed, slides);
  const edits: Edit[] = [];
  const changes: Change[] = [];
  for (const { suggestion, finding } of result.checked) {
    if (suggestion.kind !== "edit" || finding.kind !== "once") continue;
    edits.push(suggestion);
    changes.push(editChange(slides, finding.span, suggestion.alternatives[0]));
  }
  if (changes.length === 0) return { slides, result, edits };
  const { text, changed } = applyChanges(slides, changes);
  return { slides: rewrap(text, changed), result, edits };
}

/** The check's report, then a line for the edits made, and the other
 *  alternatives of each. */
export function applyReport(applied: Applied): string {
  const lines = [
    report(applied.result).trimEnd(),
    "",
    `Applied ${String(applied.edits.length)} edits, each with its first alternative.`,
  ];
  for (const edit of applied.edits) {
    const others = edit.alternatives.slice(1);
    if (others.length === 0) continue;
    lines.push(`#${String(edit.number)}: the other alternatives:`);
    for (const other of others) lines.push(`  ${other}`);
  }
  return `${lines.join("\n")}\n`;
}

const USAGE =
  "usage: node src/apply.ts (--article ARTICLE.md | --handout HANDOUT.md) --slides SLIDES.md [--write] REPLY";

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    options: { ...FILE_OPTIONS, write: { type: "boolean" } },
    allowPositionals: true,
  });
  const [replyPath] = positionals;
  const file = reviewedFile(values);
  if (
    positionals.length !== 1 ||
    replyPath === undefined ||
    file === null ||
    values.slides === undefined
  ) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    const { slides: slidesPath } = values;
    await runTool("apply", async () => {
      const [reply, markdown, slides] = await Promise.all([
        readText(replyPath),
        readText(file.path),
        readText(slidesPath),
      ]);
      const applied = applyReply(reply, { text: file.text, markdown }, slides);
      if (values.write === true) {
        if (applied.slides !== slides) {
          await writeFile(slidesPath, applied.slides);
        }
        process.stdout.write(applyReport(applied));
      } else {
        process.stdout.write(applied.slides);
        process.stderr.write(applyReport(applied));
      }
      if (!usable(applied.result)) process.exitCode = 1;
    });
  }
}
