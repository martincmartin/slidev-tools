# Review editor

An LLM in a web chat reviews the article or the handout of a talk. These tools make the
message for the chat, read and check the reply against `slides.md`, and
apply its edits to `slides.md`: from the command line, or in a VS Code
extension, one suggestion at a time. The
rules in `../AGENTS.md` also apply here.

## Docs: read before you act

Before you…

- write or change review guidance or suggested article text: the
  `public-writing` skill and `docs/review.md`, "Writing guidance".
- change the steps of a review, a command, or a script's arguments:
  `README.md`, "Review an article or a handout".
- ask an LLM for a review, check or apply a reply, or change the prompts
  (`prompts/`), the format, how a quote is found, or how a reply is applied
  (`src/`): `docs/review.md`.
- install, use or change the VS Code extension (`extension/`,
  `src/review.ts`, `src/diff.ts`, the manifest in `package.json`):
  `docs/extension.md`.

## Work in this project

- Node runs the `.ts` files as they are, with no build.
- After you edit a file, run `pnpm format`.
- The validation is `pnpm validate`: Prettier's check, the types, the lint,
  the tests in Node, and the extension's tests in VS Code (`pnpm test:vscode`,
  `docs/extension.md`, "Test the extension"). Run it before each commit.
