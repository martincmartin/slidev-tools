# One handout tool for all the talks

**Started** 2026-12-25. **Asked by the user:** should the Bogleheads talks copy
the handout and the live page of the watches talk (`stem/main/watches`), or merge
them with `pnpm pdf`? Later talks need them too: Safe Withdrawal Rates, and "If
AI is so smart, should I just index?", 45 to 90 minutes each.

## Where the tool lives

1. **Chosen: `slidev-tools`, installed from GitHub at a fixed commit.** One
   version to maintain. A person who gets a talk's repository runs `pnpm
   install`, and has it. A talk that was given does not change when the tool
   does.
2. In each repository, beside its themes: two copies, and the watches one still
   changes.
3. A copy in each talk: a copy for each new talk.

The first talk that uses it is the Bogleheads survey talk, in place of its
`pnpm pdf`.

How a talk gets it: a dependency, not a README that says to clone a second
repository, and not a script that downloads one. pnpm does the download, pins
the commit and checks it.

## What is the same as the watches tool, and what differs

The handout text, its markers, the captions, the keys, the layout and the way a
page prints are the same: `src/` and `views/` come from `watches/handout/` at
stem commit `0a682cea`. The differences, each for a talk that is not watches:

- `handoutPages` also takes `each` and `last`, and `defaults` can set it. The
  survey talk uses one page for each slide.
- A slide with no text prints alone. The watches tool prints an empty column.
- The slide's size comes from the deck. The watches tool refuses a talk that
  sets `aspectRatio`, and the survey talk is 16:10.
- The column's colours have fallbacks, for a talk with other palette names.
- The tool reads the slides and their clicks from the built deck
  (`src/deck.ts`). The watches tool parses `slides.md`, and steps through the
  deck with the right arrow.
- All problems with clicks come in one error.
- A handout comment that Slidev takes as the notes is an error of the tool. In
  watches, a test finds it.
- The check for private photos stays in the watches talk.

## Checks, 2026-12-25

- **Watches, part 1, on an export of stem `0a682cea`:** the watches tool and this
  one gave 40 pages each, with the same sizes and the same title. At 60 dpi, 0
  of the 40 pages differ in any pixel. 14.7 s and 18.9 s, one run each. The only
  change to the talk: its own preparser and routes out, this addon in.
- **Watches, whole talk, `--check`:** 106 pages, with no problem.
- **Survey talk:** 10 pages in 6 s. Against `pnpm pdf` at 1200 px wide, under
  0.12% of the pixels of a page differ, at the edges of shapes.
- **Installed, not linked:** from a git repository with the tool in `handout/`,
  with `pnpm add "git+file://…#<commit>&path:/handout"`. The survey PDF had no
  pixel different from the linked one, and the live page worked.
- **The live page** in Playwright's Chromium, Firefox and WebKit, on Slidev
  53.1.0: steps, a save, a problem and the chooser. Safari itself was not
  tested.

## Not done yet

- Move the watches talk to this tool. Take `handout` out of its own list of
  URLs (`DEV_PAGES` in its `vite.config.ts`): this tool prints it.
