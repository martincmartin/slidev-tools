# A review editor

An LLM in a web chat reviews a talk's article; a tool applies each
suggestion to `slides.md`, or lets the user dismiss it or edit by hand.

- `instructions.md`: the user's request.
- `PLAN.md`: the options, the data, and the choices.
- `ceiling/`: the matcher's best rate on the watches article, with its
  inputs.
- `pilot/`: the test of the two reply formats with Gemini, and of the
  number of alternatives (run 4), and the new message with Gemini 4 Neon
  (run 5).
- `apply/`: `apply` on the watches talk, with the reply of the pilot's run 2.

2026-11-26: `prompts/format.md` changed after run 2, which gave exactly 2
alternatives in each edit, as the example did. Rule 4 now says when to give
more than one, and the example's edits have 1, 1 and 3. The task has no copy
of the prompts of runs 1 to 3. Run 4 tested the change, with a copy of its
prompts (`pilot/README.md`, `pilot/prompts-4/`).

2026-11-26: the message changed order after run 4. Only the task and how to
read the article (`prompts/intro.md`) come before the article. What to look
for (`criteria.md`, which was part of `review.md`), the format, and a lead-in
to the author's notes (`notes.md`) come after it. The notes, which the
author typed at the end of the first paragraph, now go at the end.

2026-11-29: the prompt generator now includes the installed public-writing
skill's body in place of `prompts/criteria.md`. The comparison and choice
are in [the public-writing task](../2026-11-29-public-writing/PLAN.md).

2026-11-30: the end of `prompts/format.md` now invites broader feedback on
strengths and improvements, including structure and advice outside JSON
replacements. The author's notes constrain this feedback too.

2026-12-08: the CLI and extension now match quotes in `<!-- article … -->`
comments, following the deck's current convention.

2026-12-27: a review can also be of a talk's handout. The matcher, the
extension and the commands search the comments of the reviewed text only. The
handout has its own prompt, because the article's prompt gave wrong advice for
it (`docs/review.md`, "The prompt"). `pnpm article:review` and
`pnpm handout:review` in the talk replace the pipeline of
`watch/article-text.ts`, `src/prompt.ts` and `pbcopy`. `prompts/intro.md` is
now `prompts/article.md`.
