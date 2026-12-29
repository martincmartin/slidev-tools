# The handout

**Covers:** the handout text and its markers, which slides and clicks get a
page, the command, the live page, on the dev server and as static files, a
page's layout, and how the PDF is made.
**Read before** you change a talk's handout text or its handout keys, or a file
in `src/`, `setup/` or `views/`. **Tasks:**
[`../tasks/2026-12-25-shared-handout/`](../tasks/2026-12-25-shared-handout/PLAN.md)
(why the tool is shared, and what differs from the watches talk's tool, which it
comes from).

## The handout text

The text is for readers, not for the room. A talk's own rules say who writes it.
It is an HTML comment, `<!-- handout ... -->`, **before** the slide's speaker
notes: Slidev takes a slide's last comment as its notes. The tool fails if the
handout comment is the last.

- **`[click]` markers split it into parts**, as in the notes: a part is said
  from its click on. `[click:2]` is two clicks. A bracket that starts with
  `click` but is not a marker, such as `[click 2]`, is an error. A part need not
  exist for every click.
- **A part is Markdown.** `--` is an en dash, and quotes are smart, as in a
  slide. A link works in the PDF.
- **A `> [!credit]` block is a photo's caption.** The page shows it small, in a
  row between the slide and the text, the first caption at the left. Put an
  empty line between two blocks.
- **A `[visual: …]` marker describes what the slide shows from its click on**,
  such as `[visual: The wheel spins freely.]`, for a reader who cannot see the
  slide: a talk's own text export can use it (`visuals` in `src/text.ts`). The
  page does not show it, because it has the slide. The words have no `[` or `]`.
  A bracket that starts with `visual` but is not a marker or a link, such as
  `[visual]`, is an error.
- **An empty comment is the same as none:** the box under the slide is empty.
  The command lists the slides in the handout that have no text.
- **A public build of the talk holds the text**, as it holds the speaker notes:
  Slidev keeps a slide's comments in the page's code.

## Which slides and clicks get a page

These are keys in a slide's frontmatter. The headmatter's `defaults` sets one
for the whole talk.

- **`handoutHidden: true`** leaves the slide out, such as a backup slide after
  the end.
- **`handoutPages`** says which clicks get a page:
  - `each`: every click. This is what a talk with no such key gets.
  - `last`: one page, at the slide's last click.
  - A list, such as `[4, 6]`: a page for clicks 0 to 4, and one for 5 and 6. The
    last in the list must be the slide's last click: the tool fails if not.

  A page shows the slide at its click, and stands for each click since the page
  before it. So use `last` or a list only where the clicks add to the slide: if
  a click removes or changes something, a reader does not see what was there.

- **`handoutReplaces`** clears the text where a click changes the slide rather
  than adds to it:
  - `true`: a page shows only its newest parts.
  - A list, such as `[8]`: the text clears at click 8, and adds up before it and
    after it. Such a click must be the first of its page: the tool fails if not,
    because the page would lose its earlier text.

**A page shows the slide's parts up to its click.** Those of the page's own
clicks are in ink, and the earlier ones are muted. A page whose clicks have no
part keeps the last part in ink.

**On a page of more than one click, the slide's `<html>` has the class
`handout-merged`** (`MERGED_CLASS`). If the talk's style dims the earlier text
of a slide, turn that off under this class.

## Make a handout

In the talk's directory:

```bash
slidev-handout                  # writes handout.pdf
slidev-handout --out talk.pdf
slidev-handout --part 3         # writes handout-part-3.pdf
slidev-handout --check          # finds each problem, and writes nothing
```

Part N is from part N's section slide (`layout: section`) to the slide before
the next section. Part 1 starts at the first slide, so the cover is in it.

The command fails, with a line for each problem, if text, a caption or a
description comes after a slide's last click, if `handoutPages` or
`handoutReplaces` do not fit the slide's clicks, if a component throws an error,
or if the deck asks another host for something. A text that does not parse stops
it at the first such slide. The live page lists them all.

**If the handout must show something in another way**, such as a still for a
film, the talk can test `import.meta.env.VITE_HANDOUT_BUILD === "1"`
(`BUILD_VARIABLE`). A check of the talk's own, such as for private photos, goes
before the command in the talk's `package.json`.

## The live page

The dev server prints the page's URL when it starts, under Slidev's own list
(`setup/vite-plugins.ts`). `/handout/27?clicks=3` shows slide 27 at click 3 above its
text, as a page of the PDF shows them. A save of the text shows at once. The PDF
is the handout: this page is for writing it, with no wait.

- **The slide is the live deck**, in an iframe. The deck's keys step it. On a
  touch screen, a swipe does, on the slide or beside it. The
  page's address follows the deck, so a reload comes back to the same click. A
  new address in the same tab moves the deck.
