<script setup lang="ts">
// The live page of the handout, on the dev server and in the web build, at
// /handout/<slide>?clicks=<click> (../docs/handout.md, "The live page"): the
// live deck above the column of its handout text, as a page of the PDF
// (../src/pdf.ts) shows them, and a footer under them: a line with the slide,
// the click and how to go to another, by key or by swipe, and under it a line
// for each of the handout's problems, if it has any.
//
// - THE SLIDE is the deck itself, in an iframe, at the pixels it fills: it
//   steps with its own keys, or with this page's, which are the deck's. The
//   page reads where the deck is, and steps it, through its `$slidev`
//   (../src/view.ts), and keeps its own address in step, so a reload comes back to
//   the same click. The deck's keys for its overview open the page's own
//   chooser of a slide (HandoutChooser.vue), in the page or in the deck.
// - THE COLUMN is the PDF page's own HTML and style (../src/page.ts), at the
//   page's size in CSS px, scaled. A save of the handout text shows at once:
//   the text comes in the slide's frontmatter (../setup/preparser.ts). A long
//   text makes the page taller, as in the PDF (`pageHeight`), and the page is
//   then drawn smaller, to fit the window.
// - THE PROBLEMS: those of the slide on the page, then each other slide whose
//   handout text does not parse. A problem with a slide's clicks, such as a
//   part after its last click, shows only for the slide on the page: Slidev
//   counts a slide's clicks only as it draws it.
import { slideHeight, slideWidth, useNav } from "@slidev/client";
import {
  useElementSize,
  useEventListener,
  useIntervalFn,
  usePointerSwipe,
  useStyleTag,
  useWindowSize,
} from "@vueuse/core";
import {
  computed,
  nextTick,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import {
  columnHeight,
  pageHeight,
  pageStyle,
  slidelessPage,
} from "../src/page.ts";
import HandoutChooser from "./HandoutChooser.vue";
import {
  EMPTY_COLUMN,
  MERGED_CLASS,
  columnAt,
  mergedPage,
  pageOf,
  slideProblems,
} from "../src/text.ts";
import {
  deckPlace,
  framedDeck,
  moveDeck,
  opensChooser,
  routeInput,
  stepOf,
  talkHandout,
} from "../src/view.ts";
import type {
  ChooserRow,
  DeckPlace,
  DeckStep,
  SlideError,
} from "../src/view.ts";

const props = defineProps<{
  /** The slide that the page starts at, and its click. */
  no: number;
  clicks: number;
}>();

/** CSS px: the footer's line, if the window is wide enough for one. */
const LINE_HEIGHT = 28;
/** ms between reads of where the deck is: the deck is another document,
 *  whose changes this page's Vue does not see. */
const READ_MS = 100;

const canvas = computed(() => ({
  width: slideWidth.value,
  height: slideHeight.value,
}));
// An id of its own: VueUse's default ids count from 1 in each copy of VueUse,
// so with a second copy, in Slidev, one style overwrites the other.
useStyleTag(
  computed(() => pageStyle(canvas.value)),
  { id: "handout-page-style" },
);
const { slides, router } = useNav();
const inputs = computed(() => slides.value.map(routeInput));
const handout = computed(() => talkHandout(inputs.value));

/** The address of the page at `path`, which starts with "/", at `clicks`. */
function addressOf(path: string, clicks: number): string {
  const query: Record<string, string> =
    clicks > 0 ? { clicks: String(clicks) } : {};
  return router.resolve({ path, query }).href;
}
/** The deck's address, once: a new one would load the deck again. */
const deckSrc = framedDeck(
  new URL(addressOf(`/${String(props.no)}`, props.clicks), location.href).href,
);
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const shown = useTemplateRef<HTMLElement>("shown");

/** Where the deck is, or `null` while it loads. */
const place = shallowRef<DeckPlace | null>(null);
useIntervalFn(() => {
  const now = deckPlace(frame.value?.contentWindow ?? null);
  const was = place.value;
  if (
    now?.no !== was?.no ||
    now?.clicks !== was?.clicks ||
    now?.clicksTotal !== was?.clicksTotal
  ) {
    place.value = now;
  }
}, READ_MS);
watch(place, (now) => {
  if (now === null) return;
  history.replaceState(
    history.state,
    "",
    addressOf(`/handout/${String(now.no)}`, now.clicks),
  );
});

function move(name: DeckStep | "go", ...args: number[]): void {
  void moveDeck(frame.value?.contentWindow ?? null, name, ...args);
}

/** Whether the chooser of a slide is open. */
const choosing = ref(false);
function choose(no: number): void {
  choosing.value = false;
  move("go", no, 0);
}
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (choosing.value) return;
  if (opensChooser(event)) {
    event.preventDefault();
    choosing.value = true;
    return;
  }
  const step = stepOf(event);
  if (step === undefined) return;
  event.preventDefault();
  move(step);
});
// A swipe beside the slide steps the deck, as Slidev makes one on the slide do.
usePointerSwipe(useTemplateRef<HTMLElement>("view"), {
  pointerTypes: ["touch"],
  onSwipeEnd(_event, direction) {
    if (choosing.value) return;
    if (direction === "left") move("next");
    else if (direction === "right") move("prev");
  },
});
// The deck's own keys for its overview would open it in the frame, too
// small to read: open the page's chooser instead. Before the deck's
// listener, which is on its window too. A reload of the deck is a new window.
useEventListener(frame, "load", () => {
  frame.value?.contentWindow?.addEventListener(
    "keydown",
    (event) => {
      if (!opensChooser(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      choosing.value = true;
    },
    { capture: true },
  );
});

/** The slide on the page, if it is in the handout. */
const slide = computed(() =>
  handout.value.slides.find((each) => each.no === place.value?.no),
);
/** The PDF's page that shows the deck's click. */
const run = computed(() =>
  slide.value && place.value
    ? pageOf(slide.value, place.value.clicks, place.value.clicksTotal)
    : null,
);
/** Whether that page shows more than one click. */
const merged = computed(() => run.value !== null && mergedPage(run.value));
/** Dims nothing in the deck at a click whose page shows more than one, as
 *  that page in the PDF (../src/pdf.ts). Again on each load of the deck: a reload
 *  is a new document. */
function markMerged(): void {
  frame.value?.contentDocument?.documentElement.classList.toggle(
    MERGED_CLASS,
    merged.value,
  );
}
watch(merged, markMerged);
useEventListener(frame, "load", markMerged);
/** Lets the page's paper show around the slide in the frame. Slidev's black
 *  there shows as a hairline at the slide's edges, because the slide does not
 *  fill the frame to the last part of a pixel. */
useEventListener(frame, "load", () => {
  frame.value?.contentDocument?.documentElement.style.setProperty(
    "--slidev-slide-container-background",
    "transparent",
  );
});
const pageHtml = computed(() =>
  slidelessPage(
    slide.value && place.value && run.value
      ? columnAt(slide.value, place.value.clicks, run.value)
      : EMPTY_COLUMN,
  ),
);
/** The page's height, in its own CSS px: at first, that of a page whose text
 *  fits, so that the page does not change its size as it loads. */
const pageTall = ref(canvas.value.height + columnHeight(canvas.value));
let measures = 0;
watch(
  [pageHtml, shown],
  async () => {
    const measure = ++measures;
    await nextTick();
    await document.fonts.ready;
    if (measure !== measures || !shown.value) return;
    pageTall.value = pageHeight(shown.value);
  },
  { immediate: true, flush: "post" },
);

/** What is wrong with the slide on the page, and then each other slide whose
 *  handout text does not parse. */
const problems = computed<SlideError[]>(() => {
  const { errors } = handout.value;
  if (!place.value) return [...errors];
  const { no, clicksTotal } = place.value;
  const messages = slide.value ? slideProblems(slide.value, clicksTotal) : [];
  return [
    ...messages.map((text) => ({
      no,
      message: `slide ${String(no)}: ${text}`,
    })),
    ...errors.filter((each) => each.no === no),
    ...errors.filter((each) => each.no !== no),
  ];
});

/** Whether the page is for readers, on the web, and not for the author. */
const forReaders = import.meta.env.VITE_HANDOUT_BUILD === "web";
/** Each slide of the talk, for the chooser, with its first problem, or, for
 *  the author, what the handout has of it. */
const rows = computed<ChooserRow[]>(() =>
  inputs.value.map(({ no, title }) => {
    const error = handout.value.errors.find((each) => each.no === no);
    const inHandout = handout.value.slides.find((each) => each.no === no);
    const note = error
      ? error.message
      : forReaders
        ? ""
        : !inHandout
          ? "not in the handout"
          : inHandout.parts.length === 0
            ? "no handout text"
            : typeof inHandout.pages === "string"
              ? ""
              : `pages at clicks ${inHandout.pages.join(", ")}`;
    return { no, title, note, problem: error !== undefined };
  }),
);

const { width, height } = useWindowSize();
/** The footer's height: its problems can take more than one line. */
const { height: footerHeight } = useElementSize(
  useTemplateRef<HTMLElement>("footer"),
  { width: 0, height: LINE_HEIGHT },
  { box: "border-box" },
);
const scale = computed(() =>
  Math.max(
    0.1,
    Math.min(
      width.value / canvas.value.width,
      (height.value - footerHeight.value) / pageTall.value,
    ),
  ),
);
const px = (value: number) => `${String(value)}px`;
const pageBox = computed(() => ({
  width: px(canvas.value.width * scale.value),
  height: px(pageTall.value * scale.value),
}));
const scaled = computed(() => ({
  width: px(canvas.value.width),
  transform: `scale(${String(scale.value)})`,
}));
const slideBox = computed(() => ({
  width: px(canvas.value.width * scale.value),
  height: px(canvas.value.height * scale.value),
}));
const lineBox = { minHeight: px(LINE_HEIGHT) };
</script>

<template>
  <div ref="view" class="handout-view">
    <!-- A theme can set its colours in a .slidev-layout only. The page is
         outside this one, so that the theme's rules for a slide cannot change
         it: it is laid out as the PDF lays it out. -->
    <div class="slidev-layout handout-colours handout-view-ground">
      <div class="handout-view-shade" />
    </div>
    <div class="handout-view-page" :style="pageBox">
      <!-- eslint-disable vue/no-v-html -- the talk's own handout text, rendered as the PDF renders it (../src/page.ts) -->
      <div
        ref="shown"
        class="handout-view-scaled"
        :style="scaled"
        v-html="pageHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <iframe
        ref="frame"
        class="handout-view-slide"
        :src="deckSrc"
        :style="slideBox"
        title="The slide"
      />
    </div>
    <div ref="footer" class="slidev-layout handout-colours handout-view-footer">
      <div class="handout-view-line" :style="lineBox">
        <template v-if="place">
          <span>Slide {{ place.no }} / {{ slides.length }}</span>
          <span>Click {{ place.clicks }} / {{ place.clicksTotal }}</span>
        </template>
        <span class="handout-view-keys">Previous / next click (← / →)</span>
        <span class="handout-view-keys">Previous / next slide (↑ / ↓)</span>
        <span class="handout-view-swipe">Previous / next click (swipe)</span>
        <button type="button" @click="choosing = true">
          Choose a slide<span class="handout-view-keys"> (O)</span>
        </button>
      </div>
      <ul v-if="problems.length > 0" class="handout-view-problems">
        <li v-for="problem in problems" :key="problem.message">
          <button type="button" @click="move('go', problem.no, 0)">
            {{ problem.message }}
          </button>
        </li>
      </ul>
    </div>
    <HandoutChooser
      v-if="choosing"
      :rows="rows"
      :current="place?.no ?? null"
      @choose="choose"
      @close="choosing = false"
    />
  </div>
</template>

<style scoped>
.handout-view {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
}
.handout-view-ground {
  position: absolute;
  inset: 0;
  height: auto;
  padding: 0;
}
.handout-view-shade {
  height: 100%;
  background: var(--handout-wash);
}
.handout-view-page {
  position: relative;
  flex: none;
  margin: auto 0;
  overflow: hidden;
}
.handout-view-scaled {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}
.handout-view-slide {
  position: absolute;
  top: 0;
  left: 0;
  border: 0;
}
.handout-view-footer {
  position: relative;
  flex: none;
  box-sizing: border-box;
  width: 100%;
  height: auto;
  padding: 0 16px;
  background: none;
  color: var(--handout-muted);
  font-size: 14px;
  line-height: 1.4;
}
.handout-view-line {
  display: flex;
  flex-wrap: wrap;
  column-gap: 28px;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.handout-view-swipe {
  display: none;
}
/* A touch screen: a phone or a tablet, with no keys. */
@media (hover: none) and (pointer: coarse) {
  .handout-view-keys {
    display: none;
  }
  .handout-view-swipe {
    display: inline;
  }
}
.handout-view-footer button {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.handout-view-footer button:hover {
  text-decoration: underline;
}
/* Many problems scroll: the page keeps most of the window. */
.handout-view-problems {
  max-height: 25vh;
  margin: 0;
  padding: 0 0 8px;
  overflow: auto;
  color: var(--handout-accent);
  font-weight: 600;
  list-style: none;
  text-align: center;
}
.handout-view-problems li {
  margin: 0;
  padding: 0;
}
</style>
