import assert from "node:assert/strict";
import { test } from "node:test";
import { codeText, parseJson, parseReply } from "./suggestions.ts";

test("codeText takes the fenced blocks, or all of a reply with none", () => {
  const reply = "Here you are:\n\n```json\n[1]\n```\n\nGeneral feedback.\n";
  assert.equal(codeText(reply), "[1]\n");
  assert.equal(codeText("[1]\n"), "[1]\n");
});

test("parseJson reads edits and comments, and a fault for each bad item", () => {
  const text = JSON.stringify([
    { find: "the clock", replace: "a clock", reason: "Any clock." },
    { find: "Nobody knew why.", reason: "Say why." },
    {
      find: "stopped at noon",
      replace: ["stopped at midday", "stopped at twelve"],
      reason: "Two ways.",
    },
    { replace: "no find" },
    { find: "a", replace: 3 },
    { find: "a", replace: [] },
    { find: "a", replace: ["b", 3] },
    "not an object",
  ]);
  const parsed = parseJson(text);
  assert.deepEqual(parsed.suggestions, [
    {
      kind: "edit",
      number: 1,
      find: "the clock",
      alternatives: ["a clock"],
      reason: "Any clock.",
    },
    {
      kind: "comment",
      number: 2,
      find: "Nobody knew why.",
      reason: "Say why.",
    },
    {
      kind: "edit",
      number: 3,
      find: "stopped at noon",
      alternatives: ["stopped at midday", "stopped at twelve"],
      reason: "Two ways.",
    },
  ]);
  assert.deepEqual(
    parsed.faults.map((fault) => fault.number),
    [4, 5, 6, 7, 8],
  );
});

test("parseJson takes an empty `replace` as a deletion, and no reason as empty", () => {
  assert.deepEqual(parseJson('[{"find": "very", "replace": ""}]').suggestions, [
    { kind: "edit", number: 1, find: "very", alternatives: [""], reason: "" },
  ]);
});

test("parseJson gives one fault for text that is not a JSON array", () => {
  assert.equal(parseJson("[{").faults[0]?.number, null);
  assert.match(parseJson('{"find": "a"}').faults[0]?.message ?? "", /array/);
});

test("parseReply reads the JSON in a code block, with text around it", () => {
  const reply =
    'Here:\n\n```json\n[{"find": "a", "replace": ["b"]}]\n```\n\nGood luck.\n';
  assert.deepEqual(parseReply(reply).suggestions, [
    { kind: "edit", number: 1, find: "a", alternatives: ["b"], reason: "" },
  ]);
});
