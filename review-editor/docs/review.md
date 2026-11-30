# A review of a talk's article

**Covers:** the review prompt, its writing skill and the reply format.
It also covers command-line checks and edits, text wrapping and quote
matching in `slides.md`.
**Read before** you change writing guidance, suggest article text, check
or apply a reply, or change the prompts (`prompts/`), the format, quote
matching (`src/match.ts`) or edits (`src/apply.ts`).
**Tasks:**

- [`tasks/2026-11-25-review-editor/`](../tasks/2026-11-25-review-editor/PLAN.md):
  the options for the prompt, the format and the review tool, and the data.
- [`tasks/2026-11-29-public-writing/`](../tasks/2026-11-29-public-writing/PLAN.md):
  the source of writing guidance, and its overlap with the earlier criteria.

The review is in a web chat, not through an API, so it costs nothing more
than the chat's plan. This project holds the review protocol. The
public-writing skill holds the writing guidance. The generator includes
both in each message, so the chat needs no saved instructions.

## The prompt

The steps of a review are in [`../README.md`](../README.md), "Review an
article".

`prompt.ts` prints the message from the files in `prompts/` and the
public-writing skill. `BEFORE` and `AFTER` in `prompt.ts` give the prompt
files' order:

1. `intro.md`: the task, and how to read the article.
2. The article, from a file or from standard input, between `<article>` tags.
3. The public-writing skill's body, without its YAML metadata: what to
   look for and how to write suggested alternatives.
4. `format.md`: the rules of the reply's format.
5. `notes.md`: the lead-in to your notes. It says that the notes override
   the instructions above them.

The prompt files and the skill hold what is true of every review. Your
notes hold what is true of this review, such as its focus. Type them at the
end of the message before you send it.

**The article comes before the instructions, and your notes last.** Google's
and Anthropic's prompt guides both advise that, for a long document, the
instructions come after it. A model also uses what is at the start and the
end of a long input better than what is in the middle. So only the frame
that it needs to read the article comes before it.

## Writing guidance

Before you change writing guidance or suggest article text, read the
`public-writing` skill. It covers clarity, machine-written patterns,
punctuation, narrative, reasoning and voice. The review protocol adds the
article's context, exact-quote rules and reply format.

`WRITING_SKILL` in [`src/prompt.ts`](../src/prompt.ts) gives the default
path in the user's `~/.agents/skills/` installation. The generator reads
the file each time it runs. A web chat cannot read a local path, so the
message includes the skill's text.

For another installation, give its file with `--writing-skill`. For example:

```bash
node src/prompt.ts --writing-skill ~/Develop/agent-house/main/user/skills/public-writing/SKILL.md article.md
```

The option also works when the article comes from standard input. If the
skill cannot be read, the command prints an error and exits with status 2.
It prints no partial prompt.

Apply the skill's guidance to suggested wording. Keep `find` faithful to
the source, including punctuation that the skill would change. The
author's notes at the end of the message can override the writing guidance,
as they can override the other instructions.

## The format

The reply's suggestions are in one JSON array, in one code block.
`prompts/format.md` gives its rules, with an example. Each item is a
suggestion, with:

- `find`: text copied from the article, once in it, in one paragraph.
- `replace`: a list of one or more alternatives, of which the author
  chooses one. Each is the new text for all of `find`. An empty alternative
  deletes `find`. With no `replace`, the suggestion is a comment at `find`.
  The check also takes one string for one alternative.
- `reason`: why, or the comment.

After the code block, the reply can discuss strengths and improvements,
including structure and advice that does not fit a replacement. The
author's notes constrain this feedback too. Read this feedback in the chat.
If the reply has fenced code blocks, the check reads only them. So you can
copy the whole reply, or only its code block.

