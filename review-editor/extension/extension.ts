// The review editor in VS Code: it shows an LLM's suggestions in a deck's
// `slides.md`, and applies or dismisses each one (docs/extension.md). The
// logic is in ../src/, with no VS Code in it; this file is the editor's
// side: commands, decorations, code lenses, hovers and the Review view.

import * as vscode from "vscode";
import { applyEdit, minimalChange } from "../src/apply.ts";
import { wordHunks } from "../src/diff.ts";
import { commentSpans, READER_TEXTS, reviewedText } from "../src/match.ts";
import type { Location, Span } from "../src/match.ts";
import { Review } from "../src/review.ts";
import { parseReply } from "../src/suggestions.ts";
import type { Suggestion } from "../src/suggestions.ts";

/** The workspace state's key for the reviews: an object from each
 *  document's URI to its `StoredReview`. */
const STATE_KEY = "reviewEditor.reviews";

const VIEW_ID = "reviewEditor.suggestions";

/** A suggestion as a command's argument: the document's URI and the
 *  suggestion's place in the reply. JSON, so that a hover's command link
 *  can hold it. */
interface Ref {
  readonly uri: string;
  readonly number: number;
}

/** The `Ref` in a command's argument, or `null`. */
function asRef(value: unknown): Ref | null {
  if (typeof value !== "object" || value === null) return null;
  const uri = "uri" in value ? value.uri : undefined;
  const number = "number" in value ? value.number : undefined;
  return typeof uri === "string" && typeof number === "number"
    ? { uri, number }
    : null;
}

/** What the extension gives its tests (extension/test/suite.ts). */
export interface ReviewEditorApi {
  review(uri: vscode.Uri): Review | undefined;
}

/** The first words of a text, on one line. */
function excerpt(text: string, length: number): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > length ? `${line.slice(0, length - 1)}…` : line;
}

/** `text` as Markdown that shows it as it is, for a hover or a tooltip.
 *  Not `MarkdownString.appendText`: it writes each space as `&nbsp;`, so a
 *  long line cannot wrap, and VS Code breaks it inside a word. */
