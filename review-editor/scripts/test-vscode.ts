// `pnpm test:vscode`: runs the extension's tests (extension/test/suite.ts)
// in a VS Code of its own: its own user data, no other extensions, and an
// empty folder (docs/extension.md, "Test the extension"). It opens a VS Code
// window while it runs. Set VSCODE_BINARY to use another VS Code than the
// one in /Applications. The exit status is VS Code's: 0 if the tests pass.

import { spawn } from "node:child_process";
import { access, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CODE =
  process.env["VSCODE_BINARY"] ??
  "/Applications/Visual Studio Code.app/Contents/MacOS/Code";

const PROJECT = fileURLToPath(new URL("..", import.meta.url));

/** Runs VS Code with the tests, and gives its exit status. */
async function runTests(home: string): Promise<number> {
  const folder = join(home, "w");
  await mkdir(folder);
  const args = [
    // a short path: a macOS socket path has at most 104 characters, and
    // VS Code puts its socket in the user data directory
    `--user-data-dir=${join(home, "u")}`,
    `--extensions-dir=${join(home, "x")}`,
    "--disable-extensions",
    "--disable-workspace-trust",
    `--extensionDevelopmentPath=${PROJECT}`,
    `--extensionTestsPath=${join(PROJECT, "extension", "test", "suite.ts")}`,
    folder,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(CODE, args, { stdio: "inherit" });
    child.on("error", reject);
    child.on("exit", (code) => {
      resolve(code ?? 1);
    });
  });
}

if (import.meta.main) {
  try {
    await access(CODE);
  } catch (error) {
    throw new Error(`no VS Code at ${CODE}: set VSCODE_BINARY`, {
      cause: error,
    });
  }
  const home = await mkdtemp(join(tmpdir(), "rv-"));
  try {
    process.exitCode = await runTests(home);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}
