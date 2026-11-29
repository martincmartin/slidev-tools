# Review editor

An LLM in a web chat (now Gemini, on the Google AI Pro plan) reviews the
narration of a Slidev talk: the article that `watch/article-text.ts` makes
from `slides.md`. Then you see each suggestion in `slides.md` in VS Code,
and apply it, dismiss it, or edit the text by hand. There is no API, so a
review costs nothing more than the chat's plan.

## Install, once

```bash
cd ~/Develop/slidev/tools/main/review-editor
pnpm install
pnpm extension:install
```

The prompt generator also needs the `public-writing` skill. Its location
and the option for another location are in
[`docs/review.md`](docs/review.md), "Writing guidance".

`pnpm extension:install` installs the VS Code extension. Run it again after
each change to the extension ([`docs/extension.md`](docs/extension.md),
"Install").

## Review an article

1. **Copy the message for the chat.** In the talk's directory:

   ```bash
   node watch/article-text.ts --part 1 | node ~/Develop/slidev/tools/main/review-editor/src/prompt.ts | pbcopy
   ```

   `--part 1` gives Part 1 only. To review a different part, change the
   number. For the whole article, leave out `--part 1`. Give only the part
   that you review: the other parts make the message longer, and push the
   part that you want further from the instructions.

   The clipboard now holds the message: the article, the public-writing
   guidance, the reply format, and a lead-in to your notes. Use
   `node watch/article-text.ts`, not `pnpm article:text`: pnpm can write its
   own lines to standard output first, and they go into the message.

2. **Ask for the review.** Open a new chat, paste, and type your notes for
   this review at the end of the message: for example, "Go sentence by
   sentence, and give at least one alternative for each awkward phrase."
   Send it.

3. **Copy the reply,** with the copy button under the whole reply, or the
   one on its code block.

4. **Load it.** In VS Code, open the talk's `slides.md`, and run **Review:
   Load Suggestions from Clipboard** (the Command Palette, or the clipboard
   button of the **Review** view: the speech bubble with a check in the
   activity bar).

5. **Work through the suggestions.** Above each one: a button for each
   alternative, and **Dismiss**. Point at its text for its reason and all its
   alternatives. The Review view lists them all, also the ones to change by
   hand (a title, for example). Edit the text by hand at any time; Cmd+Z
   undoes an apply. What you see, and how a review is kept:
   [`docs/extension.md`](docs/extension.md).

6. **Save `slides.md`,** and check and commit the talk as usual.

### Without the extension

Save the reply, then check it, or apply all its edits at once and review
them in VS Code's Source Control diff. In the talk's directory, with
`slides.md` committed:

```bash
pbpaste > reply.txt
node watch/article-text.ts > article.md
node ~/Develop/slidev/tools/main/review-editor/src/check.ts --article article.md --slides slides.md reply.txt
node ~/Develop/slidev/tools/main/review-editor/src/apply.ts --article article.md --slides slides.md --write reply.txt
```

`apply.ts` uses the first alternative of each edit, and prints the others
([`docs/review.md`](docs/review.md), "Check a reply" and "Apply a reply").
Delete `reply.txt` and `article.md` after: they are not part of the talk.

## Docs

- [`docs/review.md`](docs/review.md): the prompt, its writing skill and the
  reply's format; the check and `apply.ts`; quote matching and text wrapping.
- [`docs/extension.md`](docs/extension.md): the VS Code extension.
- [`AGENTS.md`](AGENTS.md): for an agent that changes this project.
