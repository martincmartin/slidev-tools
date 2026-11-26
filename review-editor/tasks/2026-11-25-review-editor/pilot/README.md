# Pilot: the two reply formats with Gemini

**Inputs:** `article.md` and `slides.md`, copied on 2026-11-25 from
`stem/main/watches` (commit `cd68289f`). The message is
`node src/prompt.ts --format <format> article.md`, with the user's notes
typed into the message (`notes-<format>.txt` or `notes-2-3.txt`). In the web
chat, with no Gem. Model: run 1, Gemini 4 Neon; runs 2 and 3, a weaker
Gemini model with lower thinking, the same for both (the user chose it to
save tokens; its name is not recorded).

## Run 1: JSON, the Hairspring section

Notes: `notes-json.txt`. Reply: `reply-json.txt` (the code block only). The
prompt of this run had one `replace` text for each `find`. After this run,
both formats got a list of alternatives, so the later runs have a different
prompt.

**Check** (`node src/check.ts --article article.md --slides slides.md
reply-json.txt`): 8 items, 8 edits; 8 found once in the narration; exit
status 0. Gemini kept to the Hairspring section, and to the format.

**Quality**, by the claims in each reason, checked against the article:

1. "In 1675, Christiaan": good. The article's other years have the comma
   ("In 1714," "In 1730,").
2. "held still" to "held in place": good. The Mainspring section says
   "held in place".
3. "swings once every two seconds": a real catch. The article says later that
   the watch ticks once a second; the new text says "one second each way".
   The new text repeats "back and forth" from the sentence before it.
4. "does not stop at straight": good.
5. "Take hold of the slider under the next picture": good, shorter.
6. `"Bend" becomes "wind"`: a real problem ("wind" can be read as the
   breeze), but the new text ("the coiled rest shape") is clumsy.
7. "swings" to "oscillates": weak. Its reason is wrong: the article itself
   says that the board swings ("Why does a spring swing?", and the figure's
   alt text).
8. "This one move" to "This back-and-forth motion": good.

So: 6 good (one with a small fault), 1 right problem with a poor fix, 1 weak.

**A gap in the format:** the notes ask for "at least one alternative". The
format has one `replace` for each `find`, and its rule 6 forbids two
suggestions on the same text. So Gemini gave one alternative for each.

**The sample is small.** 8 of 8 found once gives a 95% lower bound of 69% on
the rate: the exact binomial bound, $p$ with $p^8 = 0.05$, so
$p = 0.05^{1/8} \approx 0.69$.

## Runs 2 and 3: JSON, then blocks, all of Part 1

Notes: `notes-2-3.txt` (Part 1, not the Hairspring section). Prompt: with a
list of alternatives. Replies: `reply-2-json.txt`, `reply-3-blocks.txt`. Each
run was in a new chat. Part 1 is lines 1 to 349 of `article.md`: 2,885 words,
147 sentences of 20 characters or more.

**Check:**

- Run 2, JSON: 9 edits with 18 alternatives; 9 found once.
- Run 3, blocks: 19 edits with 21 alternatives; 18 found once. 1 starts with
  the article's `[Figure:` mark, which the source writes `[figure:`. So it is
  "change by hand", but its alt text is in the narration.

Both replies parse with no fault.

**Coverage** (`node coverage.ts article.md reply-2-json.txt
reply-3-blocks.txt`, with copies of the code in `code/`: the line of each
suggestion in `article.md`):

- Run 2, JSON: lines 149 to 301. Nothing for the first four sections (the
  introduction, Hairspring, Balance Wheel, Escapement: lines 1 to 146).
- Run 3, blocks: lines 9 to 313, in every section.

On the Hairspring section, run 1 gave 8 suggestions; runs 2 and 3 gave 0
and 1 (the figure). Runs 2 and 3 differ from run 1 in two ways, the scope
and the model, so this does not show which one caused the drop.

**Quality**, by the claims in each reason, checked against the article:

