// `node src/prompt.ts article|handout [--part N | [--section TITLE]
// [--through TITLE]]`, in a talk's directory: puts the message for a web
// chat's review on the clipboard (README.md, "Review an article or a
// handout"; docs/review.md, "The prompt"). The talk's own command exports the
// text. Exit status 2 after a usage error, or if a file cannot be read or the
// talk's command fails.

import { execFile, execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs, promisify } from "node:util";
import { InputError, readText, runTool } from "./files.ts";
import { READER_TEXTS } from "./match.ts";
import type { ReaderText } from "./match.ts";

const PROMPTS = new URL("../prompts/", import.meta.url);
const WRITING_SKILL = join(
  homedir(),
  ".agents",
  "skills",
  "public-writing",
  "SKILL.md",
);

/** How a review of a text is asked for. */
interface ReviewKind {
  /** The options of the talk's `<text>:text` command. */
  readonly exportOptions: readonly string[];
  /** The prompt files before the text, in order. */
  readonly before: readonly string[];
  /** Those after the text and the writing skill's guidance. What comes later
   *  can override the guidance. */
  readonly after: readonly string[];
}

const KINDS: Readonly<Record<ReaderText, ReviewKind>> = {
  article: {
    exportOptions: [],
    before: ["article.md"],
    after: ["format.md", "notes.md"],
  },
  handout: {
    // each click by itself, as the live handout shows it
    exportOptions: ["--live"],
    before: ["handout.md"],
    after: ["handout-standard.md", "format.md", "notes.md"],
  },
};

/** The message: the parts before the text, the text called `name` in its
 *  tags, and the parts after it. It ends with a blank line, so that the
 *  author's notes, typed after a paste, start a paragraph of their own. */
export function message(
  name: ReaderText,
  before: readonly string[],
  markdown: string,
  after: readonly string[],
): string {
  const parts = [
    ...before,
    `## The ${name}\n\n<${name}>\n${markdown.trim()}\n</${name}>`,
    ...after,
  ];
  return `${parts.map((part) => part.trim()).join("\n\n")}\n\n`;
}

/** The text called `name` of the talk in the working directory, from its
 *  `<name>:text` script with `options`. `node --run`, not `pnpm`: pnpm can
 *  write lines of its own to standard output. If the script fails, throws an
 *  `InputError` with what it wrote to standard error: else that is only a
 *  build's progress. */
async function exported(
  name: ReaderText,
  options: readonly string[],
): Promise<string> {
  const script = `${name}:text`;
  try {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      ["--run", script, "--", ...options],
      { maxBuffer: Infinity },
    );
    return stdout;
  } catch (error) {
    const stderr =
      error instanceof Error && "stderr" in error ? String(error.stderr) : "";
    throw new InputError(`${script}: ${stderr.trim() || String(error)}`, {
      cause: error,
    });
  }
}

/** The message for a review of the text called `name`, whose Markdown is
 *  `markdown`, with the guidance of the writing skill in `skillPath`. */
async function reviewMessage(
  name: ReaderText,
  markdown: string,
  skillPath: string,
): Promise<string> {
  const read = (names: readonly string[]) =>
    Promise.all(names.map((file) => readText(new URL(file, PROMPTS))));
  const [before, skill, after] = await Promise.all([
    read(KINDS[name].before),
    readText(skillPath),
    read(KINDS[name].after),
  ]);
  // Include the skill's body, without the harness's YAML metadata.
  const guidance = skill.replace(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u, "");
  return message(name, before, markdown, [guidance, ...after]);
}

const USAGE = `usage: node src/prompt.ts article|handout [--part N | [--section TITLE] [--through TITLE]]
                          [--stdout] [--writing-skill FILE]`;

/** The options that go to the talk's command, as it takes them. */
const EXTRACT_OPTIONS = ["part", "section", "through"] as const;

/** What the arguments ask for, or `null` if they are wrong. */
function request(argv: readonly string[]) {
  try {
    const { positionals, values } = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        part: { type: "string" },
        section: { type: "string" },
        through: { type: "string" },
        stdout: { type: "boolean" },
        "writing-skill": { type: "string" },
      },
    });
    const name = READER_TEXTS.find((known) => known === positionals[0]);
    if (name === undefined || positionals.length !== 1) return null;
    const extract = EXTRACT_OPTIONS.flatMap((option) => {
      const value = values[option];
      return value === undefined ? [] : [`--${option}=${value}`];
    });
    return {
      name,
      extract,
      stdout: values.stdout === true,
      skillPath: values["writing-skill"] ?? WRITING_SKILL,
    };
  } catch {
    // an unknown option, or an option without its value
    return null;
  }
}

if (import.meta.main) {
  const asked = request(process.argv.slice(2));
  if (asked === null) {
    console.error(USAGE);
    process.exitCode = 2;
  } else {
    const { name, extract, stdout, skillPath } = asked;
    await runTool("prompt", async () => {
      const markdown = await exported(name, [
        ...KINDS[name].exportOptions,
        ...extract,
      ]);
      const text = await reviewMessage(name, markdown, skillPath);
      if (stdout) {
        process.stdout.write(text);
        return;
      }
      execFileSync("pbcopy", {
        input: text,
        // pbcopy reads its input in the locale's encoding
        env: { ...process.env, LC_ALL: "en_US.UTF-8" },
      });
      console.log(
        `The message for a review of the ${name} is on the clipboard. Paste it in a new chat, and type your notes at its end.`,
      );
    });
  }
}
