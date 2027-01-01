import type { App, Editor, EditorPosition, EventRef, MarkdownView } from "obsidian";
import { DEFAULT_OBJECT_TRIGGER, validObjectTriggerSymbol, type Dictionary, type ObjectTriggerOptions } from "../domain/Model";
import { openObjectLinkPicker, type ObjectLinkRange } from "./ObjectLinkPicker";

/** Return the trigger's exact editor range when the cursor is in Markdown text. */
export function objectTriggerRange(editor: Editor, symbol: string): ObjectLinkRange | undefined {
  if (!validObjectTriggerSymbol(symbol)) return undefined;
  const cursor = editor.getCursor();
  const line = editor.getLine(cursor.line);
  const prefix = line.slice(0, cursor.ch);
  if (!prefix.endsWith(symbol)) return undefined;
  const prior = prefix.slice(0, -symbol.length);
  if (prior && !/\s/.test(prior.at(-1) ?? "")) return undefined;
  const escapes = prior.match(/\\+$/)?.[0].length ?? 0;
  if (escapes % 2 === 1) return undefined;
  const codeCandidate = prior.replace(/^(?: {0,3}> ?)+/, "");
  if (/^(?: {4}|\t)/.test(codeCandidate)) return undefined;
  if (!isMarkdownText(editor.getValue(), cursor.line, prefix)) return undefined;
  const from: EditorPosition = { line: cursor.line, ch: cursor.ch - symbol.length };
  return { from, to: cursor, text: symbol };
}

/** Register an editor trigger; read options on each event so settings changes apply immediately. */
export function registerObjectTrigger(
  app: App,
  getDictionary: () => Dictionary,
  getOptions: () => ObjectTriggerOptions | undefined,
  lifecycle?: AbortSignal,
): EventRef {
  const opened = new WeakSet<Editor>();
  const ref = app.workspace.on("editor-change", (editor, info) => {
    const options = getOptions() ?? DEFAULT_OBJECT_TRIGGER;
    if (!options.enabled || !validObjectTriggerSymbol(options.symbol)) {
      opened.delete(editor);
      return;
    }
    const range = objectTriggerRange(editor, options.symbol);
    if (!range) { opened.delete(editor); return; }
    if (opened.has(editor)) return;
    const view = app.workspace.activeLeaf?.view as MarkdownView | undefined;
    if (!view || view.editor !== editor || view.file?.extension !== "md") return;
    if ("editor" in info && info.editor && info.editor !== editor) return;
    if ("file" in info && info.file && info.file !== view.file) return;
    opened.add(editor);
    openObjectLinkPicker(app, getDictionary(), editor, view, undefined, range, lifecycle);
  });
  if (lifecycle) {
    const dispose = () => app.workspace.offref(ref);
    if (lifecycle.aborted) dispose();
    else lifecycle.addEventListener("abort", dispose, { once: true });
  }
  return ref;
}

function isMarkdownText(value: string, cursorLine: number, prefix: string): boolean {
  const lines = value.split(/\r?\n/);
  if (/^\uFEFF?---\s*$/.test(lines[0] ?? "")) {
    const closed = lines.slice(1, cursorLine + 1).some((line) => /^---\s*$/.test(line));
    if (!closed) return false;
  }
  let fence: { char: string; length: number } | undefined;
  let inline: number | undefined;
  const throughCursor = [...lines.slice(0, cursorLine), prefix];
  for (let index = 0; index < throughCursor.length; index++) {
    const line = throughCursor[index];
    const content = line.replace(/^(?: {0,3}> ?)+/, "");
    const trimmed = content.trimStart();
    if (fence) {
      if (new RegExp(`^${fence.char}{${fence.length},}\\s*$`).test(trimmed)) fence = undefined;
      continue;
    }
    const opening = /^(?:`{3,}|~{3,})/.exec(trimmed)?.[0];
    if (!fence && opening) {
      fence = { char: opening[0], length: opening.length };
      continue;
    }
    for (const run of content.matchAll(/`+/g)) {
      const length = run[0].length;
      if (inline === undefined) inline = length;
      else if (inline === length) inline = undefined;
    }
  }
  if (fence) return false;
  return inline === undefined;
}
