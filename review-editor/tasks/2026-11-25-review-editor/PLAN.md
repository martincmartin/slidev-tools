# Plan: a review editor for a talk's narration

**Covers:** how an LLM in a web chat (Gemini, now) reviews the article text of
a talk, and how the user then applies, dismisses or edits each suggestion, with
the result in `slides.md`. The options for each part, the data, and the choice.
**Input:** [`instructions.md`](instructions.md).

## What exists now

The data in this section comes from `stem/main/watches` on 2026-11-25.

- `pnpm article:text` prints the article as Markdown
  (`watches/watch/article-text.ts`; `watches/docs/article.md`, "Export the
  text"). Now it has 5,865 words.
- The text is not a copy of `slides.md`. It holds the narration "as written",
  and also titles (some from `articleTitle` in the frontmatter), history
  lines, and figures as `[Figure: <alt text> …]`. Only the narration is a
  substring of `slides.md`.
- The narration is in 28 comments, `<!-- narration … -->`. It has 394
  sentences of more than 20 characters. None of them is also in `slides.md`
  outside a narration comment. Two of them occur twice in the narration.
- The narration is wrapped by hand at 80 columns. Prettier
  (`prettier-plugin-slidev`) does not wrap the text of an HTML comment. I
  tested this: a joined paragraph stayed on one line. So a tool that changes a
  paragraph must wrap it again.
- The source has straight quotes; the page shows smart quotes. Four curly
  quotes are in `slides.md` now.
- The user has VS Code 1.148, Cursor, Typora, Emacs and Pages on macOS.

## Decision 1: where the prompt lives (and is it a skill?)

A skill is a file of instructions that an agent harness (Claude Code, or a
CLI agent) loads when a task needs it. The Gemini web chat loads no skills.
Its equivalent is a _Gem_: a saved set of instructions, with up to 10
knowledge files (the number is from third-party guides, not from Google).

Options:

1. **A prompt file in this project, sent with the article in one paste.** A
   script prints the prompt, then the article (`src/prompt.ts`; the
   commands are in `docs/review.md`). Pro: one source of truth, under
   version control; it works with any chat LLM. Con: about 600 more words in
   each paste (an estimate).
2. **A Gem, with the prompt pasted into its instructions.** Pro: the user
   pastes only the article. Con: the Gem is a second copy of the prompt, and
   it drifts from the project with no error. It works with Gemini only.
3. **A Claude Code skill.** Pro: the right form when a CLI agent does the
   review. Con: no web chat uses it. The `agy` CLI is not available.

**Choice: option 1.** It keeps the prompt in one place, and it is the
smallest step from the current work flow. If a CLI agent does the review
later, the same file can become the body of a `SKILL.md`. A user who prefers
fewer pastes can still make a Gem from the file.

## Decision 2: the format of the suggestions

A suggestion changes any substring: a word, a phrase, a sentence or a
paragraph. A short substring can occur many times, so the LLM must give
enough context to find one place.

Options:

1. **A JSON array of search/replace pairs, in one fenced block.** Each item
   is `{"find": "...", "replace": ["...", "..."], "reason": "..."}`:
   `replace` is a list of one or more alternatives (added after the pilot's
   run 1, below). `find` is copied
   exactly from the article. It is in one paragraph, and it occurs once in
   the article: if a word occurs more than once, `find` includes the words
   around it. An item with no `replace` is a comment only (for example, "move
   this paragraph before the table"). The tool computes a word diff of `find`
   and `replace`, so it shows only the changed words, as Google Docs does.
2. **Search/replace blocks** (`<<<<<<< ORIGINAL`, `=======`,
   `>>>>>>> REVISED`), as Aider uses. Pro: LLMs know the format well, and no
   JSON escapes. Con: no standard place for a reason; harder to check; a
   chat can render the markers as Markdown if they are not in a code block.
3. **The whole article again, with CriticMarkup** (`{~~old~>new~~}`,
   `{>>reason<<}`). Pro: the context is complete, so no ambiguity. Con: the
   LLM writes 6,000+ words again, and can change text outside the markup with
   no sign. The tool must diff the full text to find such changes.
4. **The whole revised article, no markup; the tool diffs it.** Pro: the
   simplest for the LLM. Con: no reasons; every unmarked change is a
   suggestion, also an accidental one.
5. **A unified diff with line numbers.** Con: LLMs often give wrong line
   numbers and wrong context lines. The exported text has no stable lines.

**Choice: option 1.** One copy button in the chat copies the whole block.
The tool can check each item exactly (valid JSON; `find` found once) and
report each fault, so the user can paste the faults back to the LLM. It keeps
a reason for each change. Option 2 is the fallback if the pilot (step 2,
below) shows that Gemini breaks the JSON.

**After the pilot, the user chose option 1** (2026-11-25). Gemini did not
break the JSON, and JSON gave more alternatives (Results, below). So the
project has no blocks format, its prompt or its parser.

**Matching rules.** The tool compares text after it changes each run of white
space to one space, and each curly quote to a straight one. It searches only
the narration comments. A match must be unique in all the narration. The tool
reports a `find` that it cannot find, or that it finds more than once. A
`find` in a title or a figure is not in the narration: the tool reports it,
and the user makes that change by hand. In the replacement, the tool changes
curly quotes to straight quotes, as the source has.

## Decision 3: the review tool

The tool shows each suggestion in its place, and lets the user apply it,
dismiss it, or edit the text by hand. Each change goes to `slides.md`.

Options. The sizes are my estimates, not measurements.

1. **A VS Code extension that works on `slides.md`.** It shows each
   suggestion in the file: the old words struck out, the new words after them
   (decorations), and the reason in a comment thread (VS Code's Comments API)
   with "Apply" and "Dismiss" buttons. The Comments panel lists all of them.
   Hand edits are normal editing. After each edit of the document, the
   extension finds each open suggestion again by its `find` text; if the text
   is gone, it marks the suggestion "changed by hand". An apply is one
   edit, so Cmd+Z undoes it. After an apply, the extension wraps the
   paragraph at 80 columns. About 500 to 800 lines of TypeScript. Pro: the
   edits go straight to `slides.md`, with git, search, and undo; it works on
   macOS, Windows and Linux; it also works in Cursor (I did not test this).
   Con: it looks like VS Code, not like a native app; the VS Code API is
   one more thing to learn and keep up to date.
2. **Apply all, then review in VS Code's diff.** A script applies every
   suggestion to `slides.md`. The user reverts the ones they do not want in
   the Source Control diff ("Revert Block"), and edits by hand. About 200
   lines: it is the core of option 1. Pro: almost no UI code. Con: the reasons
   are not shown; changes on near lines join into one block, so to revert one
   of them is slow; a rewrap makes a one-word change look like a paragraph
   change.
3. **A local web app.** A Node server serves a page that shows the article,
   with suggestions in it, as Google Docs does; it writes `slides.md`. About
   1,500 lines or more. Pro: the best view of the article as a reader sees
   it. Con: hand editing in the page must map each edit back to the source,
   and that is the hard part; it duplicates an editor.
4. **A native app** (Tauri, Electron, or SwiftUI). Option 3 in a window, or a
   Mac-only app. Con: option 3's costs plus packaging. Only SwiftUI looks
   native, and only on macOS.
5. **Google Docs.** The Docs API cannot create suggestions ("Work with
   suggestions", Google's API docs; a developer preview may change this). But
   when Google Docs converts an uploaded `.docx`, Word's tracked changes
   become suggestions (Google's help, since 2014). So a script can write a
   `.docx` with tracked changes and comments, and the user uploads it. Pro:
   Google Docs' review UI, with no UI code. Con: the way back is the problem.
   The user must export the reviewed document, and a script must diff it with
   the original and map each change into `slides.md`. Markdown does not
   survive the round trip as written (`_italic_`, tables, links), so the diff
   shows false changes. Comments on import are less reliable than tracked
   changes (reports in Google's forums). Word or Pages have the same way-back
   problem.
6. **A Typora, Emacs or other editor mod.** I do not know of a plugin API
   for Typora. Emacs can do this (ediff, overlays), but the user does not
   work in Emacs.

**Choice: option 1, built on the core of option 2.** The core (parse,
check, match, apply, wrap) is plain TypeScript with no VS Code in it, and has
its tests. Its command-line form is option 2, and is usable on day one. The
extension is a thin layer on the core. Ranked: 1, 2, 5, 3, 4, 6. Option 1 is
first because the edits are in the real file, in the editor the user already
uses. Option 5 has the best review UI, but its way back is lossy.

## The steps

1. **Set up the project.** In the repository `slidev/tools/main`, make the
   project (`package.json`, `tsconfig.json` with the strict options,
   ESLint with `strictTypeChecked`, Prettier, `node:test`), an `AGENTS.md`
   and a `docs/` (what the tool does, the format, how to install the
   extension).
2. **Write the prompt and the check, and run a pilot.** Write the prompt
   (`prompts/`): the reviewer's role, what to look for, and the rules of each
   format, with an example. Write `check`: it reads a reply and `slides.md`,
   and gives a count of each kind of suggestion (found once, change by hand,
   not found, found more than once, overlap, not read). The user pastes the
   prompt and the watches article into Gemini twice: once with format 1 and
   once with format 2. Measure, for each: does the reply parse; what part of
   the items has a `find` that matches once. Choose the format by these
   numbers.
3. **Write the rest of the core and its command line.** `apply` applies all
   the suggestions (option 2). Tests: two suggestions in one paragraph, and
   the rewrap. A test that applies no suggestion leaves `slides.md`
   byte-identical.
4. **Write the VS Code extension.** A command reads the suggestions from the
   clipboard and shows them in the open `slides.md`. Keep each suggestion's
   state (open, applied, dismissed, changed by hand) in the extension's
   workspace state, so that it survives a restart of VS Code. Install it from
   a `.vsix` file. Check one thing first: whether VS Code's extension host
   runs a `.ts` file directly, or the extension needs a build step.
5. **Test on the watches talk.** Review one part of the article end to end.
   Then run the talk's validation (`uv run ../tools/validate.py --quick`),
   which is enough for a change to the narration's prose only.

## Results

- **The matcher's ceiling** ([`ceiling/`](ceiling/README.md)): if the LLM
  quotes each sentence of the watches article exactly, the matcher finds 317
  of 320 once. One is in the narration two times. Two are subtitles, from the
  frontmatter: "change by hand". To get there, the matcher reads a `\` at the
  end of a line as white space, and the prompt tells the LLM not to quote the
  article's bold labels. Before these two changes, 26 sentences were not
  found.
- **Pilot run 1, JSON, the Hairspring section** ([`pilot/`](pilot/README.md)):
  8 of 8 suggestions found once; 6 good, 1 right problem with a poor fix, 1
  weak. The user's notes asked for "at least one alternative", and the format
  could hold only one. So both formats now hold a list of alternatives, and
  the pilot runs JSON again, with the same notes, before it runs blocks.
- **Pilot runs 2 and 3, all of Part 1** (JSON, then blocks; new notes):
  both parse with no fault. JSON: 9 edits, 18 alternatives, 9 found once,
  but nothing for the first four sections. Blocks: 19 edits, 21
  alternatives, 18 found once (1 quoted the `[Figure:` mark; the prompts now
  forbid it), in every section. Both runs used a weaker model than run 1,
  with lower thinking. The Hairspring section got 8 suggestions in run 1 and
  0 or 1 in these runs, but the scope and the model both changed, so the
  data does not show which one caused the drop.

- **Step 3, `apply`, on real data** ([`apply/`](apply/README.md)): the 9
  edits of run 2 change 18 lines and remove 19, all in the narration; no new
  line is longer than 80 characters; the talk's narration parser gives the
  same parts and blocks before and after.

- **Step 4, the VS Code extension** (`docs/extension.md`): VS Code 1.148's
  extension host (Node 24.22, Electron 43) loads a `.ts` ES module and its
  `.ts` imports, so the extension has no build step. The test: a throwaway
  extension, `--extensionTestsPath`, in a VS Code with its own user data
  (its socket path must have at most 104 characters, so not in the
  scratchpad). `pnpm test:vscode` runs the extension's tests the same way,
  in about 3 seconds. `vsce package` works without `@vscode/vsce-sign`'s
  install script.

## The user's answers

- The tool is in a new git repository for tools that all Slidev projects
  use: `slidev/tools/main` (the main checkout, as `stem/main` is). The tool
  is its sub-project `review-editor/`.
- The user changes titles (`articleTitle`) by hand. So the tool needs no map
  from the article text back to `slides.md`. It reports a suggestion for a
  title as "not in the narration".
