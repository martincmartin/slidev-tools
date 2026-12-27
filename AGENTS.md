# Slidev tools

Tools for all the Slidev projects in `~/Develop/slidev`. The rules in
`../../AGENTS.md` (`~/Develop/slidev/AGENTS.md`) also apply here.

Each directory here is a separate project, with its own `package.json`,
`pnpm-workspace.yaml`, lockfile, `AGENTS.md` and `docs/`. Run `pnpm install`
and its validation in the project's directory.

## Projects: read before you act

Before you change or run a project, read its `AGENTS.md`:

- `cspell/`: the spelling rules of the talks, a cspell config that they install
  from GitHub.
- `handout/`: the handout of a talk, a Slidev addon and a command that the
  talks install from GitHub.
- `prettier/`: the Prettier plugin of the talks, which they install from GitHub:
  it formats a deck, its speaker notes and its handout text.
- `review-editor/`: an LLM's review of a talk's article or handout, and the tools that
  apply the review to `slides.md`.
