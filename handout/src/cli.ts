// The command `slidev-handout`, run in a talk's directory
// (../docs/handout.md, "Make a handout").

import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { makeHandout } from "./pdf.ts";

const USAGE = "usage: slidev-handout [--part N] [--out FILE | --check]";

interface Command {
  readonly part: number | null;
  /** The PDF to write, or `null`: only check the handout. */
  readonly out: string | null;
}

/** The command that `args` gives, or `null` if they are wrong. */
export function parseCommand(args: readonly string[]): Command | null {
  let values: { part?: string; out?: string; check?: boolean };
  try {
    ({ values } = parseArgs({
      args: [...args],
      options: {
        part: { type: "string" },
        out: { type: "string" },
        check: { type: "boolean" },
      },
    }));
  } catch {
    return null;
  }
  const part = values.part === undefined ? null : Number(values.part);
  if (part !== null && (!Number.isInteger(part) || part < 1)) return null;
  if (values.check === true) {
    return values.out === undefined ? { part, out: null } : null;
  }
  const name = part === null ? "handout" : `handout-part-${String(part)}`;
  return { part, out: values.out ?? `${name}.pdf` };
}

/** Runs the command with `args`. Returns the exit status: 0, 1 if the
 *  handout has a problem, or 2 after a usage error. */
export async function main(args: readonly string[]): Promise<number> {
  const command = parseCommand(args);
  if (command === null) {
    console.error(USAGE);
    return 2;
  }
  const root = process.cwd();
  if (!existsSync(join(root, "slides.md"))) {
    console.error(`no slides.md in ${root}: run this in a talk's directory`);
    return 2;
  }
  const { part, out } = command;
  try {
    const handout = await makeHandout({ root, part, print: out !== null });
    if (out !== null && handout.pdf !== null) await writeFile(out, handout.pdf);
    const pages = `${String(handout.pages)} ${handout.pages === 1 ? "page" : "pages"}`;
    console.log(
      out === null ? `the handout is good: ${pages}` : `${out}: ${pages}`,
    );
    if (handout.withoutText.length > 0) {
      const numbers = handout.withoutText.map((slide) => String(slide.no));
      console.log(`slides with no handout text: ${numbers.join(", ")}`);
    }
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
