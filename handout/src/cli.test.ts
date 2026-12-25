import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCommand } from "./cli.ts";

test("the command: the whole talk or a part, to a file or only checked", () => {
  assert.deepEqual(parseCommand([]), { part: null, out: "handout.pdf" });
  assert.deepEqual(parseCommand(["--part", "2"]), {
    part: 2,
    out: "handout-part-2.pdf",
  });
  assert.deepEqual(parseCommand(["--out", "talk.pdf"]), {
    part: null,
    out: "talk.pdf",
  });
  assert.deepEqual(parseCommand(["--check"]), { part: null, out: null });
});

test("a wrong argument is a usage error", () => {
  for (const args of [
    ["--part", "0"],
    ["--part", "x"],
    ["--check", "--out", "talk.pdf"],
    ["--pages"],
    ["talk.pdf"],
  ]) {
    assert.equal(parseCommand(args), null, args.join(" "));
  }
});
