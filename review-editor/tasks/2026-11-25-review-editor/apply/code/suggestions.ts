// An LLM's suggestions, read from its reply: a JSON array (docs/review.md,
// "The format"). prompts/format.md asks for it.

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

/** A part of the reply that is not a suggestion. `number` is the
 *  suggestion's place in the reply, from 1, or `null` for the whole reply. */
export interface ParseFault {
  readonly number: number | null;
  readonly message: string;
}

export interface ParsedReply {
  readonly suggestions: readonly Suggestion[];
  readonly faults: readonly ParseFault[];
}

/** The text of the reply's fenced code blocks, joined, or all of the reply
 *  if it has none: the user can paste the whole reply, or only the block
 *  that the chat's copy button copies. */
export function codeText(reply: string): string {
  const fence = /^ {0,3}(`{3,}|~{3,})[^\n]*\n([\s\S]*?)^ {0,3}\1[`~]*[ \t]*$/gm;
  const blocks = [...reply.matchAll(fence)].map((match) => match[2] ?? "");
  return blocks.length > 0 ? blocks.join("\n") : reply;
}

/** The suggestions in a reply, and its faults. */
export function parseReply(reply: string): ParsedReply {
  return parseJson(codeText(reply));
}

/** The suggestions in a JSON array of `{find, replace?, reason?}`, where
 *  `replace` is a list of alternatives, or one alternative as a string. */
export function parseJson(text: string): ParsedReply {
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
