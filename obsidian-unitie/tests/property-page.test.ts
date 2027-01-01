// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary, type PropertyDefinition } from "../src/domain/Model";
import { renderPropertyPage } from "../src/ui/PropertyPage";
import type { PageMemory, Route } from "../src/ui/routes";
import { fakeContext } from "./helpers/context";
import { at, must } from "./helpers/must";
import { FuzzySuggestModal } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const status: PropertyDefinition = {
	id: "s",
	key: "status",
	label: "Status",
	description: "Old.",
	storage: "text",
	editor: "select",
	options: [
		{ id: "a", value: "planned", label: "Planned" },
		{ id: "b", value: "done", label: "Done" },
	],
};
const dictionary: Dictionary = { ...emptyDictionary(), properties: [status] };
const from: Route = { page: "object", id: "p" };

function render(payload = dictionary, memory: PageMemory = {}, id = "s") {
	const page = fakeContext(payload, memory);
	renderPropertyPage(page.element, page.context, { page: "property", id, from });
	const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
	const addForm = () => page.root.all().find((element) => element.tag === "form")!;
	const moves = (text: string) =>
		page.root
			.all()
			.filter(
				(element) =>
					element.tag === "button" && !!element.attrs["aria-label"]?.startsWith(`${text}: `),
			);
	return { ...page, rows, addForm, moves };
}

function chooseIcon(root: ReturnType<typeof render>["root"], id: string): void {
	root.button("Choose icon").fire("click");
	FuzzySuggestModal.last!.onChooseItem(id);
}

