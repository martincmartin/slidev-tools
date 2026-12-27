// A review of one deck: the suggestions of one reply, and what the user did
// with each (docs/extension.md, "A review"). No VS Code here, so that the
// tests can run it in Node.

import { commentSpans, normalQuote, READER_TEXTS, searcher } from "./match.ts";
import type { Location, ReaderText } from "./match.ts";
import { parseReply } from "./suggestions.ts";
import type { ParseFault, Suggestion } from "./suggestions.ts";

export type Status = "open" | "applied" | "dismissed";

const STATUSES: readonly Status[] = ["open", "applied", "dismissed"];

/** What a review keeps between sessions: its reply, the text that it is a
 *  review of, the status of each suggestion, and the alternative of each applied edit (its index), in the
 *  order of the suggestions. */
export interface StoredReview {
  readonly reply: string;
  readonly text: ReaderText;
  readonly statuses: readonly Status[];
  readonly alternatives: readonly (number | null)[];
}

/** The suggestions of one reply, and the status of each. */
export class Review {
  readonly reply: string;
  /** The text that the reply is a review of: its quotes are looked for only
   *  there. */
  readonly text: ReaderText;
  readonly suggestions: readonly Suggestion[];
  readonly faults: readonly ParseFault[];
  readonly #statuses = new Map<Suggestion, Status>();
  /** The index of the alternative of each applied edit. */
  readonly #alternatives = new Map<Suggestion, number>();

  constructor(reply: string, text: ReaderText) {
    this.reply = reply;
    this.text = text;
    const parsed = parseReply(reply);
    this.suggestions = parsed.suggestions;
    this.faults = parsed.faults;
  }

  /** A review as `stored` keeps it, or `null` if `stored` is not a stored
   *  review of a reply with the same number of suggestions. */
  static restore(stored: unknown): Review | null {
    if (typeof stored !== "object" || stored === null) return null;
    const reply = "reply" in stored ? stored.reply : undefined;
    // a review from before the handout's has no text: it is of the article
    const name = "text" in stored ? stored.text : "article";
    const text = READER_TEXTS.find((known) => known === name);
    const statuses = "statuses" in stored ? stored.statuses : undefined;
    const alternatives =
      "alternatives" in stored ? stored.alternatives : undefined;
    if (
      typeof reply !== "string" ||
      text === undefined ||
      !Array.isArray(statuses) ||
      !Array.isArray(alternatives)
    ) {
      return null;
    }
    const review = new Review(reply, text);
    const count = review.suggestions.length;
    if (statuses.length !== count || alternatives.length !== count) {
      return null;
    }
    for (const [index, suggestion] of review.suggestions.entries()) {
      const status: unknown = statuses[index];
      const alternative: unknown = alternatives[index];
      const known = STATUSES.find((name) => name === status);
      if (known === undefined) return null;
      review.#statuses.set(suggestion, known);
      if (typeof alternative === "number") {
        review.#alternatives.set(suggestion, alternative);
      }
    }
    return review;
  }

  /** The review as `restore` reads it. */
  stored(): StoredReview {
    return {
      reply: this.reply,
      text: this.text,
      statuses: this.suggestions.map((suggestion) => this.status(suggestion)),
      alternatives: this.suggestions.map(
        (suggestion) => this.#alternatives.get(suggestion) ?? null,
      ),
    };
  }

  status(suggestion: Suggestion): Status {
    return this.#statuses.get(suggestion) ?? "open";
  }

  /** The suggestion at its place in the reply (from 1), if any. */
  byNumber(number: number): Suggestion | undefined {
    return this.suggestions.find((suggestion) => suggestion.number === number);
  }

  /** Where each suggestion's quote is in the comments of the review's text, in
   *  `slides`. */
  places(slides: string): Map<Suggestion, Location> {
    const find = searcher(slides, commentSpans(slides, this.text));
    return new Map(
      this.suggestions.map((suggestion) => [suggestion, find(suggestion.find)]),
    );
  }

  /** Marks an edit applied with its alternative `alternative` (an index). */
  markApplied(suggestion: Suggestion, alternative: number): void {
    this.#statuses.set(suggestion, "applied");
    this.#alternatives.set(suggestion, alternative);
  }

  dismiss(suggestion: Suggestion): void {
    this.#statuses.set(suggestion, "dismissed");
  }

  reopen(suggestion: Suggestion): void {
    this.#statuses.set(suggestion, "open");
    this.#alternatives.delete(suggestion);
  }

  /** Opens again each applied edit whose quote is once in its text's comments
   *  again, as after an undo. An edit whose alternative holds its quote
   *  stays applied: its quote is there after the edit, too. Gives whether a
   *  status changed. */
  reopenUndone(places: ReadonlyMap<Suggestion, Location>): boolean {
    let changed = false;
    for (const suggestion of this.suggestions) {
      if (suggestion.kind !== "edit" || this.status(suggestion) !== "applied") {
        continue;
      }
      const alternative =
        suggestion.alternatives[this.#alternatives.get(suggestion) ?? 0] ?? "";
      const holdsQuote = normalQuote(alternative).includes(
        normalQuote(suggestion.find),
      );
      if (places.get(suggestion)?.kind === "once" && !holdsQuote) {
        this.reopen(suggestion);
        changed = true;
      }
    }
    return changed;
  }
}
