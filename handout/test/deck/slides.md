---
theme: none
addons:
  - "@/../.."
title: Test deck
aspectRatio: 16/10
canvasWidth: 1000
defaults:
  handoutPages: last
---

# Cover

---

# Three clicks, one page

- One
- <span v-click>Two</span>
- <span v-click>Three</span>

<!-- handout
Before the clicks.

[click]

[visual: A second bullet.]

- At the first click.

[click]

- At the _second_ click -- the last.
-->

<!--
speaker notes
-->

---
handoutPages: each
---

# A page for each click

<p v-click>Alpha</p>
<p v-click>Beta</p>

<!-- handout
> [!credit]
> A caption.

Text zero.

[click:2]

Text two.
-->

<!--
speaker notes
-->

---
handoutHidden: true
---

# Not in the handout

<!-- handout

-->

<!--
speaker notes
-->

---
layout: section
---

# Second part

<!-- handout

-->

<!--
speaker notes
-->

---
handoutPages: [1, 3]
handoutReplaces: [2]
---

# Pages from a list

<p v-click="[1, 2]">Red</p>
<p v-click="2">Green</p>
<p v-click="3">Blue</p>

<!-- handout
Old text.

[click:2]

New text.
-->

<!--
speaker notes
-->
