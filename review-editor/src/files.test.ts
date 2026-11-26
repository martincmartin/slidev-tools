import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { readText } from "./files.ts";

const run = promisify(execFile);
const CHECK = fileURLToPath(new URL("check.ts", import.meta.url));

test("readText names a file that it cannot read", async () => {
  await assert.rejects(readText("no-such-file.txt."), {
    name: "InputError",
    message: "cannot read no-such-file.txt.: no such file",
  });
});

test("a tool gives one line and status 2 for a file that it cannot read", async () => {
  // any file that exists can stand for the article and the slides
  const args = ["--article", CHECK, "--slides", CHECK, "reply.txt."];
  await assert.rejects(run("node", [CHECK, ...args]), {
    code: 2,
    stderr: "check: cannot read reply.txt.: no such file\n",
  });
});
