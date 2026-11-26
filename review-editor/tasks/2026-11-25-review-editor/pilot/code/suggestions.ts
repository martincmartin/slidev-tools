// An LLM's suggestions, read from its reply in one of two formats: a JSON
// array, or search/replace blocks (docs/review.md, "The formats"). The
// prompts that ask for them are in prompts/.

/** A change of wording: one of the alternatives takes the place of all of
 *  `find`. An empty alternative deletes `find`. */
export interface Edit {
  readonly kind: "edit";
  /** The suggestion's place in the reply, from 1. */
  readonly number: number;
  readonly find: string;
  readonly alternatives: Alternatives;
  readonly reason: string;
}

/** One or more texts, of which the user chooses one. */
export type Alternatives = readonly [string, ...string[]];

/** A remark with no change of wording, at the place of `find`. */
export interface Comment {
  readonly kind: "comment";
  readonly number: number;
  readonly find: string;
  readonly reason: string;
}

export type Suggestion = Edit | Comment;

export type Format = "json" | "blocks";

/** A part of the reply that is not a suggestion. `number` is the
 *  suggestion's place in the reply, from 1, or `null` for the whole reply. */
export interface ParseFault {
  readonly number: number | null;
  readonly message: string;
}

export interface ParsedReply {
  readonly format: Format;
  readonly suggestions: readonly Suggestion[];
  readonly faults: readonly ParseFault[];
}

const FIND_MARKER = "<<<<<<< FIND";
const DIVIDER = "=======";
const REPLACE_MARKER = ">>>>>>> REPLACE";
const COMMENT_MARKER = ">>>>>>> COMMENT";
const REASON = /^reason:\s*/i;

/** The text of the reply's fenced code blocks, joined, or all of the reply
 *  if it has none: the user can paste the whole reply, or only the block
 *  that the chat's copy button copies. */
export function codeText(reply: string): string {
  const fence = /^ {0,3}(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^ {0,3}\1[`~]*[ \t]*$/gm;
  const blocks = [...reply.matchAll(fence)].map((match) => match[2] ?? "");
  return blocks.length > 0 ? blocks.join("\n") : reply;
}

/** The format of a reply: blocks if a line is a FIND marker, else JSON. */
export function replyFormat(reply: string): Format {
  return reply.split("\n").some((line) => line.trim() === FIND_MARKER)
    ? "blocks"
    : "json";
}

/** The suggestions in a reply, in either format, and its faults. */
export function parseReply(reply: string): ParsedReply {
  const text = codeText(reply);
  const format = replyFormat(text);
  return format === "blocks"
    ? { format, ...parseBlocks(text) }
    : { format, ...parseJson(text) };
}

interface Parsed {
  readonly suggestions: readonly Suggestion[];
  readonly faults: readonly ParseFault[];
}

/** The suggestions in a JSON array of `{find, replace?, reason?}`, where
 *  `replace` is a list of alternatives, or one alternative as a string. */
export function parseJson(text: string): Parsed {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      suggestions: [],
      faults: [{ number: null, message: `not valid JSON: ${message}` }],
    };
  }
  if (!Array.isArray(value)) {
    return {
      suggestions: [],
      faults: [{ number: null, message: "the JSON is not an array" }],
    };
  }
  const suggestions: Suggestion[] = [];
  const faults: ParseFault[] = [];
  value.forEach((item: unknown, index) => {
    const number = index + 1;
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      faults.push({ number, message: "the item is not an object" });
      return;
    }
    const find = "find" in item ? item.find : undefined;
    const replace = "replace" in item ? item.replace : undefined;
    const reason = "reason" in item ? item.reason : "";
    if (typeof find !== "string" || find.trim() === "") {
      faults.push({ number, message: "`find` is not a string with text" });
    } else if (typeof reason !== "string") {
      faults.push({ number, message: "`reason` is not a string" });
    } else if (replace === undefined) {
      suggestions.push({ kind: "comment", number, find, reason });
    } else {
      const alternatives = alternativesOf(replace);
      if (alternatives === null) {
        faults.push({
          number,
          message: "`replace` is not a string or a list of strings",
        });
      } else {
        suggestions.push({ kind: "edit", number, find, alternatives, reason });
      }
    }
  });
  return { suggestions, faults };
}

/** The alternatives in a JSON `replace`: a string, or a list of one or more
 *  strings; `null` if it is neither. */
function alternativesOf(replace: unknown): Alternatives | null {
  if (typeof replace === "string") return [replace];
  if (!Array.isArray(replace)) return null;
  const items: readonly unknown[] = replace;
  const [first, ...rest] = items;
  if (typeof first !== "string") return null;
  const others = rest.filter((item) => typeof item === "string");
  return others.length === rest.length ? [first, ...others] : null;
}

/** The suggestions in search/replace blocks. A `Reason:` line before a
 *  block gives its reason. Each `=======` line starts an alternative. Other
 *  lines outside the blocks are ignored. */
export function parseBlocks(text: string): Parsed {
  const suggestions: Suggestion[] = [];
  const faults: ParseFault[] = [];
  let reason = "";
  let number = 0;
  // the block that is open: its FIND lines, then the lines of each
  // alternative
  let open: { find: string[]; alternatives: string[][] | null } | null = null;
  for (const line of text.split("\n")) {
    const marker = line.trim();
    if (open === null) {
      if (marker === FIND_MARKER) {
        number += 1;
        open = { find: [], alternatives: null };
      } else if (REASON.test(marker)) {
        reason = marker.replace(REASON, "");
      }
      continue;
    }
    if (marker === FIND_MARKER) {
      faults.push({ number, message: "the block has no end marker" });
      number += 1;
      open = { find: [], alternatives: null };
      reason = "";
    } else if (marker === DIVIDER) {
      open.alternatives = [...(open.alternatives ?? []), []];
    } else if (open.alternatives === null && marker === COMMENT_MARKER) {
      const find = open.find.join("\n");
      if (find.trim() === "") {
        faults.push({ number, message: "FIND has no text" });
      } else {
        suggestions.push({ kind: "comment", number, find, reason });
      }
      open = null;
      reason = "";
    } else if (open.alternatives !== null && marker === REPLACE_MARKER) {
      const find = open.find.join("\n");
      const [first, ...rest] = open.alternatives.map((lines) =>
        trimBlankLines(lines.join("\n")),
      );
      if (find.trim() === "") {
        faults.push({ number, message: "FIND has no text" });
      } else if (first !== undefined) {
        const alternatives: Alternatives = [first, ...rest];
        suggestions.push({ kind: "edit", number, find, alternatives, reason });
      }
      open = null;
      reason = "";
    } else {
      (open.alternatives?.at(-1) ?? open.find).push(line);
    }
  }
  if (open !== null) {
    faults.push({ number, message: "the block has no end marker" });
  }
  return { suggestions, faults };
}

/** The text without the blank lines at its start and end. */
function trimBlankLines(text: string): string {
  return text.replace(/^(?:[ \t]*\n)+/, "").replace(/(?:\n[ \t]*)+$/, "");
}
