// Find an LLM's quote in a text, as docs/review.md, "How a quote is found",
// says: line breaks, hard breaks (`\` at the end of a line) and other runs of
// white space match one space, curly quotes match straight ones, and a
// quote's `>` marks at the start of its lines are not text.

/** A part of a text: from `start` to `end` (not included), in UTF-16 code
 *  units, as `String.slice` takes them. */
export interface Span {
  readonly start: number;
  readonly end: number;
}

/** Where a quote is in some spans of a text. */
export type Location =
  | { readonly kind: "once"; readonly span: Span }
  | { readonly kind: "missing" }
  | { readonly kind: "repeated"; readonly count: number };

// A slide's narration: the house's convention (stem/main/watches/docs/article.md,
// "Write the narration"), as `narrationText` in its addons/narration/narration.ts
// reads it.
const NARRATION = /<!--\s*narration\s*\n([\s\S]*?)-->/dg;

/** The text of each narration comment in a deck's `slides.md`. */
export function narrationSpans(slides: string): Span[] {
  return [...slides.matchAll(NARRATION)].map((match) => {
    const indices = match.indices?.[1];
    if (indices === undefined) {
      throw new Error("a narration match has no text group");
    }
    const [start, end] = indices;
    return { start, end };
  });
}

/** A text in the form that quotes are compared in, with the place in the
 *  original text of each of its characters. */
interface Normalized {
  readonly text: string;
  /** `places[index]` is the place in the original of `text[index]`. */
  readonly places: readonly number[];
}

/** The straight quote for each curly quote. */
export const STRAIGHT_QUOTES: Readonly<Record<string, string>> = {
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
};

/** A span of a text, normalized: each run of white space, with the hard
 *  breaks and the `>` marks of a quote at the start of a line, is one
 *  space; each curly quote is straight. The span's text starts at the start
 *  of a line. */
function normalize(text: string, span: Span): Normalized {
  const characters: string[] = [];
  const places: number[] = [];
  let lineStart = true;
  let inSpace = false;
  for (let place = span.start; place < span.end; place += 1) {
    const character = text[place] ?? "";
    const isMark = lineStart && character === ">";
    // a Markdown hard break: the article's pull quotes have one at each line
    const isBreak = character === "\\" && text[place + 1] === "\n";
    if (isMark || isBreak || /\s/.test(character)) {
      if (!inSpace) {
        characters.push(" ");
        places.push(place);
        inSpace = true;
      }
      // a line's marks are the `>` and spaces before its first other character
      if (character === "\n") lineStart = true;
      continue;
    }
    lineStart = false;
    inSpace = false;
    characters.push(STRAIGHT_QUOTES[character] ?? character);
    places.push(place);
  }
  return { text: characters.join(""), places };
}

/** A quote in the form that `normalize` gives a text, with no space at its
 *  start or end. */
export function normalQuote(quote: string): string {
  return normalize(quote, { start: 0, end: quote.length }).text.trim();
}

/** A function that gives where a quote is in the spans of `text`. It
 *  normalizes the spans once, so that it can find many quotes quickly. A
 *  quote does not cross from one span to the next. An empty quote is
 *  `missing`. */
export function searcher(
  text: string,
  spans: readonly Span[],
): (quote: string) => Location {
  const normals = spans.map((span) => normalize(text, span));
  return (quote) => {
    const wanted = normalQuote(quote);
    if (wanted === "") return { kind: "missing" };
    const found: Span[] = [];
    for (const normal of normals) {
      for (
        let index = normal.text.indexOf(wanted);
        index !== -1;
        index = normal.text.indexOf(wanted, index + 1)
      ) {
        const first = normal.places[index];
        const last = normal.places[index + wanted.length - 1];
        if (first === undefined || last === undefined) {
          throw new Error("a match is outside its normalized text");
        }
        found.push({ start: first, end: last + 1 });
      }
    }
    const [only] = found;
    if (only === undefined) return { kind: "missing" };
    if (found.length > 1) return { kind: "repeated", count: found.length };
    return { kind: "once", span: only };
  };
}

/** Where `quote` is in the spans of `text` (`searcher`, for one quote). */
export function locate(
  text: string,
  spans: readonly Span[],
  quote: string,
): Location {
  return searcher(text, spans)(quote);
}

/** The number of times that `quote` is in all of `text`. */
export function occurrences(text: string, quote: string): number {
  const location = locate(text, [{ start: 0, end: text.length }], quote);
  switch (location.kind) {
    case "once":
      return 1;
    case "missing":
      return 0;
    case "repeated":
      return location.count;
  }
}
