import assert from "node:assert/strict";
import { test } from "node:test";
import { format } from "prettier";
import { deepFences } from "./fences.ts";
import { markdownTree } from "./markdown.ts";
import * as plugin from "./plugin.ts";

const linesOf = async (text: string): Promise<number[]> =>
  deepFences(await markdownTree(text), text).map((fence) => fence.line);

const REFUSED: Readonly<Record<string, string>> = {
  "aligned with the text after a checkbox":
    "- [ ] Build:\n\n      ```bash\n      pnpm build\n      ```\n\n      Then serve it.\n",
  "deeper than the text after a checkbox":
    "- [ ] Build:\n\n        ```bash\n        pnpm build\n        ```\n",
  "with no blank line before it":
    "- [ ] Build:\n\n  Now:\n      ```bash\n      pnpm build\n      ```\n",
  "in a numbered list":
    "1. Build:\n\n       ~~~\n       pnpm build\n       ~~~\n",
  "in no list": "Build:\n\n    ```bash\n    pnpm build\n    ```\n",
  "indented by a tab": "Build:\n\n\t```bash\n\tpnpm build\n\t```\n",
  "in a quote":
    "> - Build:\n>\n>       ```bash\n>       pnpm build\n>       ```\n",
};

for (const [name, text] of Object.entries(REFUSED)) {
  test(`deepFences finds a fence that is text: ${name}`, async () => {
    const line = text.split("\n").findIndex((part) => /`{3}|~{3}/.test(part));
    assert.deepEqual(await linesOf(text), [line + 1]);
  });
}

test("deepFences finds a fence after the first paragraph of indented code, and one for each block", async () => {
  const item =
    "- [ ] Build:\n\n      First this:\n\n      ```bash\n      pnpm build\n      ```\n";
  assert.deepEqual(await linesOf(`${item}${item}`), [5, 12]);
});

test("deepFences passes code that a reader sees as code", async () => {
  const text = [
    "- [ ] Build:",
    "",
    "  ```bash",
    "  pnpm build",
    "  ```",
    "",
    "  Then serve it.",
    "",
    "1. Three spaces more than the text of the item:",
    "",
    "      ```bash",
    "      pnpm build",
    "      ```",
    "",
    "Indented code with no fence:",
    "",
    "    pnpm build",
    "",
    "A fence that is shown as text:",
    "",
    "````md",
    "- [ ] Build:",
    "",
    "      ```bash",
    "      pnpm build",
    "      ```",
    "````",
    "",
    "A line of a paragraph that starts with inline code:",
    "``` `` ``` is two backticks.",
    "",
  ].join("\n");
  assert.deepEqual(await linesOf(text), []);
});

test("the plugin stops Prettier before it changes a doc with such a fence", async () => {
  const options = { parser: "markdown", plugins: [plugin] };
  await assert.rejects(
    format(
      "- [ ] Build:\n      ```bash\n      pnpm build\n      ```\n",
      options,
    ),
    /indented too far[\s\S]*\n {2}line 2: ```bash$/,
  );
  const right = "- [ ] Build:\n\n  ```bash\n  pnpm build\n  ```\n";
  assert.equal(await format(right, options), right);
});
