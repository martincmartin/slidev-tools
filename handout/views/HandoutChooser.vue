<script setup lang="ts">
// The live page's chooser of a slide (../docs/handout.md, "The live
// page"): every slide of the talk, with what the handout has of it, in place
// of the page. Slidev's own overview opens only in the deck's frame, where
// its pictures are too small to read. Type a slide's number or words of its
// title to keep only those slides (`matchingRows`).
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { useMediaQuery } from "@vueuse/core";
import { TOUCH_SCREEN, matchingRows } from "../src/view.ts";
import type { ChooserRow } from "../src/view.ts";

const props = defineProps<{
  rows: readonly ChooserRow[];
  /** The slide on the page, or `null` while the deck loads. */
  current: number | null;
}>();
const emit = defineEmits<{
  choose: [no: number];
  close: [];
}>();

const query = ref("");
const shown = computed(() => matchingRows(props.rows, query.value));
/** The index in `shown` of the row that Enter chooses. */
const selected = ref(
  Math.max(
    0,
    shown.value.findIndex((row) => row.no === props.current),
  ),
);
watch(query, () => {
  selected.value = 0;
});

const input = useTemplateRef<HTMLInputElement>("input");
const list = useTemplateRef<HTMLElement>("list");
const touch = useMediaQuery(TOUCH_SCREEN);
onMounted(() => {
  // on a phone, that would open its keyboard over the list
  if (!touch.value) input.value?.focus();
});
watch(
  [selected, list],
  () => {
    list.value
      ?.querySelector(".handout-chooser-selected")
      ?.scrollIntoView({ block: "nearest" });
  },
  { flush: "post", immediate: true },
);

function onKey(event: KeyboardEvent): void {
  const last = shown.value.length - 1;
  switch (event.key) {
    case "ArrowDown":
      selected.value = Math.min(last, selected.value + 1);
      break;
    case "ArrowUp":
      selected.value = Math.max(0, selected.value - 1);
      break;
    case "Enter": {
      const row = shown.value[selected.value];
      if (row) emit("choose", row.no);
      break;
    }
    case "Escape":
      emit("close");
      break;
    default:
      return;
  }
  event.preventDefault();
}
</script>

<template>
  <div
    class="slidev-layout handout-colours handout-chooser"
    :class="{ 'handout-chooser-touch': touch }"
    role="dialog"
    aria-label="Choose a slide"
  >
    <!-- a .slidev-layout, where a theme sets its colours -->
    <div class="handout-chooser-box">
      <input
        ref="input"
        v-model="query"
        class="handout-chooser-query"
        type="text"
        aria-label="A slide's number, or words of its title"
        placeholder="A slide's number, or words of its title"
        @keydown="onKey"
      />
      <ol ref="list" class="handout-chooser-list">
        <li v-for="(row, index) in shown" :key="row.no">
          <button
            type="button"
            :class="{
              'handout-chooser-selected': index === selected,
              'handout-chooser-current': row.no === current,
            }"
            @click="emit('choose', row.no)"
            @mousemove="selected = index"
          >
            <span class="handout-chooser-no">{{ row.no }}</span>
            <span>{{ row.title }}</span>
            <span
              v-if="row.note"
              :class="
                row.problem ? 'handout-chooser-problem' : 'handout-chooser-note'
              "
              >{{ row.note }}</span
            >
          </button>
        </li>
      </ol>
      <p v-if="shown.length === 0">No slide matches.</p>
      <p class="handout-chooser-help">
        <template v-if="!touch"
          >↑ and ↓ choose, Enter goes to the slide, Esc closes.
        </template>
        <button type="button" @click="emit('close')">Close</button>
      </p>
    </div>
  </div>
</template>

<style scoped>
.handout-chooser {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: flex;
  justify-content: center;
  height: auto;
  padding: 16px;
}
.handout-chooser-box {
  display: flex;
  flex-direction: column;
  width: min(1100px, 100%);
  max-height: 100%;
  font-size: 14px;
  line-height: 1.4;
}
.handout-chooser-query {
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 8px;
  padding: 6px 8px;
  border: 1px solid var(--handout-border);
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  /* an iPhone zooms in on an input with smaller text, and stays there */
  font-size: 16px;
}
.handout-chooser-list {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
  columns: 320px;
  column-gap: 16px;
}
.handout-chooser-list li {
  break-inside: avoid;
}
.handout-chooser-list button {
  display: flex;
  gap: 8px;
  width: 100%;
  padding: 3px 6px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.handout-chooser-touch .handout-chooser-list button {
  padding: 8px 6px;
}
.handout-chooser-list button.handout-chooser-current {
  font-weight: 600;
}
.handout-chooser-list button.handout-chooser-selected {
  background: var(--handout-wash);
}
.handout-chooser-no {
  min-width: 2em;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.handout-chooser-note {
  margin-left: auto;
  color: var(--handout-muted);
}
.handout-chooser-problem {
  margin-left: auto;
  color: var(--handout-accent);
  font-weight: 600;
}
.handout-chooser-help {
  margin: 8px 0 0;
  color: var(--handout-muted);
}
.handout-chooser-help button {
  padding: 0;
  border: 0;
  background: none;
  color: var(--handout-accent);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
</style>
