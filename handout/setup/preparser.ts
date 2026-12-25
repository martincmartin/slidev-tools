// Each slide's handout text (../src/text.ts), into the slide's frontmatter as
// `handoutText` (`TEXT_KEY`): the client reads no comments. On the dev server,
// for the live page, and in a handout's build, for the PDF tool. The talk's
// own build does not need it. The comment stays in the slide's content,
// unchanged, so Slidev's editor writes it back as it was. A slide with no
// handout text gets no key.
import type { PreparserSetup } from "@slidev/types";
import { BUILD_VARIABLE } from "../src/deck.ts";
import { TEXT_KEY, handoutCommentText } from "../src/text.ts";

const setup: PreparserSetup = ({ mode }) =>
  mode === "dev" || process.env[BUILD_VARIABLE] === "1"
    ? [
        {
          name: "handout",
          transformSlide(content, frontmatter: Record<string, unknown>) {
            const text = handoutCommentText(content);
            if (text?.trim()) frontmatter[TEXT_KEY] = text;
            return Promise.resolve(undefined);
          },
        },
      ]
    : [];

export default setup;
