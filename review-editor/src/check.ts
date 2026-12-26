// `node src/check.ts --article article.md --slides slides.md reply.txt`:
// read an LLM's review, and say for each suggestion whether its quote is
// once in the article comments of `slides.md` (docs/review.md, "Check a reply").
// Exit status 1 if a suggestion cannot be used as it is, 2 after a usage
// error or if a file cannot be read.

import { parseArgs } from "node:util";
import { readText, runTool } from "./files.ts";
import { articleSpans, locate, occurrences } from "./match.ts";
import type { Span } from "./match.ts";
import { parseReply } from "./suggestions.ts";
import type { ParseFault, Suggestion } from "./suggestions.ts";

/** Where a suggestion's quote is. */
export type Finding =
  | { readonly kind: "once"; readonly span: Span }
  /** Found only in the rendered article, such as a title. */
  | { readonly kind: "outside" }
  /** Not in the article: the LLM did not copy it exactly. */
  | { readonly kind: "missing" }
  | { readonly kind: "repeated"; readonly count: number }
  /** An edit once in the article comments, on the same text as an earlier
   *  edit. */
  | {
      readonly kind: "overlap";
      readonly span: Span;
      readonly with: Suggestion;
    };

export interface Checked {
  readonly suggestion: Suggestion;
  readonly finding: Finding;
}

export interface CheckResult {
  readonly checked: readonly Checked[];
  readonly faults: readonly ParseFault[];
}

/** Each suggestion of `reply`, and where its quote is in the article comments of
 *  `slides`; `article` is the text that the LLM reviewed. */
export function checkReply(
  reply: string,
  article: string,
  slides: string,
): CheckResult {
  const parsed = parseReply(reply);
  const spans = articleSpans(slides);
  const taken: { span: Span; suggestion: Suggestion }[] = [];
  const checked = parsed.suggestions.map((suggestion): Checked => {
    const location = locate(slides, spans, suggestion.find);
    if (location.kind === "repeated") return { suggestion, finding: location };
    if (location.kind === "missing") {
      const kind =
        occurrences(article, suggestion.find) > 0 ? "outside" : "missing";
      return { suggestion, finding: { kind } };
    }
    // a comment can be on an edit's text; two edits cannot
    if (suggestion.kind === "comment") return { suggestion, finding: location };
    const { span } = location;
    const earlier = taken.find(
      (other) => other.span.start < span.end && span.start < other.span.end,
    );
    taken.push({ span, suggestion });
    return earlier === undefined
      ? { suggestion, finding: location }
      : {
          suggestion,
          finding: { kind: "overlap", span, with: earlier.suggestion },
        };
  });
  return { checked, faults: parsed.faults };
}

/** Whether every suggestion can be used: applied, or (`outside`) made by
 *  hand. */
export function usable(result: CheckResult): boolean {
  return (
    result.faults.length === 0 &&
    result.checked.every(
      ({ finding }) => finding.kind === "once" || finding.kind === "outside",
    )
  );
}

/** The first words of a quote, on one line. */
function excerpt(quote: string): string {
  const line = quote.replace(/\s+/g, " ").trim();
  return line.length > 60 ? `${line.slice(0, 57)}...` : line;
}

/** The result as text: a count of each kind, then each suggestion that
 *  cannot be applied as it is. */
export function report(result: CheckResult): string {
  const count = (kind: Finding["kind"]): number =>
    result.checked.filter(({ finding }) => finding.kind === kind).length;
  const edits = result.checked.flatMap(({ suggestion }) =>
    suggestion.kind === "edit" ? [suggestion] : [],
  );
  const alternatives = edits.reduce(
    (sum, edit) => sum + edit.alternatives.length,
    0,
  );
  const items = result.checked.length + result.faults.length;
  const comments = result.checked.length - edits.length;
  const lines = [
    `${String(items)} items, ${String(edits.length)} edits with ${String(alternatives)} alternatives, ${String(comments)} comments.`,
    `${String(count("once"))} found once in the article comments`,
    `${String(count("outside"))} found only in the rendered article. Edit by hand.`,
    `${String(count("missing"))} not found in the article`,
    `${String(count("repeated"))} found more than once in the article comments`,
    `${String(count("overlap"))} edits on the same text as an earlier edit`,
    `${String(result.faults.length)} not read`,
  ];
  const details: string[] = [];
  for (const fault of result.faults) {
    const where =
      fault.number === null ? "the reply" : `#${String(fault.number)}`;
    details.push(`${where}: ${fault.message}`);
  }
  for (const { suggestion, finding } of result.checked) {
    const quote = `"${excerpt(suggestion.find)}"`;
    const where = `#${String(suggestion.number)}`;
    switch (finding.kind) {
      case "once":
        break;
      case "outside":
        details.push(`${where}: change by hand: ${quote}`);
        break;
      case "missing":
        details.push(`${where}: not found: ${quote}`);
        break;
      case "repeated":
        details.push(
          `${where}: found ${String(finding.count)} times: ${quote}`,
        );
        break;
      case "overlap":
        details.push(
          `${where}: on the same text as #${String(finding.with.number)}: ${quote}`,
        );
        break;
    }
  }
  return [...lines, ...(details.length > 0 ? ["", ...details] : []), ""].join(
    "\n",
  );
}

const USAGE =
  "usage: node src/check.ts --article ARTICLE.md --slides SLIDES.md REPLY";

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    options: {
      article: { type: "string" },
      slides: { type: "string" },
    },
    allowPositionals: true,
  });
  const [replyPath] = positionals;
  if (
    positionals.length !== 1 ||
    replyPath === undefined ||
    values.article === undefined ||
    values.slides === undefined
  ) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    const { article: articlePath, slides: slidesPath } = values;
    await runTool("check", async () => {
      const [reply, article, slides] = await Promise.all([
        readText(replyPath),
        readText(articlePath),
        readText(slidesPath),
      ]);
      const result = checkReply(reply, article, slides);
      process.stdout.write(report(result));
      if (!usable(result)) process.exitCode = 1;
    });
  }
}