function plainMarkdown(text: string): string {
  return text
    .replace(/[\\`*_{}[\]()#+\-!~<>&|$]/g, "\\$&")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n\n");
}

function rangeOf(document: vscode.TextDocument, span: Span): vscode.Range {
  return new vscode.Range(
    document.positionAt(span.start),
    document.positionAt(span.end),
  );
}

/** A suggestion's status and place, as the Review view shows them. */
function describe(
  review: Review,
  suggestion: Suggestion,
  place: Location | undefined,
): string {
  const status = review.status(suggestion);
  if (status !== "open") return status;
  if (place?.kind === "repeated") {
    return `found ${String(place.count)} times: change by hand`;
  }
  if (place?.kind !== "once")
    return `No match in the ${review.text} comments. Edit by hand.`;
  if (suggestion.kind === "comment") return "comment";
  const count = suggestion.alternatives.length;
  return count === 1 ? "edit" : `edit, ${String(count)} alternatives`;
}

class ReviewEditor implements vscode.Disposable {
  readonly #context: vscode.ExtensionContext;
  readonly #reviews = new Map<string, Review>();
  /** The places of each review's suggestions, for one version of its
   *  document. */
  readonly #places = new Map<
    string,
    { readonly version: number; readonly places: Map<Suggestion, Location> }
  >();
  /** The document that the Review view shows. */
  #shown: string | null = null;
  readonly #changed = new vscode.EventEmitter<void>();
  readonly onDidChange = this.#changed.event;
  readonly #removed = vscode.window.createTextEditorDecorationType({
    textDecoration: "line-through",
    backgroundColor: new vscode.ThemeColor("diffEditor.removedTextBackground"),
  });
  readonly #added = vscode.window.createTextEditorDecorationType({});
  readonly #comment = vscode.window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor("editor.wordHighlightBackground"),
    borderStyle: "none none dotted none",
    borderWidth: "2px",
    borderColor: new vscode.ThemeColor("editorInfo.foreground"),
  });

  constructor(context: vscode.ExtensionContext) {
    this.#context = context;
    const stored: unknown = context.workspaceState.get(STATE_KEY);
    if (typeof stored === "object" && stored !== null) {
      for (const [uri, value] of Object.entries(stored)) {
        const review = Review.restore(value);
        if (review !== null) this.#reviews.set(uri, review);
      }
    }
  }

  dispose(): void {
    this.#changed.dispose();
    this.#removed.dispose();
    this.#added.dispose();
    this.#comment.dispose();
  }

  review(uri: vscode.Uri): Review | undefined {
    return this.#reviews.get(uri.toString());
  }

  /** The document that the Review view shows, and its review. */
  shown(): { document: vscode.TextDocument; review: Review } | null {
    if (this.#shown === null) return null;
    const review = this.#reviews.get(this.#shown);
    const document = vscode.workspace.textDocuments.find(
      (open) => open.uri.toString() === this.#shown,
    );
    return review && document ? { document, review } : null;
  }

  /** Where each suggestion is in `document` now. An applied edit whose
   *  quote is back, as after an undo, opens again here. */
  places(
    document: vscode.TextDocument,
    review: Review,
  ): Map<Suggestion, Location> {
    const key = document.uri.toString();
    const cached = this.#places.get(key);
    if (cached?.version === document.version) return cached.places;
    const places = review.places(document.getText());
    this.#places.set(key, { version: document.version, places });
    if (review.reopenUndone(places)) void this.#save();
    return places;
  }

  /** The document, review and suggestion of a command's argument. */
  #find(value: unknown): {
    document: vscode.TextDocument;
    review: Review;
    suggestion: Suggestion;
  } | null {
    const ref = asRef(value);
    if (ref === null) return null;
    const review = this.#reviews.get(ref.uri);
    const suggestion = review?.byNumber(ref.number);
    const document = vscode.workspace.textDocuments.find(
      (open) => open.uri.toString() === ref.uri,
    );
    return review && suggestion && document
      ? { document, review, suggestion }
      : null;
  }

  ref(document: vscode.TextDocument, suggestion: Suggestion): Ref {
    return { uri: document.uri.toString(), number: suggestion.number };
  }

  async #save(): Promise<void> {
    const stored = Object.fromEntries(
      [...this.#reviews].map(([uri, review]) => [uri, review.stored()]),
    );
    await this.#context.workspaceState.update(STATE_KEY, stored);
  }

  /** Shows the review of the active editor, if it has one, in the Review
   *  view, and draws the suggestions in each visible editor. */
  refresh(): void {
    const active = vscode.window.activeTextEditor?.document.uri.toString();
    if (active !== undefined && this.#reviews.has(active)) this.#shown = active;
    for (const editor of vscode.window.visibleTextEditors) this.#draw(editor);
    this.#changed.fire();
  }

  #draw(editor: vscode.TextEditor): void {
    const review = this.review(editor.document.uri);
    const removed: vscode.Range[] = [];
    const added: vscode.DecorationOptions[] = [];
    const comments: vscode.Range[] = [];
    if (review !== undefined) {
      const text = editor.document.getText();
      const places = this.places(editor.document, review);
      for (const suggestion of review.suggestions) {
        const place = places.get(suggestion);
        if (review.status(suggestion) !== "open" || place?.kind !== "once") {
          continue;
        }
        if (suggestion.kind === "comment") {
          comments.push(rangeOf(editor.document, place.span));
          continue;
        }
        const alternative = suggestion.alternatives[0];
        for (const hunk of wordHunks(text, place.span, alternative)) {
          if (hunk.removed.start < hunk.removed.end) {
            removed.push(rangeOf(editor.document, hunk.removed));
          }
          if (hunk.added === "") continue;
          const end = editor.document.positionAt(hunk.removed.end);
          const space = (shown: boolean): string => (shown ? "0.3em" : "0");
          added.push({
            range: new vscode.Range(end, end),
            renderOptions: {
              after: {
                contentText: hunk.added,
                backgroundColor: new vscode.ThemeColor(
                  "diffEditor.insertedTextBackground",
                ),
                margin: `0 ${space(hunk.spaceAfter)} 0 ${space(hunk.spaceBefore)}`,
              },
            },
          });
        }
      }
    }
    editor.setDecorations(this.#removed, removed);
    editor.setDecorations(this.#added, added);
    editor.setDecorations(this.#comment, comments);
  }

  /** Reads a reply, as the review of the active editor's document: `reply`
   *  if it is a string (the tests give one, so that they do not use the
   *  clipboard that they share with the user), else the clipboard. */
  async load(reply: unknown): Promise<void> {
    const document = vscode.window.activeTextEditor?.document;
    if (document === undefined) {
      void vscode.window.showErrorMessage(
        "Review: open the deck's slides.md first.",
      );
      return;
    }
    if (document.eol === vscode.EndOfLine.CRLF) {
      void vscode.window.showErrorMessage(
        "Review: the file has CRLF line ends; the review editor needs LF.",
      );
      return;
    }
    const slides = document.getText();
    if (READER_TEXTS.every((name) => commentSpans(slides, name).length === 0)) {
      void vscode.window.showErrorMessage(
        "This file has no article or handout comments (<!-- article … -->, <!-- handout … -->).",
      );
      return;
    }
    const content =
      typeof reply === "string" ? reply : await vscode.env.clipboard.readText();
    const { suggestions, faults } = parseReply(content);
    if (suggestions.length === 0) {
      const why = faults[0]?.message ?? "the clipboard is empty";
      void vscode.window.showErrorMessage(
        `Review: no suggestions in the clipboard: ${why}.`,
      );
      return;
    }
    const quotes = suggestions.map((suggestion) => suggestion.find);
    const name =
      reviewedText(slides, quotes) ??
      (await vscode.window.showQuickPick(READER_TEXTS, {
        placeHolder:
          "The article and the handout match the same number of quotes. Which one is this review of?",
      }));
    const text = READER_TEXTS.find((known) => known === name);
    if (text === undefined) return;
    const review = new Review(content, text);
    const key = document.uri.toString();
    const previous = this.#reviews.get(key);
    if (
      previous?.suggestions.some(
        (suggestion) => previous.status(suggestion) === "open",
      ) === true
    ) {
      const answer = await vscode.window.showWarningMessage(
        "Review: this file has a review with open suggestions. Replace it?",
        { modal: true },
        "Replace",
      );
      if (answer !== "Replace") return;
    }
    this.#reviews.set(key, review);
    this.#places.delete(key);
    this.#shown = key;
    await this.#save();
    this.refresh();
    const places = this.places(document, review);
    const placed = review.suggestions.filter(
      (suggestion) => places.get(suggestion)?.kind === "once",
    ).length;
    const notRead =
      review.faults.length > 0
        ? ` ${String(review.faults.length)} items not read.`
        : "";
    void vscode.window.showInformationMessage(
      `Review: ${String(review.suggestions.length)} suggestions, ${String(placed)} found in the ${review.text} comments. The Review view lists them all.${notRead}`,
    );
    await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
  }

  /** Applies an edit with one of its alternatives (an index); with no
   *  index, asks which, if it has more than one. */
  async apply(value: unknown, alternativeValue: unknown): Promise<void> {
    const found = this.#find(value);
    if (found === null) return;
    const { document, review, suggestion } = found;
    if (suggestion.kind !== "edit" || review.status(suggestion) !== "open") {
      return;
    }
    let index = typeof alternativeValue === "number" ? alternativeValue : null;
    if (index === null && suggestion.alternatives.length === 1) index = 0;
    if (index === null) {
      const picked = await vscode.window.showQuickPick(
        suggestion.alternatives.map((alternative, position) => ({
          label: String(position + 1),
          description: alternative,
          position,
        })),
        { placeHolder: `#${String(suggestion.number)}: ${suggestion.reason}` },
      );
      if (picked === undefined) return;
      index = picked.position;
    }
    const alternative = suggestion.alternatives[index];
    const place = this.places(document, review).get(suggestion);
    if (alternative === undefined || place?.kind !== "once") {
      void vscode.window.showWarningMessage(
        `Suggestion #${String(suggestion.number)} needs one match in the ${review.text} comments.`,
      );
      return;
    }
    const text = document.getText();
    const change = minimalChange(
      text,
      applyEdit(text, place.span, alternative),
    );
    const edit = new vscode.WorkspaceEdit();
    edit.replace(document.uri, rangeOf(document, change.span), change.text);
    if (!(await vscode.workspace.applyEdit(edit))) {
      void vscode.window.showErrorMessage(
        `Review: VS Code did not apply #${String(suggestion.number)}.`,
      );
      return;
    }
    review.markApplied(suggestion, index);
    await this.#save();
    this.refresh();
  }

  async dismiss(value: unknown): Promise<void> {
    const found = this.#find(value);
    if (found === null) return;
    found.review.dismiss(found.suggestion);
    await this.#save();
    this.refresh();
  }

  async reopen(value: unknown): Promise<void> {
    const found = this.#find(value);
    if (found === null) return;
    found.review.reopen(found.suggestion);
    await this.#save();
    this.refresh();
  }

  /** Removes the review of the document that the Review view shows. */
  async clear(): Promise<void> {
    if (this.#shown === null) return;
    this.#reviews.delete(this.#shown);
    this.#places.delete(this.#shown);
    this.#shown = null;
    await this.#save();
    this.refresh();
  }

  /** Shows a suggestion's text in its editor, selected. */
  async reveal(value: unknown): Promise<void> {
    const found = this.#find(value);
    if (found === null) return;
    const place = this.places(found.document, found.review).get(
      found.suggestion,
    );
    const editor = await vscode.window.showTextDocument(found.document);
    if (place?.kind !== "once") return;
    const range = rangeOf(found.document, place.span);
    editor.selection = new vscode.Selection(range.start, range.end);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenter);
  }
}

