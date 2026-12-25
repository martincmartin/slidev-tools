# Prettier plugin

The Prettier plugin of the Slidev talks, which install it from GitHub. The rules
in `../AGENTS.md` also apply here.

## Read before you act

Before you…

- add the plugin to a talk, link a talk to a working copy, or set up format on
  save: `README.md`.
- change a file in `src/`, or an option: `docs/format.md`, and the
  `slidev-practices` and `typescript-practices` skills.

## Work in this project

- `index.js` loads the `.ts` files with jiti, with no build.
- The validation is `pnpm validate`: Prettier's check, with this plugin, the
  types, the lint and the tests. Run it before each commit.
- Before you commit a change, format a real deck twice with it. The first result
  has the same text as the deck, and the second changes nothing.
