# Public-writing in review prompts

- `PLAN.md`: the request, comparison, ranked options and checks.
- `input/criteria.md`: the criteria before this change.
- `input/public-writing.md`: the user's skill at the time of the comparison.

The new prompt keeps the article first, includes the skill's body, then
gives the JSON format and author's notes. The skill now supplies all writing
guidance. The project supplies the review protocol.

Validation on 2026-11-29: `pnpm validate` passed the format, type and lint
checks, all 43 Node tests, and the VS Code tests. A separate prompt with
the installed skill included its body intact, removed its metadata, and
kept the article, guidance, format and notes in order. Review quality has
not been measured with a new web-chat reply.
