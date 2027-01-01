// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Editor } from "obsidian";
import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => import("./helpers/obsidian"));

import type { Dictionary } from "../src/domain/Model";
import { objectTriggerRange, registerObjectTrigger } from "../src/ui/ObjectTrigger";
import { FuzzySuggestModal } from "./helpers/obsidian";

function editor(value: string, line: number, ch: number): Editor {
	const lines = value.split("\n");
	return {
		getValue: () => value,
		getLine: (index: number) => lines[index] ?? "",
		getCursor: () => ({ line, ch }),
	} as unknown as Editor;
}

describe("object trigger", () => {
	it("returns only the configured marker range in Markdown text", () => {
		const match = objectTriggerRange(editor("A task @", 0, 8), "@");
		expect(match).toEqual({ from: { line: 0, ch: 7 }, to: { line: 0, ch: 8 }, text: "@" });
		expect(objectTriggerRange(editor("A task @x", 0, 9), "@")).toBeUndefined();
		expect(objectTriggerRange(editor("foo@", 0, 4), "@")).toBeUndefined();
		expect(objectTriggerRange(editor("\\@", 0, 2), "@")).toBeUndefined();
		expect(objectTriggerRange(editor("    @", 0, 5), "@")).toBeUndefined();
	});

	it("ignores YAML frontmatter and fenced or inline code", () => {
		expect(objectTriggerRange(editor("---\ntype: Task\n@", 2, 1), "@")).toBeUndefined();
		expect(objectTriggerRange(editor("---\ntype: Task\n---\n@", 3, 1), "@")).toBeDefined();
		expect(objectTriggerRange(editor("```md\n@", 1, 1), "@")).toBeUndefined();
		expect(objectTriggerRange(editor("text `inline @", 0, 14), "@")).toBeUndefined();
	});

	it("opens once per trigger keystroke and closes on lifecycle abort", () => {
		let listener: ((editor: Editor, info: unknown) => void) | undefined;
		const source = { path: "Today.md", extension: "md" };
		const typedEditor = {
			selected: "@",
			getValue: () => "@",
			getLine: () => "@",
			getCursor: (side?: string) => (side ? { line: 0, ch: 0 } : { line: 0, ch: 1 }),
			getSelection() {
				return this.selected;
			},
			replaceSelection() {},
		};
		const view = { file: source, editor: typedEditor };
		const offref = (ref: unknown) => {
			expect(ref).toBe("event");
		};
		const app = {
			vault: {
				getAbstractFileByPath: (path: string) => (path === source.path ? source : undefined),
			},
			metadataCache: { getFileCache: () => undefined },
			fileManager: { generateMarkdownLink: () => "[[note]]" },
			workspace: {
				activeLeaf: { view },
				getActiveFile: () => source,
				on: (_name: string, callback: (editor: Editor, info: unknown) => void) => {
					listener = callback;
					return "event";
				},
				offref,
			},
		};
		const lifecycle = new AbortController();
		registerObjectTrigger(
			app as never,
			() =>
				({
					objects: [
						{ id: "t", name: "Task", marker: { key: "type", value: "task" }, properties: [] },
					],
				}) as unknown as Dictionary,
			() => ({ enabled: true, symbol: "@" }),
			lifecycle.signal,
		);
		listener!(typedEditor as never, view);
		const opened = FuzzySuggestModal.last;
		listener!(typedEditor as never, view);
		expect(FuzzySuggestModal.last).toBe(opened);
		lifecycle.abort();
		expect(opened?.isOpen).toBe(false);
	});
});
