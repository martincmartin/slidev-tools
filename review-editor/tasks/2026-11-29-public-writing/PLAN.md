# Use public-writing in review prompts

**Covers:** the source of writing guidance in the web-chat review prompt.
**Read before:** revisiting this choice.
**Input:** the user's request to incorporate the public-writing skill and
check whether it replaces `prompts/criteria.md`.

## Existing rules and new evidence

[`docs/review.md`](../../docs/review.md), "The prompt", puts the article
before the criteria, reply format and author's notes. The notes override
the earlier guidance. Keep that order and priority.

The earlier task's [Decision 1](../2026-11-25-review-editor/PLAN.md) keeps
the prompt in the project because a web chat cannot load local skills.
What is new: public-writing now holds the criteria's clarity and
machine-written-text rules, plus guidance on reasoning, narrative and tone.
The prompt generator can include that guidance in the paste.

The skill also corrects the criteria's deletion test. A sentence can help
the reader through reasoning or an earned reaction without adding a fact.
The review must preserve such sentences.

The saved criteria have 354 words. The skill's body has 1,637 words,
excluding YAML metadata. These counts split text at whitespace. This change
adds 1,283 words to each prompt. It simplifies maintenance, but makes the
message longer because the skill covers more than sentence editing.

## Options, in rank order

1. **Read the installed skill when generating each message.** One source
   holds the writing rules. The web chat receives the full guidance. The
   skill must be installed locally. An optional file argument supports
   other installations and makes a review's input explicit when needed.
2. **Copy the skill into the project.** No external file is needed, but
   the copy can drift. Updating it needs a second change.
3. **Give the web chat only the skill's path.** This adds little text,
   but the chat cannot read that file. It does not meet the requirement.

Choose option 1. Use the installed `~/.agents/skills/public-writing/SKILL.md`
by default. On this machine it links to the source named by the user,
`~/Develop/agent-house/main/user/skills/public-writing/SKILL.md`.
Allow `--writing-skill FILE` for another installation. Report an unreadable
file through the existing command error handler. Do not fall back to stale
criteria.

Remove the skill's YAML metadata from the message. Keep its body intact.
Delete `prompts/criteria.md`. Keep the article frame, exact-quote rules,
JSON format and author's notes in this project. Exact quotations must keep
the original punctuation, even when it breaks the writing guidance.

## Checks

- Check the CLI with a separate skill file, from a different directory.
- Check a missing skill file and the installed default.
- Confirm that metadata is absent and the skill body appears after the
  article, before the format and notes.
- Run `pnpm format` and `pnpm validate`.
- Do not infer review quality from prompt assembly tests. A new web-chat
  review is needed to measure the effect on suggestions.
