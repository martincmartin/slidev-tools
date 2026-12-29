# Handout

A handout of a Slidev talk, for people who did not see it or who want to
remember it: a PDF with each slide on top, and under it the text that you write
for readers. It has two parts:

- **`slidev-handout`**, a command that makes the PDF, or checks it.
- **The live page**, `/handout/<slide>` on the dev server: the slide above its
  text, as you write it. A talk's script can also build it as static files, for
  a web site (`buildWeb`).

It is a Slidev addon, the package `slidev-addon-handout`.
[`docs/handout.md`](docs/handout.md) has each setting, and how it works.

## Add it to a talk

In the talk's directory, with the commit of this repository that you want:

```bash
pnpm add "github:martincmartin/slidev-tools#<commit>&path:/handout"
```

The talk also needs `playwright-chromium`, as `slidev export` does. Then, in the
headmatter of `slides.md`:

```yaml
addons:
  - handout
# One page for each slide, at its last click. Without this, each click gets one.
defaults:
  handoutPages: last
```

And in the talk's `package.json`:

```json
"handout": "slidev-handout --out talk.pdf"
```

A person who gets the talk's repository then needs only `pnpm install`: the
lockfile has the commit and its checksum.

## Write and make a handout

1. Before a slide's speaker notes, write its text:

   ```md
   <!-- handout
   Text for a reader.

   [click]

   - More, from the first click on.
   -->

   <!--
   speaker notes
   -->
   ```

2. Run `pnpm dev`, and open the `handout` URL that it prints.
3. Run `pnpm handout`.

An empty `<!-- handout -->` section, or none, gives a page with an empty box under
the slide.

## Change the tool with a talk beside it

Most of the time you do not need this. To try a change to the tool on a talk
before you publish it, run in the talk's directory:

```bash
pnpm link ~/Develop/slidev/tools/work1/handout   # the talk uses the working copy
pnpm unlink slidev-addon-handout                 # back to the talk's version
```

- Each checkout of a talk links on its own.
- A link changes `pnpm-workspace.yaml` and `pnpm-lock.yaml`, with a path that is
  only on your computer. Do not commit them: unlink first.
- To move a talk to a newer version, push the tool's commit, and run `pnpm add`
  again with it. Only that talk changes.
