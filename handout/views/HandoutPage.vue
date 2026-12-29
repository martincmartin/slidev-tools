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
//   then drawn smaller, to fit the window. In a small window, as on a phone,
//   the text would be too small to read: the column then has a box of its own,
//   beside the slide or under it, which scrolls, and the footer is under that
//   box only (`viewLayout`, ../src/view.ts).
// - A PHONE'S WHOLE SCREEN: the footer has a button for it where the browser
//   can do it. An iPhone's cannot, but each phone's browser hides its address
//   bar while its page scrolls. So the window can scroll there, over nothing
//   (`SCROLL_STYLE`): the page is fixed to it, and does not move.
// - THE PROBLEMS: those of the slide on the page, then each other slide whose
//   handout text does not parse. A problem with a slide's clicks, such as a
//   part after its last click, shows only for the slide on the page: Slidev
//   counts a slide's clicks only as it draws it.
import { slideHeight, slideWidth, useNav } from "@slidev/client";
import {
  useElementSize,
  useEventListener,
  useFullscreen,
  useIntervalFn,
  useMediaQuery,
  usePointerSwipe,
  useScroll,
  useStyleTag,
  useWindowScroll,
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
  LINE_HEIGHT,
  TOUCH_SCREEN,
  deckPlace,
  framedDeck,
  moveDeck,
  opensChooser,
  routeInput,
  stepOf,
  talkHandout,
  viewLayout,
} from "../src/view.ts";
import type {
  Box,
  ChooserRow,
  DeckPlace,
  DeckStep,
  Size,
  SlideError,
} from "../src/view.ts";

const props = defineProps<{
  /** The slide that the page starts at, and its click. */
  no: number;
  clicks: number;
}>();

/** ms between reads of where the deck is: the deck is another document,
 *  whose changes this page's Vue does not see. */
const READ_MS = 100;
/** CSS px: over the newest text, where its box scrolls to it. */
const NEWEST_MARGIN = 12;
/** Gives the window a height to scroll, in place of Slidev's, which has none.
 *  `overscroll-behavior` keeps a pull at the top from loading the page again: on
 *  both, because Chrome takes it from the body when the root has no `overflow`. */
const SCROLL_STYLE = `
html, body { overflow: visible; overscroll-behavior: none; }
html { height: auto; }
body { height: 200lvh; }
`;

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
/** Whether the reader has made a step, and so knows how. */
const stepped = ref(false);
watch(place, (now, was) => {
  if (now === null) return;
  if (was !== null && Math.abs(now.no - was.no) <= 1) stepped.value = true;
  history.replaceState(
    history.state,
    "",
    addressOf(`/handout/${String(now.no)}`, now.clicks),
  );
});

function move(name: DeckStep | "go", ...args: number[]): void {
  void moveDeck(frame.value?.contentWindow ?? null, name, ...args);
}

// The reader puts another address in this tab. In a web build it is after a `#`,
// so the browser does not load the page again. The page's own `replaceState`
// does not change the route. After the flush, the props are the new address's.
watch(
  router.currentRoute,
  () => {
    move("go", props.no, props.clicks);
  },
  { flush: "post" },
);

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

/** The page's height, in its own CSS px: at first, that of a page whose text
 *  fits, so that the page does not change its size as it loads. */
const pageTall = ref(canvas.value.height + columnHeight(canvas.value));
const { width, height } = useWindowSize();
/** The footer's height: its line can wrap, and its problems add lines. */
const { height: footerHeight } = useElementSize(
  useTemplateRef<HTMLElement>("footer"),
  { width: 0, height: LINE_HEIGHT },
  { box: "border-box" },
);
const windowSize = computed<Size>(() => ({
  width: width.value,
  height: height.value,
}));
const layout = computed(() =>
  viewLayout(
    windowSize.value,
    canvas.value,
    pageTall.value,
    footerHeight.value,
  ),
);
/** The text's box in a small window, and `null` in the PDF's page. */
const textBox = computed(() =>
  layout.value.kind === "boxes" ? layout.value.text : null,
);
let measures = 0;
/** What the text's box showed last, and how far it was scrolled. */
let placed = { html: "", beside: false, top: 0 };
watch(
  [pageHtml, shown, textBox],
  async () => {
    const measure = ++measures;
    // before the box changes its size, which can scroll it too
    const moved = Math.abs((shown.value?.scrollTop ?? 0) - placed.top) > 1;
    await nextTick();
    await document.fonts.ready;
    if (measure !== measures || !shown.value) return;
    if (!textBox.value) {
      pageTall.value = pageHeight(shown.value);
      return;
    }
    const html = pageHtml.value;
    const beside = textBox.value.left > 0;
    // a phone's address bar changes the box's size as it comes and goes: that
    // does not move a text that the reader has scrolled
    if (moved && html === placed.html && beside === placed.beside) return;
    showNewest(shown.value);
    placed = { html, beside, top: shown.value.scrollTop };
  },
  { immediate: true },
);
/** Scrolls `box` to its last part, which is the click's, or to its end, if
 *  that comes first. The first part shows from the top, with the captions. */
function showNewest(box: HTMLElement): void {
  const parts = box.querySelectorAll(".handout-earlier, .handout-newest");
  const newest = parts.length > 1 ? parts.item(parts.length - 1) : null;
  box.scrollTop = newest
    ? box.scrollTop +
      newest.getBoundingClientRect().top -
      box.getBoundingClientRect().top -
      NEWEST_MARGIN
    : 0;
}

