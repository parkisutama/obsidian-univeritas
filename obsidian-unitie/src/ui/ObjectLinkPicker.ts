// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import {
	type App,
	type Editor,
	type EditorPosition,
	FuzzySuggestModal,
	type MarkdownView,
	type TFile,
} from "obsidian";
import type { Dictionary, ObjectDefinition } from "../domain/Model";
import { findObjectNotes, objectNoteLink } from "../platform/ObjectLookup";
import { openObjectCreateDialog } from "./CreateDialog";

type CreateObjectNote = (
	object: ObjectDefinition,
	insertLink: (file: TFile) => boolean,
	signal?: AbortSignal,
) => void;
export interface ObjectLinkRange {
	readonly from: EditorPosition;
	readonly to: EditorPosition;
	readonly text: string;
}

class ObjectTypePicker extends FuzzySuggestModal<ObjectDefinition> {
	constructor(
		app: App,
		private readonly dictionary: Dictionary,
		private readonly editor: Editor,
		private readonly view: MarkdownView,
		private readonly source: TFile,
		private readonly originText: string,
		private readonly from: EditorPosition,
		private readonly to: EditorPosition,
		private readonly replacement?: ObjectLinkRange,
		private readonly onCreate?: CreateObjectNote,
		private readonly signal?: AbortSignal,
	) {
		super(app);
		this.setPlaceholder("Choose an object type");
		this.detachSignal = bindAbort(this, signal);
	}

	private detachSignal: () => void;
	override onClose(): void {
		this.detachSignal();
		super.onClose();
	}

	getItems(): ObjectDefinition[] {
		return [...this.dictionary.objects];
	}
	getItemText(item: ObjectDefinition): string {
		return item.name;
	}

	onChooseItem(object: ObjectDefinition): void {
		const notes = findObjectNotes(this.app, object);
		new ObjectNotePicker(
			this.app,
			object,
			notes,
			(file) => this.insert(file),
			this.onCreate ? (create) => this.onCreate?.(object, create, this.signal) : undefined,
			this.signal,
		).open();
	}

	private insert(file: TFile): boolean {
		if (this.signal?.aborted || !isOriginActive(this.app, this.editor, this.view, this.source))
			return false;
		if (this.replacement) {
			if (
				this.editor.getRange(this.replacement.from, this.replacement.to) !==
					this.replacement.text ||
				!samePosition(this.editor.getCursor(), this.replacement.to)
			)
				return false;
			this.editor.replaceRange(
				objectNoteLink(this.app, file, this.source.path),
				this.replacement.from,
				this.replacement.to,
			);
			return true;
		}
		if (
			this.editor.getSelection() !== this.originText ||
			!samePosition(this.editor.getCursor("from"), this.from) ||
			!samePosition(this.editor.getCursor("to"), this.to)
		)
			return false;
		this.editor.replaceSelection(objectNoteLink(this.app, file, this.source.path));
		return true;
	}
}

function samePosition(left: EditorPosition, right: EditorPosition): boolean {
	return left.line === right.line && left.ch === right.ch;
}

type NoteChoice =
	| { readonly kind: "note"; readonly file: TFile; readonly path: string }
	| { readonly kind: "create" };

class ObjectNotePicker extends FuzzySuggestModal<NoteChoice> {
	constructor(
		app: App,
		private readonly object: ObjectDefinition,
		private readonly notes: readonly { readonly file: TFile; readonly path: string }[],
		private readonly insert: (file: TFile) => boolean,
		private readonly create?: (insert: (file: TFile) => boolean) => void,
		signal?: AbortSignal,
	) {
		super(app);
		this.setPlaceholder(`Choose a ${object.name} note`);
		this.detachSignal = bindAbort(this, signal);
	}

	private detachSignal: () => void;
	override onClose(): void {
		this.detachSignal();
		super.onClose();
	}

	getItems(): NoteChoice[] {
		return [
			...this.notes.map((note): NoteChoice => ({ kind: "note", ...note })),
			...(this.create ? [{ kind: "create" } as const] : []),
		];
	}
	getItemText(item: NoteChoice): string {
		return item.kind === "create" ? `Create ${this.object.name}…` : item.path;
	}
	onChooseItem(item: NoteChoice): void {
		if (item.kind === "create") this.create?.(this.insert);
		else this.insert(item.file);
	}
}

function bindAbort(modal: { close(): void }, signal?: AbortSignal): () => void {
	if (!signal) return () => {};
	const close = () => modal.close();
	signal.addEventListener("abort", close, { once: true });
	return () => signal.removeEventListener("abort", close);
}

function isOriginActive(app: App, editor: Editor, view: MarkdownView, source: TFile): boolean {
	return (
		app.workspace.activeLeaf?.view === view &&
		view.editor === editor &&
		view.file === source &&
		app.workspace.getActiveFile() === source &&
		app.vault.getAbstractFileByPath(source.path) === source
	);
}

/** Open the type and matching-note pickers for the current Markdown editor selection. */
export function openObjectLinkPicker(
	app: App,
	dictionary: Dictionary,
	editor: Editor,
	view: MarkdownView,
	onCreate?: CreateObjectNote,
	replacement?: ObjectLinkRange,
	signal?: AbortSignal,
): void {
	if (signal?.aborted) return;
	const source = view.file;
	if (source?.extension !== "md" || !isOriginActive(app, editor, view, source)) return;
	const picker = new ObjectTypePicker(
		app,
		dictionary,
		editor,
		view,
		source,
		editor.getSelection(),
		editor.getCursor("from"),
		editor.getCursor("to"),
		replacement,
		onCreate ??
			((object, insertLink, lifecycle) =>
				openObjectCreateDialog(app, dictionary, object, insertLink, lifecycle)),
		signal,
	);
	picker.open();
}