- **In a small window, as on a phone, the slide and its text are apart.** The
  PDF's page would show its text there at 6 to 8 px. So the text has a box of its
  own, at 15 px: beside the slide if the window is wide, and under it if the
  window is tall (`viewLayout` in `src/view.ts`). The footer is under the text
  only, so a slide beside it can be as tall as the window. A long text scrolls,
  and fades at the box's ends. Each click scrolls to its own part, so that new
  text is never out of sight: the older text goes off the top, and a swipe down
  brings it back. It then stays there until the next click, also when the
  address bar comes back and changes the box's size.
- **A phone can give the page its whole screen.** Where the browser can do it, as
  on Android and on an iPad, the footer has a "Full screen" button. An iPhone's
  browsers can do it for a video only. So on each phone the first swipe up hides
  the address bar: the window scrolls, over nothing, and the page is fixed to it.
  The text does not scroll until then, so that a swipe on a long text does it
  too, unless it has older text off the top. A pull at the top does not load the
  page again. This was checked in Chrome on an Android emulator, and not on an
  iPhone.
- **O chooses a slide** (and `` ` `` and G): each slide of the talk, with what
  the handout has of it. Type a number, or words of the title. Slidev's own
  overview would open in the slide's frame, too small to read.
- **Each problem has a line under the page**, only while there is one: those of
  the slide on the page, then each other slide whose text does not parse. A
  problem with the clicks of another slide does not show: Slidev counts a
  slide's clicks only as it draws the slide.

### The live page as static files

**`buildWeb(root, out, base)` (`src/build.ts`) builds the live page of the talk
in `root` into `out`,** for a web server that serves `out` at `base`, such as
`/talks/watches/`. `base` opens the first slide's page. A talk's own script
calls it. For example, `wordpress/handout-site.ts` in the watches talk puts the
page at an address that only some people have.

- **The server needs no code and no rule.** The slide and the click are in the
  address's hash (`#/handout/27?clicks=3`), so the server sends `index.html`
  only for `base` itself. Not an oversight: with a file for each address
  (`handout/27/index.html`), a host can redirect an address with no last slash
  to `http://`. A browser then blocks the slide's frame as mixed content.
- **`VITE_HANDOUT_BUILD` is `web` in this build,** and not `1`. The slides are
  live, so a talk can play the films that the PDF cannot show.
- **The page is for readers:** O shows the slides with no notes for the author.
- **The build has the whole deck,** with its presenter view and the speaker
  notes.

## The page

- **The slide is on top, and the box for its text is under it**, as wide as the
  slide and 60% as tall (`COLUMN_SHARE` in `src/page.ts`), so it is 37.5% of the
  page. The box is the same size on every page, also on a slide with no text, in
  each talk: a page that changes its size from slide to slide is hard to flip
  through. Only a text that does not fit makes its own page taller, so no text
  is cut. The page is 8.5 in wide: a viewer's 100%
  then shows a whole page in a laptop's window.
- **The slide's size is the deck's** (`canvasWidth`, `aspectRatio`), with its
  height rounded up as Slidev rounds it.
- **The column is a `.slidev-layout`**, so it has the talk's paper, ink and
  type. Its muted text, line and links take the talk's `--palette-muted`,
  `--palette-border` and `--palette-accent`, if it has them, and else a mix of
  the ink (`pageStyle` in `src/page.ts`).

## How it works

`src/pdf.ts`:

1. **It builds the deck** (`src/build.ts`) into a temporary directory, with
   `VITE_HANDOUT_BUILD=1` and the talk's own Slidev. In this build,
   `setup/preparser.ts` puts each slide's text in its frontmatter, and
   `setup/main.ts` puts a description of the talk on the window
   (`src/deck.ts`). So the tool reads the talk as Slidev does, imported slides
   and `defaults` included, and does not parse `slides.md`. A talk's own
   script can make the same build with `buildDeck`, and step it with `window.__handout__.go(slide, click)`.
2. **It goes to each slide** and reads its last click. It waits until the
   slide's content is in the page: before that, Slidev counts no clicks, and the
   handout would lose pages with no error.
3. **It prints each page** in Chromium: an iframe of the page that
   `slidev export --per-slide` prints (`/N?print=clicks&clicks=C`), above the
   column. Six tabs print at once (`PRINTERS`). On the watches talk's part 1,
   more than six was no faster.
4. **It joins the pages** with pdf-lib, and keeps one copy of each stream that
   they share (`src/dedupe.ts`): fonts, colour profiles and images.

**The command is JavaScript (`bin/`), and it loads the TypeScript with jiti.**
Not an oversight: Node does not run TypeScript that is in `node_modules`, where
a talk has this package.

**Chromium is the talk's own** (`talkPlaywright` in `src/browser.ts`), not this
package's: while a talk links to a working copy, this package's Playwright is
another version, whose browser may not be there.

**What the tool uses of Slidev is not all public API:** `slideWidth`,
`slideHeight`, `configs`, `window.__slidev__` (Slidev's on the dev server,
`setup/main.ts`'s in the web build) and the `print=clicks` and `embedded`
queries. After an upgrade of Slidev, run `pnpm test` here.
