# Handout

A handout of a Slidev talk: a PDF, and a live page to write it. A Slidev addon
and a command, which the talks install from GitHub. The rules in `../AGENTS.md`
also apply here.

## Read before you act

Before you…

- add the tool to a talk, link a talk to a working copy, or move a talk to
  another version: `README.md`.
- change a file in `src/`, `setup/` or `views/`, or a setting: `docs/handout.md`,
  and the `slidev-practices` and `typescript-practices` skills.

## Work in this project

- Node, jiti and Vite run the `.ts` files as they are, with no build.
- After you edit a file, run `pnpm format`. Prettier leaves the test decks'
  `slides.md` alone: it would break their frontmatter.
- The validation is `pnpm validate`: Prettier's check, the types, the lint, and
  the tests, which make handouts of the decks in `test/` in Chromium. Run it
  before each commit.
- Nothing here is specific to one talk. What one talk needs goes in that talk.
- A change reaches a talk only when the talk moves to a newer commit. If a
  setting changes its meaning, say so in the commit's message.
- Before you test in a copy of a talk, give the copy its own `node_modules` with
  `pnpm install`. Do not link it to the talk's: `pnpm exec` in the copy installs
  again through the link, and breaks the talk's.