- Run 2, JSON: 8 good, 1 open to doubt (#1 makes the conversational "Before
  we go on, something that trips people up…" into a full sentence). Each
  edit has 2 alternatives. The second is often the better one (#5:
  "drives", not "pushes").
- Run 3, blocks: 16 good, 2 neutral (#3, the figure; #10), 1 weak (#8 drops
  "a jewel", the point of the sentence). The checked claims are true:
  "big wheel" occurs once and "big gear" 7 times; "everyday" occurs in the
  paragraph before; the Mainspring figure calls the holder a "stud".
  Only 2 edits have 2 alternatives.
- 7 edits are in both runs (for example "sixty ticks bring", the commas of
  "which pushes", "stud").

**Other differences:** in run 3, the FIND and new texts keep the article's
line breaks. In run 2, each text is one line. The check ignores line breaks,
so both match.

**What the data can and cannot show:** one run of each format, so a
difference can be chance. The notes ask for "at least one alternative", and
both runs did that. JSON gave more: 2 for each edit, against 1.1 for blocks.
Runs 2 and 3 had the same model, so the formats can be compared, but one
run of each cannot separate the format from chance. Coverage is worse in
run 2. The quality and coverage are those of the weaker model; with Gemini 4
Neon they can be different.

## Run 4: JSON, all of Part 1, with the new example (2026-11-26)

Run 2 gave exactly 2 alternatives in each of its 9 edits, as each edit of
the prompt's example had. So rule 4 of `format.md` now says when to give more
than one, and the example's edits have 1, 1 and 3 alternatives. Prompts:
`prompts-4/`. Message: `node watch/article-text.ts | node src/prompt.ts`
(the article is the same as `article.md`, byte for byte). The plan was the
notes and the model of run 2 (`notes-2-3.txt`), in a new chat. Reply:
`reply-4-json.txt`.

**Check:** 8 items, 7 edits with 10 alternatives, 1 comment; 8 found once in
the narration; exit status 0.

**Alternatives:** 4 edits have 1, 3 have 2. In run 2: 9 of 9 had 2. Each
mechanical fix has 1: "sixty ticks bring" (agreement), "anymore", "backward".
Of the 3 with 2:

- #6, "a lot of teeth which": a real choice. The second adds only the comma;
  the first also changes "have a lot of" to "need many". The reason says so.
- #1, "Before we go on, …": "consider something" or "here is something". A
  small choice of tone; the reason does not say how they differ.
- #8, "Unlike the 60:1": "a 60:1 reduction, a 12:1 gear ratio" or "the 60:1
  ratio, a 12:1 gear". These land the same, so by rule 4 one is enough.

**Coverage** (`node coverage.ts article.md reply-2-json.txt
reply-4-json.txt`): lines 106 to 297. Nothing for the introduction, the
Hairspring and the Balance Wheel (lines 1 to 101). 5 of the 8 are at the
same lines as suggestions of run 2.

**Quality**, by the claims in each reason, checked against the article:
5 good (#2, #5, #6, #7, #8), 1 open to doubt (#1, as in run 2), and:

- #3, a comment: "A second hand" (line 106) is the first mention of a second
  hand, and no text before it joins the balance wheel to a hand. A fair
  point.
- #4, "any more" to "anymore": half its evidence is wrong. The article has
  "center" 14 times, but "color" 0 times. The prompt says to keep the
  article's spelling.
- #7, "backwards" to "backward": true, the Hour Hand section has "backward"
  (line 301).

**What the data can and cannot show:** one run. Rule 4 and the example are
not the only changes since run 2: other parts of `review.md` and `format.md`
changed too, and they were not reverted for this run. The task has no copy
of run 2's prompts, so these changes are not known in full. This run is
evidence on the number of alternatives only. The count is no longer fixed
by the example: 1 for mechanical fixes, 2 for 3 of 7 edits, and none with 3,
although the example has one with 3. 1 of the 3 edits with 2 alternatives
did not need the second. The model is the weaker one, so the coverage is
again poor.

2026-11-26: the user said that the weaker model of runs 2 to 4 was Gemini
Hydrogen, with low thinking, and that run 4 used the notes and the model of
run 2.

## Run 5: JSON, Part 1 only, Gemini 4 Neon (2026-11-26)

Model: Gemini 4 Neon, with high thinking. Prompts: `prompts-5/`: the article
first, then what to look for, the format, and the lead-in to the notes.
Message: `node watch/article-text.ts --part 1 | node src/prompt.ts`, so the
article was Part 1 only (`article-part-1.md`: lines 1 to 348 of
`article.md`), with the talk at commit `cd68289f`. Notes: `notes-5.txt`,
typed at the end. They are those of run 2 without "Please review Part 1
only". Reply: `reply-5-json.txt`, the JSON only.

Run 5 differs from runs 2 and 4 in four ways: the model, the order of the
message, the part only, and the notes. So it does not show which of them
caused the differences below.

**Check** (`node src/check.ts --article article.md --slides slides.md
reply-5-json.txt`): 41 items, 41 edits with 72 alternatives, no comment; 41
found once in the narration; exit status 0. The quotes have 5 to 34 words
and marks, with a median of 11. The edits are in the order of the article.

**Coverage** (`node coverage.ts article.md reply-2-json.txt reply-4-json.txt
reply-5-json.txt`): lines 9 to 332, in each section of Part 1. Run 2 had
nothing before line 149, and run 4 nothing before line 106. On the
Hairspring section (lines 24 to 63), run 5 has 3 edits, and run 1 (Gemini
4 Neon, notes on that section only) had 8. 2 of them are in both runs:
"Take hold of the slider" and "This one move".

**Alternatives:** 10 edits have 1, and 31 have 2. None has 3, although the
example has one with 3. Each reason with 2 says how they differ ("the first
…, while the second …"), as rule 4 asks. Some of the choices are small
("track" or "handle", #8; "advance" or "step forward", #22). The notes ask
for "at least one alternative", so this run cannot show whether the count
comes from the example, the notes or the model.

**Quality**, a sample of the claims in the reasons, checked against the
article:

- True: #41, the caption "a pair of gears totaling 12:1" (line 332)
  disagrees with the text's two pairs, 3:1 and 4:1 (line 308): an error in
  the article. #33, "The block is gone" (line 275) comes before the first
  mention of the block (line 279). #38, "(_arbor_)" is defined three times
  (lines 239, 269, 300). #16, "staff" (line 128) is not defined. #19, the
  table's heading is "A full turn". #4, the introduction says "3D figures".
- Weak: #2, "a simpler introduction and primer" is no better. #24, "60 times
  wider than its pinion" is wrong: the ratio is that of the teeth, not of
  the width.

The other edits were not checked one by one.