describe("property page", () => {
	it("lists values as rows that open the value page", () => {
		const { rows, root, go, memory } = render();
		const values = root.all().find((element) => element.classes.includes("unitie-values"))!;
		expect(values.all().some((element) => element.tag === "fieldset")).toBe(false);
		at(rows(), 1).fire("click");
		expect(go).toHaveBeenCalledWith({ page: "value", propertyId: "s", optionId: "b", from });
		expect(memory.focus).toBe("b");
	});

	it("focuses the remembered value", () => {
		expect(
			render(dictionary, { focus: "b" })
				.rows()
				.map((row) => row.focused),
		).toEqual([false, true]);
	});

	it("saves a move immediately without writing unsaved settings", async () => {
		const { moves, save, payload, root, rows } = render();
		root.field("Display label").value = "Typed only";
		at(moves("Move down"), 0).fire("click");
		await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
		expect(at(payload().properties, 0).options.map((option) => option.id)).toEqual(["b", "a"]);
		expect(at(payload().properties, 0).label).toBe("Status");
		await vi.waitFor(() => expect(rows().map((row) => row.dataset.rowId)).toEqual(["b", "a"]));
		expect(root.field("Display label").value).toBe("Typed only");
		// The pressed direction is now disabled, so focus stays on the moved row's other button.
		expect(at(moves("Move up"), 1).focused).toBe(true);
	});

	it("shows fields directly and saves them from the header", async () => {
		const { root, run, payload, go } = render();
		expect(root.all().some((element) => element.tag === "details")).toBe(false);
		expect(root.field("Description").value).toBe("Old.");
		const typed = {
			"Display label": " Stage ",
			Description: "Stage of the work.",
			Guidance: "Keep current.",
			"Storage type": "list",
			Editor: "multi-select",
		};
		for (const [label, value] of Object.entries(typed)) root.field(label).value = value;
		chooseIcon(root, "flag");
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		expect(payload().properties[0]).toMatchObject({
			label: "Stage",
			description: "Stage of the work.",
			guidance: "Keep current.",
			icon: "flag",
			storage: "list",
			editor: "multi-select",
			options: status.options,
		});
		expect(go).not.toHaveBeenCalled();
	});

	it("saves presentation settings as optional property data", async () => {
		const { root, run, payload } = render({
			...dictionary,
			properties: [{ ...status, storage: "date", editor: "date", options: [] }],
		});
		expect(root.field("Date display").hidden).toBe(false);
		root.field("Date display").value = "long";
		root.field("Visibility").value = "hide-empty";
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		expect(at(payload().properties, 0).presentation).toEqual({
			dateFormat: "long",
			visibility: "hide-empty",
		});
	});

	it("saves the views and value display chosen for Bases, and stores nothing for the defaults", async () => {
		const { root, run, payload } = render();
		const views = ["Table", "Cards", "List"].map((name) => root.field(name));
		expect(views.map((input) => input.checked)).toEqual([true, true, true]);
		at(views, 1).checked = false;
		at(views, 1).fire("change");
		root.field("Value display").value = "dot";
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		expect(at(payload().properties, 0).presentation).toEqual({
			bases: { style: "dot", hiddenIn: ["cards"] },
		});
		at(views, 1).checked = true;
		root.field("Value display").value = "badge";
		run("Save");
		await vi.waitFor(() => expect(payload().properties[0]).not.toHaveProperty("presentation"));
	});

	it("keeps an unsaved Bases choice when the page is left", () => {
		const memory: PageMemory = {};
		const input = render(dictionary, memory).root.field("List");
		input.checked = false;
		input.fire("change");
		const again = render(dictionary, memory).root;
		expect(["Table", "Cards", "List"].map((name) => again.field(name).checked)).toEqual([
			true,
			true,
			false,
		]);
	});

	it("offers value display only where a property can have values", () => {
		const { root } = render();
		expect(root.field("Value display").parentElement!.hidden).toBe(false);
		root.field("Storage type").value = "number";
		root.field("Storage type").fire("change");
		expect(root.field("Value display").parentElement!.hidden).toBe(true);
	});

	it("offers the icon editor", () => {
		const { root } = render({
			...dictionary,
			properties: [{ ...status, editor: "text", options: [] }],
		});
		const editor = root.field("Editor");
		expect(editor.children.map((option) => option.value)).toContain("icon");
		expect(root.field("Value display").parentElement!.hidden).toBe(false);
		editor.value = "icon";
		editor.fire("change");
		expect(root.field("Value display").parentElement!.hidden).toBe(true);
	});

	it("shows a rejected save and keeps what was typed", async () => {
		const { root, run, save } = render();
		save.mockRejectedValueOnce(new Error("Storage changed."));
		root.field("Display label").value = "Stage";
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
		expect(root.field("Display label").value).toBe("Stage");
	});

	it("adds an option and opens its value page", async () => {
		const { root, addForm, payload, go } = render();
		root.field("New value").value = " blocked ";
		addForm().fire("submit");
		await vi.waitFor(() => expect(go).toHaveBeenCalled());
		const added = at(payload().properties, 0).options[2];
		expect(must(added).value).toBe("blocked");
		expect(go).toHaveBeenCalledWith({
			page: "value",
			propertyId: "s",
			optionId: must(added).id,
			from,
		});
	});

	it.each([
		["  ", "Enter a value."],
		["done", "This value already exists."],
	])("refuses the value %j", async (value, message) => {
		const { root, addForm, save, go } = render();
		root.field("New value").value = value;
		addForm().fire("submit");
		await vi.waitFor(() => expect(root.texts()).toContain(message));
		expect(save).not.toHaveBeenCalled();
		expect(go).not.toHaveBeenCalled();
	});

	it.each([
		["Display label", "Stage"],
		["Description", "New."],
		["Guidance", "Keep current."],
		["Storage type", "list"],
		["Editor", "multi-select"],
	])("refuses to add a value while %s is unsaved, keeping both texts", async (field, typed) => {
		const { root, addForm, save, go } = render();
		root.field(field).value = typed;
		root.field("New value").value = "blocked";
		addForm().fire("submit");
		await vi.waitFor(() =>
			expect(root.texts()).toContain(
				"Save or discard your settings changes before adding a value.",
			),
		);
		expect(root.field(field).value).toBe(typed);
		expect(root.field("New value").value).toBe("blocked");
		expect(save).not.toHaveBeenCalled();
		expect(go).not.toHaveBeenCalled();
	});

	it("refuses to add a value while the icon is unsaved", async () => {
		const { root, addForm, save, go } = render();
		chooseIcon(root, "flag");
		root.field("New value").value = "blocked";
		addForm().fire("submit");
		await vi.waitFor(() =>
			expect(root.texts()).toContain(
				"Save or discard your settings changes before adding a value.",
			),
		);
		expect(root.button("flag")).toBeDefined();
		expect(save).not.toHaveBeenCalled();
		expect(go).not.toHaveBeenCalled();
	});

	it("keeps an unknown icon that was not touched", async () => {
		const { root, run, payload } = render({
			...dictionary,
			properties: [{ ...status, icon: "no-such-icon" }],
		});
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		expect(at(payload().properties, 0).icon).toBe("no-such-icon");
	});

	it("shows each value's colour dot and icon in its row", () => {
		const { rows } = render({
			...dictionary,
			properties: [
				{
					...status,
					options: [
						{ id: "a", value: "planned", color: "#336699", icon: "flag" },
						{ id: "b", value: "done" },
					],
				},
			],
		});
		const marks = (row: number) => must(rows()[row]).all();
		expect(
			marks(0).find((element) => element.classes.includes("unitie-dot"))!.style.backgroundColor,
		).toBe("#336699");
		expect(marks(0).find((element) => element.classes.includes("unitie-icon"))!.dataset.icon).toBe(
			"flag",
		);
		expect(
			marks(1).some(
				(element) =>
					element.classes.includes("unitie-dot") || element.classes.includes("unitie-icon"),
			),
		).toBe(false);
	});

	it("adds a value once the settings are saved", async () => {
		const { root, addForm, run, go } = render();
		root.field("Display label").value = " Stage ";
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		root.field("New value").value = "blocked";
		addForm().fire("submit");
		await vi.waitFor(() => expect(go).toHaveBeenCalled());
	});

	it("says a second change is ignored while one is being saved", async () => {
		const { root, run, save, moves } = render();
		let finish = () => {};
		save.mockImplementationOnce(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		at(moves("Move down"), 0).fire("click");
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("A change is already being saved."));
		expect(save).toHaveBeenCalledOnce();
		finish();
		await vi.waitFor(() => expect(root.texts()).not.toContain("A change is already being saved."));
	});

	it("offers values once the editor is saved as a choice", async () => {
		const { root, run, addForm } = render({
			...dictionary,
			properties: [{ ...status, editor: "text", options: [] }],
		});
		expect(addForm().hidden).toBe(true);
		root.field("Editor").value = "select";
		run("Save");
		await vi.waitFor(() => expect(addForm().hidden).toBe(false));
	});

	it("says when the property is gone and offers no action", () => {
		const { root, actions } = render(dictionary, {}, "gone");
		expect(root.texts()).toEqual(["This property was not found."]);
		expect(actions.size).toBe(0);
	});

	const line = (root: ReturnType<typeof render>["root"]) =>
		root.all().find((element) => element.classes.includes("unitie-draft"))!;

	it("keeps unsaved settings when the page is left, writing nothing", () => {
		const memory: PageMemory = {};
		const first = render(dictionary, memory);
		expect(line(first.root).hidden).toBe(true);
		first.root.field("Description").value = "Half written";
		first.root.field("Description").fire("input");
		chooseIcon(first.root, "flag");
		expect(line(first.root).hidden).toBe(false);
		const back = render(dictionary, memory);
		expect(back.root.field("Description").value).toBe("Half written");
		expect(back.root.button("flag")).toBeDefined();
		expect(line(back.root).hidden).toBe(false);
		expect(line(back.root).texts()).toContain("Unsaved changes");
		expect(first.save).not.toHaveBeenCalled();
		expect(back.save).not.toHaveBeenCalled();
	});

	it("restores only the changed fields over newer stored values", () => {
		const memory: PageMemory = {};
		const first = render(dictionary, memory);
		first.root.field("Guidance").value = "Typed";
		first.root.field("Guidance").fire("input");
		const back = render(
			{ ...dictionary, properties: [{ ...status, description: "Synced.", label: "Renamed" }] },
			memory,
		);
		expect(back.root.field("Guidance").value).toBe("Typed");
		expect(back.root.field("Description").value).toBe("Synced.");
		expect(back.root.field("Display label").value).toBe("Renamed");
	});

	it("discards the draft and reloads the page", () => {
		const memory: PageMemory = {};
		const first = render(dictionary, memory);
		first.root.field("Description").value = "Half written";
		first.root.field("Description").fire("input");
		first.root.button("Discard changes").fire("click");
		expect(first.go).toHaveBeenCalledWith({ page: "property", id: "s", from });
		expect(render(dictionary, memory).root.field("Description").value).toBe("Old.");
		expect(first.save).not.toHaveBeenCalled();
	});

	it("keeps the draft after a failed save and clears it after a successful one", async () => {
		const memory: PageMemory = {};
		const first = render(dictionary, memory);
		first.save.mockRejectedValueOnce(new Error("Load the store before editing."));
		first.root.field("Display label").value = " Stage ";
		first.root.field("Display label").fire("input");
		first.run("Save");
		await vi.waitFor(() => expect(first.root.texts()).toContain("Load the store before editing."));
		const { root, run } = render(dictionary, memory);
		expect(root.field("Display label").value).toBe(" Stage ");
		run("Save");
		await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
		expect(memory.draft).toBeUndefined();
		expect(line(root).hidden).toBe(true);
	});

	it("shows add errors beside the Add option button", async () => {
		const { root, addForm } = render();
		root.field("New value").value = "done";
		addForm().fire("submit");
		await vi.waitFor(() => expect(addForm().texts()).toContain("This value already exists."));
		expect(
			addForm()
				.all()
				.some((element) => element.attrs.role === "status"),
		).toBe(true);
		expect(
			root.children
				.filter((element) => element.attrs.role === "status")
				.flatMap((element) => element.texts()),
		).toEqual([]);
	});

	it("does not claim a plain save while a new value is still typed", async () => {
		const { root, run, save, payload } = render();
		root.field("Display label").value = "Stage";
		root.field("New value").value = "blocked";
		run("Save");
		await vi.waitFor(() =>
			expect(root.texts()).toContain("Saved. The new value was not added: press Add option."),
		);
		expect(root.texts()).not.toContain("Saved.");
		expect(save).toHaveBeenCalledOnce();
		expect(at(payload().properties, 0).label).toBe("Stage");
		expect(at(payload().properties, 0).options).toHaveLength(2);
		expect(root.field("New value").value).toBe("blocked");
	});

	it("uses the remembered value focus once", () => {
		const memory: PageMemory = { focus: "b" };
		render(dictionary, memory);
		expect(
			render(dictionary, memory)
				.rows()
				.map((row) => row.focused),
		).toEqual([false, false]);
	});
});

