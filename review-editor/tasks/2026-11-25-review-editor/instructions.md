# A Review Editor

I want an LLM (currently Gemini 4 Neon) to review the text of an article/narration, and prepose changes.  And I'd like a tool where I can then see the proposed changes, apply or dismiss them, and also edit the text by hand.  Of course, the changes should be reflected in `slides.md`.

I don't want to have to pay extra for this, e.g. pay per token for an API.  So it has to work with the Google AI Pro plan.

Currently, we have a target, `pnpm article:text` which generates the text of the article, which I can then upload to the Gemini web interface, and editing `slides.md` is manual.

It turns out, I can't use `agy` CLI for this, so I have to manually enter it into the web interface and copy out the results.  Scripting the web interface is out of scope for now, might consider it in a follow on.

Presumably the LLM (Gemini for now, perhaps a different one later) will need some prompt to generate its output in some format.  Could this be a skill?  Should it be a skill?

What format should the LLM use when communicating its suggested edits?

Its edits could be to a single word (which would need it to communicate some context as to which instance of that word if it appears more than once), a phrase, a sentence fragment, a sentence or two, all the way up to a paragraph.  Basically any substring of the original where it suggests an improved wording.

For example, we could create a GUI (would be great if it could be cross platform looking like a native app on Windows, Linux and MacOS, however I'll use it on MacOS and have no plans to use it anywhere else for the foreseeable future.)  Also, Google Docs has an interface like this, is there an API or upload format to import not just some text, but also comments and suggested edits?  The possibility is to take the Gemini output, convert it into that upload format (XML?) and then manually upload it to Google Docs.

Another option is a mod for an existing editor like Typora, Visual Studio or Emacs, or some other editor/IDE.