/** The buttons above each open suggestion: one Apply for each alternative,
 *  and Dismiss. */
class Lenses implements vscode.CodeLensProvider {
  readonly #editor: ReviewEditor;
  readonly onDidChangeCodeLenses: vscode.Event<void>;

  constructor(editor: ReviewEditor) {
    this.#editor = editor;
    this.onDidChangeCodeLenses = editor.onDidChange;
  }

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    const review = this.#editor.review(document.uri);
    if (review === undefined) return [];
    const places = this.#editor.places(document, review);
    const lenses: vscode.CodeLens[] = [];
    for (const suggestion of review.suggestions) {
      const place = places.get(suggestion);
      if (review.status(suggestion) !== "open" || place?.kind !== "once") {
        continue;
      }
      const line = document.positionAt(place.span.start).line;
      const range = new vscode.Range(line, 0, line, 0);
      const ref = this.#editor.ref(document, suggestion);
      const number = `#${String(suggestion.number)}`;
      if (suggestion.kind === "edit") {
        const many = suggestion.alternatives.length > 1;
        suggestion.alternatives.forEach((alternative, index) => {
          const title = many
            ? `$(check) ${number}.${String(index + 1)}: ${excerpt(alternative, 40)}`
            : `$(check) Apply ${number}`;
          lenses.push(
            new vscode.CodeLens(range, {
              title,
              tooltip: alternative,
              command: "reviewEditor.apply",
              arguments: [ref, index],
            }),
          );
        });
      } else {
        lenses.push(
          new vscode.CodeLens(range, {
            title: `$(comment) ${number}: ${excerpt(suggestion.reason, 60)}`,
            tooltip: suggestion.reason,
            command: "reviewEditor.reveal",
            arguments: [ref],
          }),
        );
      }
      lenses.push(
        new vscode.CodeLens(range, {
          title: "$(close) Dismiss",
          command: "reviewEditor.dismiss",
          arguments: [ref],
        }),
      );
    }
    return lenses;
  }
}

