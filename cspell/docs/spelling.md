# The spelling rules

What the shared `cspell.json` holds, and why. Read it before you add or change a
word or a pattern. Task: `../tasks/2026-12-26-shared-spelling/`.

## What is shared, and what is not

A rule is here if it is true of every talk. What depends on a talk is in the
talk's own `cspell.json`:

- its correct words that cspell does not know, such as names (`words`);
- the files to check (`files`), and the patterns that it uses;
- its own conventions, such as which frontmatter keys show.

## British spellings and typos

cspell's US English dictionary accepts some British spellings ("centre",
"grey") and some typos that are also rare words ("payed"). `flagWords` lists
them, each with its correction (`centre->center`). Before you add a word, check
that cspell accepts it: it reports most of them itself ("colour").

A talk that needs such a word, for example in a name, puts it in `ignoreWords`
in its own `cspell.json`.

## The patterns

`patterns` names the parts of a deck file that do not show. **A pattern does
nothing until a talk names it** in `ignoreRegExpList`. Not an oversight: if a
pattern is on, no talk can turn it off, and some of these can hide text that
people see. For example, `deck-tags` hides a component's attributes, and an
attribute can hold a chart's label. A deck with little markup needs few of them,
and it is safer with fewer.

- If a talk names a pattern that does not exist, cspell gives no error. It then
  checks more text, not less.
- A pattern that is wrong hides text from the check with no error. So
  `../src/spelling.test.ts` tests each one: add a case when you change one.
- `deck-comments` keeps the handout text (`<!-- handout`), the article text
  (`<!-- article`) and the speaker note, which is the last comment of a slide.
