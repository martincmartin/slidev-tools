// The input files of the command-line tools.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/** An input that a tool cannot use, such as a file that it cannot read. A tool
 *  prints its message, with no stack trace: the user gave a wrong path or
 *  name, and the code is not at fault. */
export class InputError extends Error {
  override readonly name = "InputError";
}

/** The text of a file. Throws an `InputError` that names the file if it
 *  cannot be read. */
export async function readText(path: string | URL): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    const shown = path instanceof URL ? fileURLToPath(path) : path;
    const reason =
      error instanceof Error && "code" in error && error.code === "ENOENT"
        ? "no such file"
        : String(error);
    throw new InputError(`cannot read ${shown}: ${reason}`, { cause: error });
  }
}

/** Runs a tool's `main`. If it throws an `InputError`, prints the message
 *  and sets exit status 2. */
export async function runTool(
  name: string,
  main: () => Promise<void>,
): Promise<void> {
  try {
    await main();
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "InputError") throw error;
    console.error(`${name}: ${error.message}`);
    process.exitCode = 2;
  }
}