/** The reason and all the alternatives of a suggestion, when the pointer
 *  is on its text. */
class Hovers implements vscode.HoverProvider {
  readonly #editor: ReviewEditor;

  constructor(editor: ReviewEditor) {
    this.#editor = editor;
  }

  provideHover(
    document: vscode.TextDocument,
    position: vscode.Position,
  ): vscode.Hover | null {
    const review = this.#editor.review(document.uri);
    if (review === undefined) return null;
    const offset = document.offsetAt(position);
    const places = this.#editor.places(document, review);
    const markdown = new vscode.MarkdownString("", true);
    markdown.isTrusted = {
      enabledCommands: ["reviewEditor.apply", "reviewEditor.dismiss"],
    };
    let range: vscode.Range | undefined;
    for (const suggestion of review.suggestions) {
      const place = places.get(suggestion);
      if (
        review.status(suggestion) !== "open" ||
        place?.kind !== "once" ||
        offset < place.span.start ||
        offset > place.span.end
      ) {
        continue;
      }
      range ??= rangeOf(document, place.span);
      const ref = this.#editor.ref(document, suggestion);
      const link = (command: string, args: unknown[]): string =>
        `command:${command}?${encodeURIComponent(JSON.stringify(args))}`;
      markdown.appendMarkdown(
        `**#${String(suggestion.number)}** ${plainMarkdown(suggestion.reason)}\n\n`,
      );
      if (suggestion.kind === "edit") {
        markdown.appendMarkdown(
          `Original: ${plainMarkdown(suggestion.find)}\n\n`,
        );
        suggestion.alternatives.forEach((alternative, index) => {
          markdown.appendMarkdown(
            `[$(check) Apply ${String(index + 1)}](${link("reviewEditor.apply", [ref, index])}): ${plainMarkdown(alternative)}\n\n`,
          );
        });
      }
      markdown.appendMarkdown(
        `[$(close) Dismiss](${link("reviewEditor.dismiss", [ref])})\n\n---\n\n`,
      );
    }
    return range === undefined ? null : new vscode.Hover(markdown, range);
  }
}

