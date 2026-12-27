# The VS Code extension

**Covers:** the review editor in VS Code: how to install it, what it shows
for each suggestion in `slides.md`, what a review keeps, and how to test the
extension.
**Read before** you install the extension, change it (`extension/`,
`src/review.ts`, `src/diff.ts`, or `apply.ts`'s `applyEdit` and
`minimalChange`), or change the manifest's `contributes` in `package.json`.
**Tasks:**
[`tasks/2026-11-25-review-editor/`](../tasks/2026-11-25-review-editor/PLAN.md)
(why an extension, and not a web app, a native app or Google Docs).

The steps of a review, from the article to the saved `slides.md`, are in
[`../README.md`](../README.md), "Review an article or a handout". The prompt and the
reply's format: [`review.md`](review.md).
The extension uses the same code as `check.ts` and `apply.ts` to find each
quote and to make each edit, so it finds, writes and wraps text as they do.

## Install

```bash
pnpm extension:install
```

It packages the extension as `review-editor.vsix` (`vsce package`), and
installs it with `code --install-extension`. Run it again after each change.
The extension's publisher is `local`: it is not on the Marketplace.

- **No build step.** VS Code 1.148's extension host runs Node 24, which
  strips the types of a `.ts` file, and it loads an extension as an ES module
  when its `package.json` says `"type": "module"`. So `main` is
  `extension/extension.ts`, as Node runs the rest of the project. Not an
  oversight: a test extension in VS Code 1.148 loaded a `.ts` module and its
  `.ts` imports (the task's `PLAN.md`, step 4).
- **The package holds `src/*.ts`, tests too** (`files` in `package.json`).
  vsce's `files` takes no `!` pattern, and a list of each file that the
  extension imports would break the extension with no error when an import
  changes. The tests are about 15 KB, and nothing runs them there.
- **The README's links stay as they are** (`--no-rewrite-relative-links`).
  The package holds `README.md`, and vsce rewrites each relative link to a
  repository's URL. This project has no repository, so without the flag,
  vsce stops with an error.
- `@vscode/vsce-sign`'s install script does not run (`pnpm-workspace.yaml`):
  it downloads a binary that signs for the Marketplace, and a local package
  does not need it.

## What you see

For each open suggestion with one match in the comments of the reviewed text
([`review.md`](review.md), "How a quote is found"), the editor
shows these items.

- **An edit:** the words that its first alternative changes are struck out,
  and the new words follow them, on a green background (`wordHunks` in
  `src/diff.ts`: a word diff, so that only the changed words show). Each
  punctuation mark is a token of its own: a comma added after a word shows
  only the comma, and the word stays as it is.
- **A comment:** its text is highlighted, with a dotted line under it.
- **Above its first line:** a button for each alternative (`#3.1`, `#3.2`:
  suggestion 3, alternative 1 or 2), or one **Apply** if it has one, and
  **Dismiss**. A comment's button shows its reason.
- **On the pointer:** its reason, an edit's original text, and all its
  alternatives in full, each with an **Apply** link, and **Dismiss**. The
  text is escaped by `plainMarkdown`, not `appendText`: `appendText` writes
  each space as `&nbsp;`, and then a long line breaks inside a word.

**The Review view** has its own icon in the activity bar (a speech bubble
with a check, `extension/review.svg`), not a place in the Explorer: an
author can hide the Explorer's views, or use a different side bar, and then
does not find it. It lists every suggestion of the review, in the order of
the reply, with each suggestion's status. It reports "No match in the article
comments" (or "handout comments") for a quote it cannot find, or "found 2 times" for a duplicate.
Edit these suggestions by hand. Each tooltip gives its
reason, an edit's original text, and its alternatives. A click on a suggestion shows its text in the
editor, selected. Its inline buttons apply (with a choice of alternative),
dismiss, or open it again.

## A review

A review is the suggestions of one reply, the text that it is a review of (the
article or the handout), and the status of each suggestion: open, applied or
dismissed (`Review` in `src/review.ts`). A review that was kept before the
extension knew the handout is of the article.

A file has one review at a time. To load a new reply into a file whose
review has open suggestions, the extension asks first. **Review: Clear
Suggestions** removes the review of the file that the Review view shows.

- **Apply** makes the edit in the editor as one edit, and wraps the changed
  paragraph again, as `apply.ts` does (`applyEdit`). It replaces only the
  text that changed (`minimalChange`), so that the text and the cursor
  around it do not move.
- **Undo** (Cmd+Z) undoes the edit as any other. Then the edit's quote is in
  its comments again, so the edit is open again (`reopenUndone`). An edit
  whose alternative holds its quote ("clock" to "clock tower") stays
  applied: its quote is there after the edit, too.
- **Edit by hand** at any time. After each change, the extension finds each
  quote again. When a quote is missing, the view shows "No match in the
  article comments".
- **The review is kept** in VS Code's workspace state, for each file, with
  the reply's text, so it is there after a restart. It shows when its file
  is open.

## Test the extension

```bash
pnpm test:vscode
```

It runs `extension/test/suite.ts` in a VS Code of its own: its own user data
and extensions, no other extensions, and an empty folder
(`scripts/test-vscode.ts`). A VS Code window opens while it runs, for about
3 seconds. The tests load a reply (as an argument of `reviewEditor.load`, not
from the clipboard, which is the user's), read the code lenses and the hover,
apply an edit, undo it, dismiss and reopen a comment, and clear the review.
They also load a review of a handout that shares a sentence with the article.
The undo is an edit that puts the old text back, not the `undo` command:
the command acts only on a focused editor, and the window has no focus when
it opens behind other windows or while the screen is locked.
Set `VSCODE_BINARY` to use a VS Code that is not in `/Applications`.
`pnpm validate` runs it last.

The logic is in `src/`, with no VS Code in it, and `pnpm test` tests it in
Node. The suite tests only the editor's side.
