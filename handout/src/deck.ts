// What a deck that is built for the handout tells the PDF tool: its size, its
// title, its slides, and each slide's clicks. The deck puts it on its window
// (../setup/main.ts), and pdf.ts reads it there, so the tool reads the talk
// as Slidev does, and does not parse slides.md itself.

import type { Canvas } from "./page.ts";
import type { HandoutSlideInput } from "./text.ts";

/** The environment variable that makes a build a handout's build
 *  (`HandoutBuild`). Vite gives the deck each variable that starts with
 *  `VITE_`, so a talk can read it too, for what the handout must show in
 *  another way. */
export const BUILD_VARIABLE = "VITE_HANDOUT_BUILD";

/** The handout's builds, by the variable's value: "1", which the PDF tool
 *  prints, and "web", the live page as static files. */
export type HandoutBuild = "1" | "web";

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
    /** Only in the build for the PDF tool. */
    __handout__?: HandoutDeck;
    /** Slidev's own context, on the dev server, and its `nav` alone in the
     *  web build (../setup/main.ts). `navOf` (view.ts) checks what it reads. */
    __slidev__?: unknown;
  }
}
