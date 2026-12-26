# One spelling config for all the talks

On 2026-12-26, two repositories checked spelling with cspell, each with its own
rules: `bogleheads/survey2026` had 37 British words, and `stem` had 212 words,
which held those 37, and seven patterns for a deck's code and markup.

## What to share

- **The language and the words: yes.** American spelling is a rule for all the
  talks (`~/Develop/slidev/AGENTS.md`, "Spelling").
- **The patterns: yes, but each talk chooses.** The watches deck needs all of
  them. The survey deck needs only the one for styles, and `deck-tags` would hide
  labels that it checks now (`:ends="['Foundational', 'Advanced']"`).
- **The frontmatter pattern: no.** It lists the keys that show in the watches
  talk (`history`, `articleTitle`), so it stays there.

## Options

1. **A config package in this repository (chosen).** The talks get it as they get
   the handout tool and the Prettier plugin: from GitHub, at a fixed commit.
2. **A copy in each repository.** No package, but the copies had already
   differed on the day that the second one was made.
3. **An import by path** (`~/Develop/slidev/tools/main/cspell`). No install, but
   it works only on one computer.

How the word list was made, and the check of the patterns on every version of the
watches deck: `stem`, `tasks/2026-12-26-spelling-with-cspell-only/`.

## Check of the change

With each word of a deck made unknown, cspell reports the same words with the old
and the new config: 798 in the survey deck, and the same in the watches deck.