**JSON, not search/replace blocks.** Not an oversight: in the pilot, both
were equally reliable with a weaker model (no parse faults; all quotes but
one found once), and JSON gave more alternatives, 2 for each edit against
1.1 (the task's `pilot/README.md`, runs 2 and 3).

**A suggestion holds all its alternatives.** Two suggestions on the same text
are a fault, so the LLM cannot give alternatives as separate suggestions.
Not an oversight: the author asks for alternatives in the notes, and a
format with one text for each `find` gave only one (the task's
`pilot/README.md`, run 1).

**The example's edits have 1, 1 and 3 alternatives,** and rule 4 says when
to give more than one: only when the author must choose between them. Not
an oversight: an example with 2 alternatives in each edit gave exactly 2 in
each of the 9 edits of run 2 (the task's `pilot/README.md`). A model copies
each pattern of an example, so the count must vary in the example too.
With this example, run 4 gave 1 alternative to 4 edits and 2 to 3.

## Check a reply

In the talk's directory:

```bash
node ~/Develop/slidev/tools/main/review-editor/src/check.ts --article article.md --slides slides.md reply.txt
```

It gives a count of each kind of suggestion, then a line for each one that
cannot be applied as it is:

- **found once in the narration:** it can be applied.
- **in the article, not in the narration:** for example a title or a
  subtitle. Make the change by hand.
- **not found in the article:** the LLM did not copy `find` exactly.
- **found more than once in the narration:** `find` needs more context.
- **an edit on the same text as an earlier edit:** two edits cannot both
  apply.
- **not read:** the item is not a suggestion, or the reply is not valid.

The exit status is 0 if each suggestion can be applied or made by hand, 1 if
not, and 2 after a usage error or if a file cannot be read. A file that
cannot be read gives one line that names it, with no stack trace (`readText`
and `runTool` in `src/files.ts`); `prompt.ts` does the same.

## Apply a reply

In the talk's directory, with `slides.md` committed, so that git shows each
change:

```bash
node ~/Develop/slidev/tools/main/review-editor/src/apply.ts --article article.md --slides slides.md --write reply.txt
```

It makes each edit that the check finds once in the narration, with the
edit's first alternative, and writes `slides.md`. Without `--write`, it
prints the new `slides.md` instead. It prints the check's report, then the
other alternatives of each edit, so that you can use one of them by hand.
Review the changes in VS Code's Source Control diff, and revert the ones
that you do not want. To see and choose each suggestion in the editor
instead, use the VS Code extension ([`extension.md`](extension.md)). A
comment, or an edit that the check cannot apply, does not change
`slides.md`. The exit status is the check's.

**The new text** goes into the source with one space for each run of white
space, a blank line for each paragraph break, the line's `>` marks after each
break, and straight quotes (`sourceText` in `src/apply.ts`).

**A changed paragraph is wrapped again** at 80 columns (`NARRATION_WIDTH`),
because Prettier does not wrap the text of a comment. A paragraph here is a
run of prose lines with the same marks at their start (`rewrap`):

- These lines do not change: a blank line, and a line that starts with a
  marker (`[figure …]`, `[nofigure]`, `[!aside]`), a table row, a heading, a
  list item, code, or `<!--` or `-->`, or that ends with a hard break.
- A `[click]` line can start a run, but no line joins it from above: a
  `[click]` splits the narration into parts.
- A word that would start a list, a heading or a quote at the start of a
  line (`-`, `1.`, `#`, `>`) stays at the end of the line before.
- In a wrapped paragraph, two spaces between sentences become one.

So a review changes only the paragraphs that it edits. With no edit to make,
`slides.md` stays the same, byte for byte.

## How a quote is found

The check searches only the narration comments of `slides.md`
(`<!-- narration … -->`, the house's convention in
`stem/main/watches/docs/article.md`, "Write the narration"). A quote does not
cross from one comment to the next. The check searches all of the narration,
also when the LLM saw only one part of the article. So a quote that is unique
in that part, but also occurs in another part, is "found more than once".
Make that suggestion by hand. On the watches article, a phrase that is unique
in Part 1 also occurs in Part 2 for 8% of the phrases of 2 words, and about 1%
of those of 4 words or more. The pilot's quotes had a median of 11 words or
more, but each run's notes said "go sentence by sentence". Notes on single
words ("big words that are used only once") can give much shorter quotes, and
so more clashes. If clashes become a problem, a fix that needs no scope is to
show such a suggestion at each place, for the author to choose. Before it compares, the check
normalizes the quote and the narration:

- Each run of white space is one space. So a quote matches across the hand
  wraps of the narration.
- A `\` at the end of a line (a Markdown hard break) is white space. The
  article's pull quotes have one at each line.
- The `>` marks of a quote at the start of a line are white space. So a
  quote in an aside matches with or without its marks.
- Each curly quote is a straight quote.

The article adds text that is not in the narration: the titles and
subtitles, the bold labels ("**Aside: …**", "**Caption, step 1:**",
"**Credit:**"), the `[Figure:` mark (the narration writes `[figure 3:`), and
a figure's steps and controls. A figure's alt text is in the narration. The
prompt tells the LLM not to put a label or the `[Figure:` mark in `find`. A
quote of other added text is "in the article, not in the narration".
