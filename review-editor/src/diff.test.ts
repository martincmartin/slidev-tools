import assert from "node:assert/strict";
import { test } from "node:test";
import { wordHunks } from "./diff.ts";

function shown(source: string, alternative: string): string[] {
  return wordHunks(source, { start: 0, end: source.length }, alternative).map(
    (hunk) =>
      `${source.slice(hunk.removed.start, hunk.removed.end)} -> ${hunk.added}`,
  );
}

test("wordHunks gives only the words that change", () => {
  assert.deepEqual(
    shown("it would have a lot of teeth", "it would need a lot of teeth"),
    ["have -> need"],
  );
  assert.deepEqual(shown("sixty ticks brings it", "sixty ticks bring it"), [
    "brings -> bring",
  ]);
});

test("wordHunks puts added words at the end of the last word kept, or at the start", () => {
  const source = "In 1675 Christiaan";
  const [hunk] = wordHunks(
    source,
    { start: 0, end: source.length },
    "Then, in 1675 Christiaan",
  );
  assert.deepEqual(hunk, { removed: { start: 0, end: 2 }, added: "Then, in" });
  const [only] = wordHunks("a b", { start: 0, end: 3 }, "a x b");
  assert.deepEqual(only, { removed: { start: 1, end: 1 }, added: "x" });
});

test("wordHunks skips a quote's marks, and takes curly quotes as straight", () => {
  const source = "> it was\n> “the cat”";
  assert.deepEqual(shown(source, 'it was "the dog"'), ['cat” -> dog"']);
});

test("wordHunks gives no hunk for the same words", () => {
  assert.deepEqual(shown("one  two\nthree", "one two three"), []);
});
