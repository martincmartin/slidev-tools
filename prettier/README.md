# slidev-prettier

A Prettier plugin for a [Slidev](https://sli.dev) talk. It formats the deck,
wraps its speaker notes and its handout text, and refuses two mistakes that give
no error: `*` in math, and a code fence that is indented too far. What it does
and why:
[`docs/format.md`](docs/format.md).

## Add it to a talk

1. Install it, with Prettier, at a fixed commit of this repository:

   ```bash
   pnpm add -D prettier "github:martincmartin/slidev-tools#<commit>&path:/prettier"
   ```

2. Name it once in the talk's `.prettierrc.json`, and name the talk's decks. The
   talk's own style (`printWidth`, `semi`) goes beside it:

   ```json
   {
     "plugins": ["slidev-prettier"],
     "overrides": [
       { "files": ["slides.md"], "options": { "parser": "slidev" } }
     ]
   }
   ```

   A deck file that no override names is formatted as ordinary Markdown, which
   breaks its slides' frontmatter with no error.

3. For format on save in VS Code, put this in `.vscode/settings.json` in the
   folder that you open. VS Code reads it from that folder only, so each talk has
   its own copy:

   ```json
   {
     "editor.defaultFormatter": "esbenp.prettier-vscode",
     "editor.formatOnSave": true,
     "[markdown]": { "editor.defaultFormatter": "esbenp.prettier-vscode" }
   }
   ```

The talk needs `@slidev/parser`, which Slidev brings: with
`shamefullyHoist: true`, it is there. Else add it, at the version of the talk's
Slidev.

## Change it with a talk beside it

In the talk, `pnpm link <path to this folder>`, and
`pnpm unlink slidev-prettier` after. VS Code keeps the plugin that it loaded:
after a change here, run "Developer: Reload Window" there.