describe("property page layout", () => {
	it("shows the key in a facts line, then Definition, Values and Appearance", () => {
		const { root } = render();
		expect(
			root
				.all()
				.filter((element) => element.tag === "h3")
				.map((element) => element.text),
		).toEqual(["Definition", "Values", "Appearance"]);
		expect(
			root
				.all()
				.find((element) => element.classes.includes("unitie-facts"))!
				.texts(),
		).toContain("Key: status");
	});

	it("offers moves as icon buttons and adds values in an inline form", () => {
		const { moves, addForm } = render();
		const [up, down] = [moves("Move up")[1], moves("Move down")[1]];
		expect([must(up).attrs["aria-label"], must(up).dataset.icon, must(down).dataset.icon]).toEqual([
			"Move up: Done",
			"lucide-arrow-up",
			"lucide-arrow-down",
		]);
		expect(must(up).classes).toEqual(["clickable-icon", "unitie-icon-action"]);
		expect(addForm().classes).toContain("unitie-inline-form");
	});
});

describe("property page keys and drafts", () => {
	it("saves the settings on Enter in the label", async () => {
		const page = render();
		page.root.field("Display label").value = "State";
		page.root.field("Display label").fire("keydown", { key: "Enter" });
		await vi.waitFor(() => expect(at(page.payload().properties, 0).label).toBe("State"));
	});

	it("keeps the typed new value until it is added", async () => {
		const memory: PageMemory = {};
		const first = render(dictionary, memory);
		first.root.field("New value").value = "blocked";
		first.root.field("New value").fire("input");
		const back = render(dictionary, memory);
		expect(back.root.field("New value").value).toBe("blocked");
		expect(back.save).not.toHaveBeenCalled();
		back.addForm().fire("submit");
		await vi.waitFor(() => expect(back.go).toHaveBeenCalled());
		expect(render(dictionary, memory).root.field("New value").value).toBe("");
	});
});
