// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderObjectsPage } from "../src/ui/ObjectsPage";
import type { PageMemory } from "../src/ui/routes";
import { fakeContext } from "./helpers/context";
import { at, must } from "./helpers/must";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [
		{ id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
		{ id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
	],
	base: [{ ref: "s" }],
	objects: [
		{
			id: "p",
			name: "Project",
			marker: { key: "type", value: "project" },
			properties: [{ ref: "d" }],
		},
	],
};

function render(memory: PageMemory = {}) {
	const page = fakeContext(dictionary, memory);
	renderObjectsPage(page.element, page.context);
	const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
	const form = () => page.root.all().find((element) => element.tag === "form")!;
	return { ...page, rows, form };
}

describe("objects page", () => {
	it("lists only objects, each with its marker and property count", () => {
		const { rows, go, memory, root } = render();
		expect(rows().map((row) => row.dataset.rowId)).toEqual(["p"]);
		expect(at(rows(), 0).texts()).toEqual(
			expect.arrayContaining(["Project", "type: project", "2 properties"]),
		);
		expect(root.texts()).not.toContain("Note standard");
		expect(root.all().some((element) => element.text === "Go to Properties")).toBe(false);
		at(rows(), 0).fire("click");
		expect(go).toHaveBeenLastCalledWith({ page: "object", id: "p" });
		expect(memory.focus).toBe("p");
	});

	it("shows the property count as meta and the editor trigger under its own heading", () => {
		const { rows, root } = render();
		expect(
			at(rows(), 0)
				.all()
				.find((element) => element.classes.includes("unitie-row-meta"))?.text,
		).toBe("2 properties");
		expect(root.all().find((element) => element.tag === "h3")?.text).toBe("Editor trigger");
		expect(root.texts()).not.toContain("No objects yet.");
	});

	it("says when there are properties but no objects", () => {
		const page = fakeContext({ ...dictionary, objects: [] });
		renderObjectsPage(page.element, page.context);
		expect(page.root.texts()).toContain("No objects yet.");
	});

	it("focuses the remembered row", () => {
		expect(
			render({ focus: "p" })
				.rows()
				.map((row) => row.focused),
		).toEqual([true]);
	});

	it("points to Properties first when none is defined", () => {
		const page = fakeContext(emptyDictionary());
		renderObjectsPage(page.element, page.context);
		expect(page.root.texts()).toContain("Define properties first.");
		page.root.button("Go to Properties").fire("click");
		expect(page.go).toHaveBeenCalledWith({ page: "properties" });
	});

	it("reveals the object form and opens the created object", async () => {
		const { root, run, form, go, payload } = render();
		const holder = () => form().parentElement!;
		expect(holder().hidden).toBe(true);
		run("New object");
		expect(holder().hidden).toBe(false);
		expect(root.field("Object name").focused).toBe(true);
		root.field("Object name").value = "Task";
		root.field("Type marker value").value = "task";
		root.field("Type marker key").value = "type";
		form().fire("submit");
		await vi.waitFor(() => expect(go).toHaveBeenCalled());
		const created = payload().objects[1];
		expect(must(created).name).toBe("Task");
		expect(go).toHaveBeenCalledWith({ page: "object", id: must(created).id });
	});

	it("shows a failed create and keeps what was typed", async () => {
		const { root, form, save, go } = render();
		save.mockRejectedValueOnce(new Error("Storage changed."));
		root.field("Object name").value = "Task";
		root.field("Type marker value").value = "task";
		root.field("Type marker key").value = "type";
		form().fire("submit");
		await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
		expect(root.field("Object name").value).toBe("Task");
		expect(go).not.toHaveBeenCalled();
	});

	it("closes the new object form on Cancel and returns focus to the header action", () => {
		const { root, header, run, form, save } = render();
		run("New object");
		root.button("Cancel").fire("click");
		expect(form().parentElement!.hidden).toBe(true);
		expect(header.button("New object").focused).toBe(true);
		expect(save).not.toHaveBeenCalled();
	});

	it("uses the remembered row focus once", () => {
		const memory: PageMemory = { focus: "p" };
		render(memory);
		expect(
			render(memory)
				.rows()
				.map((row) => row.focused),
		).toEqual([false]);
	});
});
