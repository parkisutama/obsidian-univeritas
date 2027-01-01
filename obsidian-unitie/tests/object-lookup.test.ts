// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => import("./helpers/obsidian"));

import type { ObjectDefinition } from "../src/domain/Model";
import { findObjectNotes } from "../src/platform/ObjectLookup";
import { openObjectLinkPicker } from "../src/ui/ObjectLinkPicker";
import { FuzzySuggestModal, TFile } from "./helpers/obsidian";

const definition: ObjectDefinition = {
	id: "task",
	name: "Task",
	marker: { key: "type", value: "Task" },
	properties: [],
};

function file(path: string): TFile {
	const result = new TFile();
	result.path = path;
	result.extension = "md";
	return result;
}

function setup() {
	const source = file("Journal/Today.md");
	const first = file("Projects/Plan.md");
	const second = file("Tasks/Plan.md");
	const files = [source, first, second];
	const metadata = new Map([
		[first, { frontmatter: { type: "Task" } }],
		[second, { frontmatter: { type: "Task" } }],
	]);
	const editor = {
		selected: "make task",
		getSelection() {
			return this.selected;
		},
		getCursor: () => ({ line: 2, ch: 4 }),
		replaceSelection: vi.fn(),
	};
	const view = { file: source, editor };
	const app = {
		vault: {
			getMarkdownFiles: () => files,
			getAbstractFileByPath: (path: string) => files.find((entry) => entry.path === path),
		},
		metadataCache: { getFileCache: (entry: TFile) => metadata.get(entry) },
		fileManager: {
			generateMarkdownLink: (entry: TFile, from: string) => `[[${entry.path}|from ${from}]]`,
		},
		workspace: { activeLeaf: { view }, getActiveFile: () => source },
	};
	return { app, editor, view, source, first, second };
}

beforeEach(() => {
	FuzzySuggestModal.last = undefined;
});

describe("object note lookup and picker", () => {
	it("matches the marker and keeps same-named notes distinguishable by path", () => {
		const { app, first, second } = setup();
		expect(findObjectNotes(app as never, definition).map((note) => note.path)).toEqual([
			"Projects/Plan.md",
			"Tasks/Plan.md",
		]);
		expect(first.path).not.toBe(second.path);
	});

	it("inserts Obsidian's link text into the captured active editor selection", () => {
		const { app, editor, view, first } = setup();
		openObjectLinkPicker(
			app as never,
			{ objects: [definition] } as never,
			editor as never,
			view as never,
		);
		const typePicker = FuzzySuggestModal.last as any;
		// Obsidian's Modal stores its own selection when opening.
		typePicker.selection = { range: null };
		typePicker.onChooseItem(definition);
		const notePicker = FuzzySuggestModal.last as any;
		notePicker.onChooseItem(notePicker.getItems()[0]);
		expect(editor.replaceSelection).toHaveBeenCalledWith(
			`[[${first.path}|from ${view.file.path}]]`,
		);
	});

	it("leaves the editor unchanged when the note picker is cancelled", () => {
		const { app, editor, view } = setup();
		openObjectLinkPicker(
			app as never,
			{ objects: [definition] } as never,
			editor as never,
			view as never,
		);
		(FuzzySuggestModal.last as any).onChooseItem(definition);
		(FuzzySuggestModal.last as any).close();
		expect(editor.replaceSelection).not.toHaveBeenCalled();
	});

	it("does not write if the originating selection or active file changed", () => {
		const { app, editor, view, first, source } = setup();
		openObjectLinkPicker(
			app as never,
			{ objects: [definition] } as never,
			editor as never,
			view as never,
		);
		(FuzzySuggestModal.last as any).onChooseItem(definition);
		editor.selected = "changed while picker was open";
		(FuzzySuggestModal.last as any).onChooseItem({ kind: "note", file: first, path: first.path });
		expect(editor.replaceSelection).not.toHaveBeenCalled();

		editor.selected = "make task";
		(app.workspace as any).getActiveFile = () => file("Other.md");
		openObjectLinkPicker(
			app as never,
			{ objects: [definition] } as never,
			editor as never,
			view as never,
		);
		(FuzzySuggestModal.last as any).onChooseItem(definition);
		(FuzzySuggestModal.last as any).onChooseItem({ kind: "note", file: first, path: first.path });
		expect(editor.replaceSelection).not.toHaveBeenCalled();
		expect(source.path).toBe(view.file.path);
	});
});
