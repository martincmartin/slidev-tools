# Apply on real data: the pilot's run 2

**What it tests:** `apply` on the watches talk, with the reply of the
pilot's run 2 (`../pilot/reply-2-json.txt`, 9 edits).

**Inputs:** `../pilot/article.md` and `../pilot/slides.md`, and `code/`, a
copy of the review editor's `src/` on 2026-11-25.

**Run**, in `code/`'s parent:

```bash
cp ../pilot/slides.md slides-applied.md
node code/apply.ts --article ../pilot/article.md --slides slides-applied.md --write ../pilot/reply-2-json.txt
git diff --no-index ../pilot/slides.md slides-applied.md > run-2.diff
```

`parsecheck.ts` parses each narration, before and after, with the talk's own
parser, and compares the kinds of the blocks in each part. It imports
`stem/main/watches/addons/narration/narration.ts`, which needs the talk's
packages, so run it in `stem/main/watches` (commit `cd68289f`):
`node <this directory>/parsecheck.ts <before> <after>`.

**Result:**

- 9 edits made; 18 lines added and 19 removed (`run-2.diff`), all in the
  narration.
- No new line is longer than 80 characters.
- The 28 narrations give the same parts and blocks before and after.
- Before `[click]` lines could start a run, two paragraphs that start with
  `[click]` were not wrapped again, and one line had 148 characters.
