// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { at } from "./helpers/must";

vi.mock("obsidian", () => import("./helpers/obsidian"));
vi.mock("../src/platform/CreateNote", async (original) => ({
	...(await original<object>()),
	createNote: vi.fn(async (_vault, path: string) => ({ path })),
}));

import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { createNote } from "../src/platform/CreateNote";
import { renderCreateDialog } from "../src/ui/CreateDialog";
import { fakeContext } from "./helpers/context";

const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [
		{ id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
		{ id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
	],
	objects: [
		{
			id: "p",
			name: "Project",
			marker: { key: "type", value: "project" },
			properties: [
				{ ref: "s", defaultValue: "open" },
				{ ref: "d", recommended: true },
			],
		},
	],
	templates: [
		{ id: "t", name: "Project", objectId: "p", markdown: '---\n{"status":"draft"}\n---\nBody' },
	],
};

function render(source = dictionary) {
	const page = fakeContext(source);
	const openFile = vi.fn();
	const app = {
		vault: {},
		fileManager: { getNewFileParent: () => ({ path: "/" }) },
		workspace: { getLeaf: () => ({ openFile }) },
	};
	renderCreateDialog(page.element, app as never, source, page.context);
	const preview = () => {
		page.root.field("Object").value = "p";
		page.root.field("Note name").value = "Plan";
		page.root.field("Markdown template").value = at(source.templates, 0).markdown;
		page.run("Preview note");
	};
	return { ...page, preview, openFile };
}

describe("create note page", () => {
	it("previews from the header and keeps Create note with the preview", async () => {
		const { root, actions, preview, openFile } = render();
		expect([...actions.keys()]).toEqual(["Preview note"]);
		expect(root.all().some((element) => element.text === "Preview note")).toBe(false);
		preview();
		expect(root.texts()).toContain("Recommended but empty: Due. You can still create the note.");
		const create = root.button("Create note");
		expect(create.disabled).toBe(true);
		const choice = root
			.all()
			.find((element) => element.attrs["aria-label"] === "Choose value for status")!;
		choice.value = "template";
		choice.fire("input");
		expect(create.disabled).toBe(false);
		create.fire("click");
		await vi.waitFor(() => expect(openFile).toHaveBeenCalled());
		expect(root.texts()).toContain("Created Plan.md.");
		expect(at(vi.mocked(createNote).mock.calls, 0)[2]).toContain('"status":"draft"');
	});

	it("does not preview again while the note is being created", () => {
		const { root, run, preview } = render();
		vi.mocked(createNote).mockImplementationOnce(() => new Promise(() => {}));
		preview();
		const choice = root
			.all()
			.find((element) => element.attrs["aria-label"] === "Choose value for status")!;
		choice.value = "schema";
		choice.fire("input");
		const create = root.button("Create note");
		create.fire("click");
		run("Preview note");
		expect(root.button("Create note")).toBe(create);
	});

	it("asks for an object first when there is none", () => {
		const { root, actions, go } = render({ ...emptyDictionary() });
		expect(root.texts()).toContain("Create an object first.");
		expect(actions.size).toBe(0);
		expect(root.all().some((element) => element.tag === "form")).toBe(false);
		root.button("Go to Objects").fire("click");
		expect(go).toHaveBeenCalledWith({ page: "objects" });
	});
});

describe("editor object creation", () => {
	it("reports the completed file before opening it so the source editor can accept its link", async () => {
		const page = fakeContext(dictionary);
		const events: string[] = [];
		const created = vi.fn((file: { path: string }) => events.push(`created:${file.path}`));
		const app = {
			vault: {},
			fileManager: { getNewFileParent: () => ({ path: "/" }) },
			workspace: {
				getLeaf: () => ({
					openFile: async (file: { path: string }) => {
						events.push(`open:${file.path}`);
					},
				}),
			},
		};
		renderCreateDialog(page.element, app as never, dictionary, page.context, {
			objectId: "p",
			onCreated: created,
			localPreview: true,
		});
		page.root.field("Note name").value = "Plan";
		page.root
			.all()
			.find((element) => element.tag === "form")!
			.fire("submit");
		const create = page.root.button("Create note");
		const choice = page.root
			.all()
			.find((element) => element.attrs["aria-label"] === "Choose value for status")!;
		choice.value = "schema";
		choice.fire("input");
		create.fire("click");
		await vi.waitFor(() => expect(created).toHaveBeenCalled());
		expect(events).toEqual(["created:Plan.md", "open:Plan.md"]);
	});
});

describe("create note layout", () => {
	it("pairs name and folder, and makes the final button the primary one", () => {
		const { root, preview } = render();
		const grid = root.all().find((element) => element.classes.includes("unitie-grid"))!;
		expect(grid.children.map((label) => label.text)).toEqual(["Note name", "Folder"]);
		expect(root.field("Markdown template").attrs.rows).toBe("8");
		preview();
		expect(root.button("Create note").classes).toContain("mod-cta");
		const conflict = root.all().find((element) => element.classes.includes("unitie-conflict"))!;
		expect(conflict.texts()).toEqual(
			expect.arrayContaining(["status", 'Schema: "open"', 'Template: "draft"']),
		);
	});
});

describe("create note preview", () => {
	it("scrolls into view", () => {
		const { root, preview } = render();
		preview();
		expect(root.all().some((element) => element.scrolled)).toBe(true);
	});
});
