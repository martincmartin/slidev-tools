# Spelling rules

The shared cspell config of the Slidev talks, which install it from GitHub. The
rules in `../AGENTS.md` also apply here.

## Read before you act

Before you…

- add the rules to a talk, or link a talk to a working copy: `README.md`.
- add a word or a pattern, or change one: `docs/spelling.md`.
- change the test in `src/`: the `typescript-practices` skill.

## Work in this project

- `cspell.json` is all that a talk gets. `test/cspell.json` is a talk that uses
  every pattern, for the tests.
- The validation is `pnpm validate`: Prettier's check, the types, the lint and
  the tests. Run it before each commit.