/** The Review view: every suggestion of the shown review, with its status
 *  and place. */
class Suggestions implements vscode.TreeDataProvider<Ref> {
  readonly #editor: ReviewEditor;
  readonly onDidChangeTreeData: vscode.Event<void>;

  constructor(editor: ReviewEditor) {
    this.#editor = editor;
    this.onDidChangeTreeData = editor.onDidChange;
  }

  getChildren(element?: Ref): Ref[] {
    const shown = this.#editor.shown();
    if (element !== undefined || shown === null) return [];
    return shown.review.suggestions.map((suggestion) =>
      this.#editor.ref(shown.document, suggestion),
    );
  }

  getTreeItem(ref: Ref): vscode.TreeItem {
    const shown = this.#editor.shown();
    const suggestion = shown?.review.byNumber(ref.number);
    if (shown === null || suggestion === undefined) {
      return new vscode.TreeItem(`#${String(ref.number)}`);
    }
    const { document, review } = shown;
    const place = this.#editor.places(document, review).get(suggestion);
    const status = review.status(suggestion);
    const item = new vscode.TreeItem(
      `#${String(suggestion.number)} ${excerpt(suggestion.find, 50)}`,
    );
    item.description = describe(review, suggestion, place);
    const tooltip = new vscode.MarkdownString(plainMarkdown(suggestion.reason));
    if (suggestion.kind === "edit") {
      tooltip.appendMarkdown(`\n\nOriginal: ${plainMarkdown(suggestion.find)}`);
      for (const alternative of suggestion.alternatives) {
        tooltip.appendMarkdown(`\n\n→ ${plainMarkdown(alternative)}`);
      }
    }
    item.tooltip = tooltip;
    const icons = {
      applied: "check",
      dismissed: "close",
      open:
        place?.kind !== "once"
          ? "warning"
          : suggestion.kind === "edit"
            ? "edit"
            : "comment",
    };
    item.iconPath = new vscode.ThemeIcon(icons[status]);
    item.contextValue = `${status}-${suggestion.kind}`;
    item.command = {
      title: "Show",
      command: "reviewEditor.reveal",
      arguments: [ref],
    };
    return item;
  }
}

export function activate(context: vscode.ExtensionContext): ReviewEditorApi {
  const editor = new ReviewEditor(context);
  const markdown: vscode.DocumentSelector = [
    { language: "markdown" },
    { pattern: "**/*.md" },
  ];
  context.subscriptions.push(
    editor,
    vscode.commands.registerCommand("reviewEditor.load", (reply: unknown) =>
      editor.load(reply),
    ),
    vscode.commands.registerCommand("reviewEditor.clear", () => editor.clear()),
    vscode.commands.registerCommand(
      "reviewEditor.apply",
      (ref: unknown, alternative: unknown) => editor.apply(ref, alternative),
    ),
    vscode.commands.registerCommand("reviewEditor.dismiss", (ref: unknown) =>
      editor.dismiss(ref),
    ),
    vscode.commands.registerCommand("reviewEditor.reopen", (ref: unknown) =>
      editor.reopen(ref),
    ),
    vscode.commands.registerCommand("reviewEditor.reveal", (ref: unknown) =>
      editor.reveal(ref),
    ),
    vscode.languages.registerCodeLensProvider(markdown, new Lenses(editor)),
    vscode.languages.registerHoverProvider(markdown, new Hovers(editor)),
    vscode.window.createTreeView(VIEW_ID, {
      treeDataProvider: new Suggestions(editor),
    }),
    vscode.window.onDidChangeActiveTextEditor(() => {
      editor.refresh();
    }),
    vscode.window.onDidChangeVisibleTextEditors(() => {
      editor.refresh();
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (editor.review(event.document.uri) !== undefined) editor.refresh();
    }),
  );
  editor.refresh();
  return { review: (uri) => editor.review(uri) };
}
