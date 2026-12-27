// What a deck that is built for the handout tells the PDF tool: its size, its
// title, its slides, and each slide's clicks. The deck puts it on its window
// (../setup/main.ts), and pdf.ts reads it there, so the tool reads the talk
// as Slidev does, and does not parse slides.md itself.

import type { Canvas } from "./page.ts";
import type { HandoutSlideInput } from "./text.ts";

/** The environment variable that makes a build a handout's build: "1". Vite
 *  gives the deck each variable that starts with `VITE_`, so a talk can read
 *  it too, for what the handout must show in another way. */
export const BUILD_VARIABLE = "VITE_HANDOUT_BUILD";

/** A talk, as its handout's build describes it. */
export interface HandoutDeck {
  readonly canvas: Canvas;
  readonly title: string;
  readonly slides: readonly HandoutSlideInput[];
  /** Goes to a slide, at `clicks`, or else at its click 0. */
  readonly go: (no: number, clicks?: number) => Promise<void>;
  /** The last click of the slide that shows. Slidev counts a slide's clicks
   *  as it draws the slide: before that, it is 0. */
  readonly lastClick: () => number;
}

declare global {
  interface Window {
    /** Only in a handout's build. */
    __handout__?: HandoutDeck;
  }
}
