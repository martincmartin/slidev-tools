# What the plugin formats

This doc covers what the plugin does to a deck and to other Markdown, its
option, and what it refuses. Read it before you change `src/`. Task:
`tasks/2026-12-25-shared-formatter/`.

## A deck

- **The deck is read with the talk's own Slidev parser**
  (`src/slidev-parser.ts`). `prettier-plugin-slidev`, which prints the deck,
  brings an old one. It ends a slide at a line of a comment that starts with
  `---`, and takes a line there that starts with three backticks as the start of
  code. The next format then drops text.
- **Three kinds of comment are wrapped** at `printWidth`: a slide's speaker
  notes, its handout text (`<!-- handout … -->`) and its article text
  (`<!-- article … -->`). They are Markdown, so the wrap changes the file, not
  what a reader sees. Other comments stay as they are.
- **A word that is Markdown syntax at the start or the end of a line** (`--`,
  `~~~`, a backslash) stays on the line of the word next to it. So a line can run
  one word past the print width.
- **Code in these comments is not formatted.**
- **A caption or an aside keeps its first line** (`> [!credit]`), and a pull
  quote (`> [!quote]`) keeps every line.
- **An empty speaker note stays.** `prettier-plugin-slidev` drops it. The
  handout text before it would then be the slide's last comment, which Slidev
  takes as the speaker note.
- **The rest of a slide keeps its lines** (`proseWrap: "preserve"`, Prettier's
  default): a wrap there can split a component's markup.

The option `commentProseWrap` is `"always"` (the default) or `"preserve"`, which
keeps the lines of the three comments too.

## Other Markdown

Prettier's own Markdown parser formats it, after the checks for `*` in math and
for a fence that is indented too far (below). The plugin names no language, so
that it does not claim the talk's docs.

## What it refuses

The format fails, and changes nothing, in these cases:

- **`*` in math.** Prettier reads two `*` in one paragraph as emphasis, also in
  `$…$`, and writes `_`. Write `\ast`.
- **A code fence that is indented too far, in a doc.** Markdown reads it as text
  when it is four spaces or more to the right of the text that holds it. A
  reader then sees the backticks, and the text after the code can show as code
  too. With no blank line before the fence, Prettier also joins it to the code.
  In a list item, indent a block 2 spaces more than the `-`, also in `- [ ] `, or
  3 more than the `1.`. Prettier aligns the lines of an item's first paragraph
  with the text after `- [ ] `, so 6 spaces look right there, and are not. A deck
  is not checked: its author sees each slide, and a component's markup can be
  indented by four spaces.
- **A wrap that would change what a reader sees**, because a word at the start
  or the end of a line became Markdown syntax. Rewrite the sentence that the
  message names.
