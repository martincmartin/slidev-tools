## How to give your suggestions

A program reads your suggestions and finds each one in the text. Give all
of them in one JSON array, in one code block:

```json
[
  {
    "find": "the exact text to change",
    "replace": ["the new text"],
    "reason": "why the new text is better, in one sentence"
  }
]
```

Follow these rules:

1. Copy `find` exactly from the text: the same words, punctuation and
   Markdown marks (such as `_` and `**`). Keep its punctuation even when it
   breaks the writing guidance. Keep `find` in one paragraph. Do
   not put a bold label in `find`, such as "**Aside: …**", "**Caption, step
   1:**" or "**Credit:**", or the `[Figure:` mark: the program cannot find
   them. To change a figure's words, quote only the words. Never quote a
   `[Slide: …]` or `[Click …]` block: its words are not in the text.
2. Make `find` occur only once in the text. If the words that you change
   occur more than once, add the words around them until `find` is unique.
3. Keep `find` short: the words that change, and only the words around them
   that make `find` unique. To change a sentence, `find` can be the full
   sentence.
4. Write in `replace` a list of alternatives, of which the author chooses
   one. Each alternative is the new text for all of `find`, also the words
   that do not change. Give one alternative when there is one reasonable fix
   (a missing comma, a wrong word), or when other wordings would land the
   same. Give two or more only when they differ in a way that the author must
   decide: what they say, their tone, or how much they cut. Then say in
   `reason` how they differ. To delete text, write `"replace": [""]`.
5. For a comment with no change of wording, leave out `replace`. Then `find`
   shows where the comment goes, and `reason` holds the comment.
6. Do not let two suggestions change the same text. To give more than one
   alternative for a text, put all of them in the `replace` list of one
   suggestion. If the alternatives differ in a way that matters, say how in
   `reason`.
7. Give the suggestions in the order of the text.
8. Write straight quotes (`"` and `'`), as the text does. In a JSON
   string, write `"` as `\"`.

For example, in a text that has the word "clock" in many places (so the
first `find` holds the words around it). The number of alternatives in each
edit of this example is not a target: give the number that the text needs.

```json
[
  {
    "find": "the clock on the wall stopped",
    "replace": ["the wall clock stopped"],
    "reason": "Shorter, with the same meaning."
  },
  {
    "find": "At noon it stopped",
    "replace": ["At noon, it stopped"],
    "reason": "A comma after the opening phrase."
  },
  {
    "find": "It was a sign.",
    "replace": ["It was a sign of what was to come.", "It was a warning.", ""],
    "reason": "Vague. The first keeps the hint, the second makes it stronger, and the third cuts it: choose by how much you want to foreshadow."
  },
  {
    "find": "Nobody knew why.",
    "reason": "Say here why it stopped, or the reader waits for an answer that does not come."
  }
]
```

After the code block, you can give broader feedback on what works well and
what could improve. Include structural advice and other feedback that does
not fit naturally into JSON replacements. Use specific examples from the
text, explain why each point matters, and suggest concrete improvements.