const px = (value: number) => `${String(value)}px`;
const sized = (size: Size) => ({
  width: px(size.width),
  height: px(size.height),
});
const boxed = (box: Box) => ({
  ...sized(box),
  left: px(box.left),
  top: px(box.top),
});
/** The styles of the slide, of its text, of the area with both, and of the
 *  footer. */
const styles = computed(() => {
  if (layout.value.kind === "boxes") {
    const { slide, text } = layout.value;
    return {
      area: sized(windowSize.value),
      slide: boxed(slide),
      text: boxed(text),
      footer: { left: px(text.left), width: px(text.width) },
    };
  }
  const { scale } = layout.value;
  const { width: slideWide, height: slideTall } = canvas.value;
  const drawn = (tall: number) =>
    sized({ width: slideWide * scale, height: tall * scale });
  return {
    area: drawn(pageTall.value),
    slide: drawn(slideTall),
    text: { width: px(slideWide), transform: `scale(${String(scale)})` },
    footer: {},
  };
});
const lineBox = { minHeight: px(LINE_HEIGHT) };
const touch = useMediaQuery(TOUCH_SCREEN);
const {
  isSupported: canFillScreen,
  isFullscreen: fillsScreen,
  toggle: toggleFullscreen,
} = useFullscreen();
const onPhone = computed(() => touch.value && textBox.value !== null);
useStyleTag(
  computed(() => (onPhone.value ? SCROLL_STYLE : "")),
  { id: "handout-scroll-style" },
);
/** Whether the page is in a browser's tab, with the browser's bars: not in full
 *  screen, and not opened from a phone's home screen. */
const inTab = useMediaQuery("(display-mode: browser)");
const { y: windowScrolled } = useWindowScroll();
const { y: textScrolled } = useScroll(shown);
/** Whether the text does not scroll yet: the first swipe up, on the text too,
 *  scrolls the window, and so hides the address bar. Not if there is text over
 *  the box: a swipe down must bring that back. */
const held = computed(
  () =>
    onPhone.value &&
    inTab.value &&
    windowScrolled.value <= 0 &&
    textScrolled.value <= 0,
);
</script>

<template>
  <div
    ref="view"
    class="handout-view"
    :class="{ 'handout-view-apart': textBox }"
  >
    <!-- A theme can set its colours in a .slidev-layout only. The page is
         outside this one, so that the theme's rules for a slide cannot change
         it: it is laid out as the PDF lays it out. -->
    <div class="slidev-layout handout-colours handout-view-ground">
      <div v-if="!textBox" class="handout-view-shade" />
    </div>
    <div class="handout-view-page" :style="styles.area">
      <!-- eslint-disable vue/no-v-html -- the talk's own handout text, rendered as the PDF renders it (../src/page.ts) -->
      <div
        ref="shown"
        :class="{
          'handout-view-scaled': !textBox,
          'handout-view-text': textBox,
          'handout-view-held': held,
        }"
        :style="styles.text"
        v-html="pageHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <iframe
        ref="frame"
        class="handout-view-slide"
        :src="deckSrc"
        :style="styles.slide"
        title="The slide"
      />
    </div>
    <div
      ref="footer"
      class="slidev-layout handout-colours handout-view-footer"
      :style="styles.footer"
    >
      <div class="handout-view-line" :style="lineBox">
        <template v-if="place">
          <span>Slide {{ place.no }} / {{ slides.length }}</span>
          <span>Click {{ place.clicks }} / {{ place.clicksTotal }}</span>
        </template>
        <template v-if="touch">
          <span v-if="!stepped">Previous / next click (swipe)</span>
        </template>
        <template v-else>
          <span>Previous / next click (← / →)</span>
          <span>Previous / next slide (↑ / ↓)</span>
        </template>
        <button type="button" @click="choosing = true">
          Choose a slide{{ touch ? "" : " (O)" }}
        </button>
        <button
          v-if="touch && canFillScreen"
          type="button"
          @click="toggleFullscreen()"
        >
          {{ fillsScreen ? "Exit full screen" : "Full screen" }}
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
/* The text in a small window: the PDF page's column alone, in a box that
   scrolls. The text fades at the box's ends, to show that there is more;
   the column's padding keeps its last line clear of that. */
.handout-view-text {
  position: absolute;
  overflow: hidden auto;
  /* a box that scrolls does not take its parent's: without this, the browser
     takes a sideways swipe for its own, and the deck does not step */
  touch-action: pan-y pinch-zoom;
  /* the column's padding is at the top until the text scrolls: only a line that
     has scrolled fades there */
  mask-image: linear-gradient(
    transparent,
    black 8px,
    black calc(100% - 24px),
    transparent
  );
}
.handout-view-held {
  overflow: hidden;
}
.handout-view-text :deep(.handout-page) {
  width: auto;
  background: none;
}
.handout-view-text :deep(.handout-slide) {
  display: none;
}
.handout-view-text :deep(.handout-column) {
  min-height: 0;
  padding: 12px 16px 28px;
  border: 0;
  font-size: 15px;
}
.handout-view-text :deep(.handout-captions) {
  flex-wrap: wrap;
  gap: 0 16px;
  margin: 0 0 8px;
  font-size: 12px;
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
/* The footer is under the text's box, and the slide can be as tall as the
   window. */
.handout-view-apart .handout-view-page {
  position: absolute;
  inset: 0;
  margin: 0;
}
.handout-view-apart .handout-view-footer {
  position: absolute;
  bottom: 0;
}
.handout-view-apart .handout-view-line {
  column-gap: 20px;
  justify-content: flex-start;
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
