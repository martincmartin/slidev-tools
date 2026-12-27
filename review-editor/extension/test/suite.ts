// The extension's tests, in a real VS Code: `pnpm test:vscode` runs them
// (scripts/test-vscode.ts). VS Code calls `run`; a test fails if it
// throws.

import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as vscode from "vscode";
import type { ReviewEditorApi } from "../extension.ts";

const SLIDES = [
  "---",
  "title: Clock",
  "---",
  "",
  "# The Clock",
  "",
  "<!-- article",
  "The clock on the wall stopped at noon, and nobody knew why. The clock was",
  "old.",
  "-->",
  "",
].join("\n");

const REPLY = [
  "Here are my suggestions:",
  "",
  "```json",
  JSON.stringify([
    {
      find: "stopped at noon",
      replace: ["stopped at midday", "stopped at twelve o'clock sharp"],
      reason: "Plainer.",
    },
    { find: "nobody knew why", reason: "Say why." },
    { find: "The Clock", replace: ["A Clock"], reason: "A title." },
  ]),
  "```",
].join("\n");

/** A deck whose article and handout share a sentence. */
const BOTH = [
  "<!-- article",
  "The clock stopped. Nobody knew why.",
  "-->",
  "",
  "<!-- handout",
  "The clock stopped.",
  "",
  "[click] The cat did it.",
  "-->",
  "",
].join("\n");

const HANDOUT_REPLY = JSON.stringify([
  { find: "The clock stopped.", replace: ["It stopped."], reason: "Shorter." },
  { find: "The cat did it.", reason: "Which cat?" },
]);

/** Waits until `ready` is true, for at most two seconds. */
async function until(ready: () => boolean): Promise<void> {
  for (let tries = 0; tries < 40 && !ready(); tries += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension<ReviewEditorApi>(
    "local.review-editor",
  );
  assert.ok(extension, "the extension is installed");
  const api = await extension.activate();
  const directory = await mkdtemp(join(tmpdir(), "review-editor-"));
  try {
    const path = join(directory, "slides.md");
    await writeFile(path, SLIDES);
    const document = await vscode.workspace.openTextDocument(path);
    await vscode.window.showTextDocument(document);

    // the reply as an argument: the clipboard is the user's
    await vscode.commands.executeCommand("reviewEditor.load", REPLY);
    const review = api.review(document.uri);
    assert.ok(review, "the reply is loaded");
    const [edit, comment, title] = review.suggestions;
    assert.ok(edit?.kind === "edit" && comment && title);
    const places = review.places(document.getText());
    assert.deepEqual(
      review.suggestions.map((suggestion) => places.get(suggestion)?.kind),
      ["once", "once", "missing"],
    );

    // VS Code makes these commands for the activity bar's container and its
    // view; each throws "command not found" if they do not exist
    await vscode.commands.executeCommand(
      "workbench.view.extension.reviewEditor",
    );
    await vscode.commands.executeCommand("reviewEditor.suggestions.focus");
    await vscode.window.showTextDocument(document);

    const lenses = await vscode.commands.executeCommand<vscode.CodeLens[]>(
      "vscode.executeCodeLensProvider",
      document.uri,
    );
    const titles = lenses.map((lens) => lens.command?.title ?? "");
    assert.ok(
      titles.some((text) => text.includes("#1.2")),
      titles.join(" | "),
    );
    assert.ok(titles.some((text) => text.includes("Say why.")));
    assert.equal(titles.filter((text) => text.includes("Dismiss")).length, 2);

    const noon = document.getText().indexOf("noon");
    const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
      "vscode.executeHoverProvider",
      document.uri,
      document.positionAt(noon),
    );
    const hoverText = hovers
      .flatMap((hover) => hover.contents)
      .map((content) =>
        content instanceof vscode.MarkdownString ? content.value : "",
      )
      .join("\n");
    // a space, not `&nbsp;`, so that a long line wraps between words
    assert.doesNotMatch(hoverText, /&nbsp;/);
    assert.match(hoverText, /Plainer\./);
    assert.match(hoverText, /Original: stopped at noon/);
    assert.match(hoverText, /twelve o'clock sharp/);

    const ref = { uri: document.uri.toString(), number: 1 };
    await vscode.commands.executeCommand("reviewEditor.apply", ref, 1);
    assert.equal(
      document.getText(),
      SLIDES.replace(
        "stopped at noon, and nobody knew why. The clock was\nold.",
        "stopped at twelve o'clock sharp, and nobody knew why. The\nclock was old.",
      ),
    );
    assert.equal(review.status(edit), "applied");

    // an undo, as a change that puts the old text back: the `undo` command
    // acts only on a focused editor, and the test's window has no focus when
    // it opens behind other windows or while the screen is locked
    const undo = new vscode.WorkspaceEdit();
    const all = new vscode.Range(
      document.positionAt(0),
      document.positionAt(document.getText().length),
    );
    undo.replace(document.uri, all, SLIDES);
    assert.ok(await vscode.workspace.applyEdit(undo));
    await until(() => review.status(edit) === "open");
    assert.equal(document.getText(), SLIDES);
    assert.equal(review.status(edit), "open", "an undo opens the edit again");

    const commentRef = { uri: document.uri.toString(), number: 2 };
    await vscode.commands.executeCommand("reviewEditor.dismiss", commentRef);
    assert.equal(review.status(comment), "dismissed");
    await vscode.commands.executeCommand("reviewEditor.reopen", commentRef);
    assert.equal(review.status(comment), "open");

    await vscode.commands.executeCommand("reviewEditor.clear");
    assert.equal(api.review(document.uri), undefined);
    await vscode.commands.executeCommand(
      "workbench.action.revertAndCloseActiveEditor",
    );

    // a review of the handout: its edit does not change the article's copy
    const bothPath = join(directory, "both.md");
    await writeFile(bothPath, BOTH);
    const both = await vscode.workspace.openTextDocument(bothPath);
    await vscode.window.showTextDocument(both);
    await vscode.commands.executeCommand("reviewEditor.load", HANDOUT_REPLY);
    assert.equal(api.review(both.uri)?.text, "handout");
    await vscode.commands.executeCommand(
      "reviewEditor.apply",
      { uri: both.uri.toString(), number: 1 },
      0,
    );
    assert.equal(
      both.getText(),
      BOTH.replace("handout\nThe clock stopped.", "handout\nIt stopped."),
    );
    await vscode.commands.executeCommand("reviewEditor.clear");
    await vscode.commands.executeCommand(
      "workbench.action.revertAndCloseActiveEditor",
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
