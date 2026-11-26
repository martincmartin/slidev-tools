# The matcher's ceiling on the watches article

**What it measures:** how many of the article's sentences the matcher finds
once in the narration of `slides.md`, if the LLM quotes them exactly. That is
the best rate that a reply can get.

**Inputs:** copies made on 2026-11-25 from `stem/main` at commit `cd68289f`:

- `slides.md`: `watches/slides.md`.
- `article.md`: `node watch/article-text.ts` in `watches/`, 5,865 words.
- `match.ts`: the review editor's `src/match.ts` on that day.

**Run:** `node ceiling.ts article.md slides.md`. It splits each paragraph
into sentences, and skips headings, figures, tables and sentences under 20
characters. It removes a paragraph's bold label at its start ("**Aside: …**",
"**Caption, step 1:**", "**Credit:**"), as the prompt tells the LLM to do.

**Result** (`result.txt`): 320 sentences.

- 317 found once.
- 1 found twice: the sentence is in the narration two times.
- 2 not found: the two subtitle lines, which come from the frontmatter. The
  check reports them as "change by hand".

Before the matcher read a `\` at the end of a line as white space, and before
the labels were removed, 26 sentences were not found.
