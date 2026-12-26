# slidev-cspell

The spelling rules that [Slidev](https://sli.dev) talks share, as a
[cspell](https://cspell.org) config: US English, the British spellings and
likely typos that cspell accepts, and patterns for the parts of a deck that do
not show. What each rule does and why: [`docs/spelling.md`](docs/spelling.md).

## Add it to a talk

1. Install it, with cspell, at a fixed commit of this repository:

   ```bash
   pnpm add -D cspell "github:martincmartin/slidev-tools#<commit>&path:/cspell"
   ```

2. Import it in the talk's `cspell.json`, and name the files that hold text that
   people see:

   ```json
   {
     "version": "0.2",
     "import": ["slidev-cspell/cspell.json"],
     "files": ["slides.md"],
     "ignoreRegExpList": ["deck-styles", "deck-scripts"],
     "words": []
   }
   ```

   `words` holds the talk's own correct words that cspell does not know, such as
   names. `ignoreRegExpList` names the patterns that the talk needs.

3. Add the script `"check:spelling": "cspell --no-progress"` to its
   `package.json`, and run it in the talk's validation.

## Change it with a talk beside it

In the talk, `pnpm link <path to this folder>`, and `pnpm unlink slidev-cspell`
after.
