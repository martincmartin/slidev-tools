# One formatter for all the talks

The user's request, on 2026-12-25: format on save did not run on the survey
deck's handout text and speaker notes in VS Code. Where does it live, and can
the Bogleheads and STEM talks share it?

## What was there

- VS Code formats on save from `.vscode/settings.json` in the folder that it
  opens. The watches talk had one. The survey talk had none.
- The wrap of the notes and the handout text was in stem,
  `tools/prettier-slidev.ts`. The survey deck used `prettier-plugin-slidev`
  only, which leaves comments as they are.
- The check for `*` in math had five copies: stem, the survey talk,
  `calibration`, and `handout/` and `review-editor/` here.

## Options

1. **A package here, installed at a fixed commit**, as the handout tool is. One
   copy to change, and a talk changes only when it moves. Chosen.
2. A copy in each repository. No new package, but it was already how five copies
   came to be.
3. The settings in VS Code's user settings. One place, but it would turn on
   format on save in every project on the computer, and only there.

`.vscode/settings.json` stays a copy in each talk: VS Code cannot read it from a
package.

## What changed from stem's code

- One plugin has both parsers and the deck's printer, so a config names it once.
  An override's `plugins` replace the top-level list, so stem had to name three
  plugins in two places.
- An empty speaker note stays. The survey deck had a handout comment before an
  empty note: a first format dropped the note, and a second made the handout
  text the speaker note.

## Checks

- 24 versions of the watches deck, from its git history, at print widths of 80
  and 57: the same bytes as stem's own code gives, 48 of 48.
- All of stem, with its copies removed and this plugin in their place:
  `prettier --check` passes at the root and in the watches talk.
- The survey deck: only spaces and line breaks change, and a second format
  changes nothing.
- In VS Code's own Node (24.22.3), from another directory, with the plugin found
  as prettier-vscode 12.4 finds it: the same bytes as `prettier` gives.

## Not done yet

- Move `calibration`, `handout/` and `review-editor/` to its check for math.
