// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary, type PropertyDefinition } from "../src/domain/Model";
import { renderPropertyPage } from "../src/ui/PropertyPage";
import type { PageMemory, Route } from "../src/ui/routes";
import { fakeContext } from "./helpers/context";
import { at, must } from "./helpers/must";
import { Modal } from "./helpers/obsidian";
import { fakeVault } from "./helpers/vault";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const status: PropertyDefinition = {
	id: "s",
	key: "status",
	label: "Status",
	storage: "text",
	editor: "select",
	options: [
		{ id: "a", value: "planned" },
		{ id: "b", value: "1.0" },
	],
};
const dictionary: Dictionary = { ...emptyDictionary(), properties: [status] };
const notes = {
	"a.md": { Status: "planned" },
	"b.md": { status: ["doing", 1] },
	"c.md": { status: "doing" },
};

function render(
	options: {
		payload?: Dictionary;
		app?: ReturnType<typeof fakeVault>;
		memory?: PageMemory;
		from?: Route;
	} = {},
) {
	const page = fakeContext(options.payload ?? dictionary, options.memory);
	const app = options.app ?? fakeVault(notes, { status: "multitext" });
	(page.context as { app: unknown }).app = app;
	renderPropertyPage(page.element, page.context, { page: "property", id: "s", from: options.from });
	const text = () => page.root.texts().join("\n");
	const scanned = () =>
		vi.waitFor(() => expect(text()).toMatch(/^Used in (at least )?\d+ notes?$/m));
	/** "value · notes" per body row of the table with this caption. */
	const rows = (caption: string) =>
		page.root
			.all()
			.filter((element) => element.tag === "table" && at(element.children, 0).text === caption)
			.flatMap((table) => table.all().filter((element) => element.tag === "tbody"))
			.flatMap((body) =>
				body.children.map((row) => `${at(row.children, 0).text} · ${at(row.children, 1).text}`),
			);
	const unlisted = () => rows("Values");
	const has = (name: string) =>
		page.root.all().some((element) => element.tag === "button" && element.text === name);
	return { ...page, app, text, scanned, unlisted, rows, has };
}

const types = (app: ReturnType<typeof fakeVault>) => app.metadataTypeManager!.getAllProperties();

async function answer(button: string): Promise<void> {
	await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
	Modal.last!.contentEl.button(button).fire("click");
}

describe("property page against the vault", () => {
	it("shows the note count and both types", async () => {
		const page = render();
		await page.scanned();
		expect(page.text()).toContain("Used in 3 notes");
		expect(page.text()).toContain("Obsidian type: multitext · Unitie type: text");
	});

	it("applies Unitie's type to Obsidian only after confirming", async () => {
		const page = render();
		await page.scanned();
		const set = vi.spyOn(page.app.metadataTypeManager!, "setType");
		page.root.button("Apply type to Obsidian").fire("click");
		await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
		expect(Modal.last!.titleEl.text).toBe('Set "status" to text in Obsidian?');
		expect(Modal.last!.contentEl.texts().join(" ")).toContain("3 notes");
		await answer("Cancel");
		expect(set).not.toHaveBeenCalled();
		page.root.button("Apply type to Obsidian").fire("click");
		await answer("Apply");
		await vi.waitFor(() => expect(page.text()).toContain("Obsidian type set to text."));
		expect(set).toHaveBeenCalledWith("status", "text");
		expect(page.has("Apply type to Obsidian")).toBe(false);
		expect(page.save).not.toHaveBeenCalled();
	});

	it.each([
		["list", "multitext"],
		["tags", "tags"],
		["number", "number"],
		["date", "date"],
		["datetime", "datetime"],
		["checkbox", "checkbox"],
	] as const)("maps %s to %s", async (storage, widget) => {
		const page = render({
			app: fakeVault(notes, { status: "text" }),
			payload: { ...emptyDictionary(), properties: [{ ...status, storage }] },
		});
		await page.scanned();
		page.root.button("Apply type to Obsidian").fire("click");
		await answer("Apply");
		await vi.waitFor(() => expect(must(types(page.app).status).widget).toBe(widget));
	});

	it("puts a type mismatch in a notice", async () => {
		const page = render();
		await page.scanned();
		const notice = page.root.all().find((element) => element.classes.includes("unitie-notice"))!;
		expect(notice.texts()).toContain("Apply type to Obsidian");
	});

	it("offers nothing when the types agree", async () => {
		const page = render({ app: fakeVault(notes, { status: "text" }) });
		await page.scanned();
		expect(page.root.all().some((element) => element.classes.includes("unitie-notice"))).toBe(
			false,
		);
		expect(page.text()).not.toContain("Obsidian type:");
		expect(page.has("Apply type to Obsidian")).toBe(false);
	});

	it.each(["tags", "Aliases", "cssclasses"])(
		"never offers to change the type of %s",
		async (key) => {
			const page = render({
				app: fakeVault({ "a.md": { [key]: ["x"] } }, { [key]: "multitext" }),
				payload: { ...emptyDictionary(), properties: [{ ...status, key }] },
			});
			await page.scanned();
			expect(page.has("Apply type to Obsidian")).toBe(false);
		},
	);

	it("lists unregistered values with counts and adds one as an option", async () => {
		const page = render();
		await page.scanned();
		expect(page.unlisted()).toEqual(["doing · 1"]);
		// A list and a number are not text.
		expect(page.rows("Values that do not match the type")).toEqual(["doing, 1 · 1"]);
		page.root.button("Add as option").fire("click");
		await vi.waitFor(() =>
			expect(at(page.payload().properties, 0).options.map((option) => option.value)).toEqual([
				"planned",
				"1.0",
				"doing",
			]),
		);
		await vi.waitFor(() => expect(page.unlisted()).toEqual([]));
	});

	it("summarizes a number property by its range instead of listing values", async () => {
		const page = render({
			app: fakeVault({ "a.md": { status: 4 }, "b.md": { status: 9 }, "c.md": { status: null } }),
			payload: {
				...emptyDictionary(),
				properties: [{ ...status, storage: "number", editor: "number", options: [] }],
			},
		});
		await page.scanned();
		expect(page.rows("Summary")).toEqual([
			"Smallest · 4",
			"Largest · 9",
			"Distinct values · 2",
			"Notes with a value · 2",
		]);
		expect(page.text()).toContain("Notes with an empty value: 1");
		expect(page.unlisted()).toEqual([]);
		expect(page.text()).not.toContain("editor in the fields above to add these");
	});

	it("hides only the captions that repeat the section heading, keeping them for screen readers", async () => {
		const page = render({
			app: fakeVault({ "a.md": { status: 4 }, "b.md": { status: "soon" } }),
			payload: {
				...emptyDictionary(),
				properties: [{ ...status, storage: "number", editor: "number", options: [] }],
			},
		});
		await page.scanned();
		const captions = page.root
			.all()
			.filter((element) => element.tag === "caption")
			.map((element) => [element.text, element.classes.includes("unitie-visually-hidden")]);
		expect(captions).toEqual([
			["Summary", true],
			["Values that do not match the type", false],
		]);
	});

	const valuesSection = (page: ReturnType<typeof render>) => {
		const all = page.root.all();
		const index = all.findIndex((element) => element.tag === "h3" && element.text === "Values");
		const parts = [
			all[index],
			all.find((element) => element.classes.includes("unitie-values"))!,
			all.find((element) => element.tag === "form")!,
		];
		return parts.map((element) => must(element).hidden);
	};

	it.each(["number", "date", "datetime", "checkbox"] as const)(
		"hides the Values section for %s",
		async (storage) => {
			const page = render({
				payload: {
					...emptyDictionary(),
					properties: [{ ...status, storage, editor: storage, options: [] }],
				},
			});
			expect(valuesSection(page)).toEqual([true, true, true]);
			expect(
				page.root.all().find((element) => element.classes.includes("unitie-values-hint"))!.hidden,
			).toBe(true);
		},
	);

	it("keeps stored values visible so they can be removed", async () => {
		const page = render({
			payload: { ...emptyDictionary(), properties: [{ ...status, storage: "number" }] },
		});
		expect(valuesSection(page).slice(0, 2)).toEqual([false, false]);
	});

	it("shows nothing about values when every one has an option", async () => {
		const page = render({ app: fakeVault({ "a.md": { status: "planned" } }) });
		await page.scanned();
		expect(page.text()).not.toContain("Values in notes without an option");
	});

	it("names the editor needed to add values", async () => {
		const page = render({
			payload: { ...emptyDictionary(), properties: [{ ...status, editor: "text", options: [] }] },
		});
		await page.scanned();
		expect(page.unlisted()).toEqual(["doing · 1", "planned · 1"]);
		expect(page.has("Add as option")).toBe(false);
		expect(page.text()).toContain("choose the select or multi-select editor in the fields above");
	});

	it("does not delete a property that notes or schemas use, and says where", async () => {
		const page = render({
			payload: {
				...dictionary,
				base: [{ ref: "s" }],
				objects: [
					{
						id: "p",
						name: "Project",
						marker: { key: "type", value: "p" },
						properties: [{ ref: "s" }],
					},
				],
			},
		});
		page.root.button("Delete property").fire("click");
		await vi.waitFor(() => expect(page.text()).toContain("Not deleted: this property is in use."));
		expect(page.text()).toContain("Notes: a.md, b.md, c.md.");
		expect(page.text()).toContain("Objects: Note standard, Project.");
		expect(page.save).not.toHaveBeenCalled();
	});

	it.each([
		[
			"a type marker",
			{
				objects: [
					{ id: "p", name: "Project", marker: { key: "Status", value: "p" }, properties: [] },
				],
			},
			"Objects: Project.",
		],
		[
			"template frontmatter",
			{
				templates: [
					{ id: "t", objectId: "p", name: "Report", markdown: '---\n{"STATUS":""}\n---\n' },
				],
			},
			"Objects: Report.",
		],
		[
			"a template that cannot be read",
			{ templates: [{ id: "t", objectId: "p", name: "Report", markdown: "---\n{\n---\n" }] },
			"The template of Report cannot be read, so it may use this property.",
		],
	])("does not delete a property used by %s", async (_, extra, said) => {
		const page = render({ app: fakeVault({}), payload: { ...dictionary, ...extra } });
		page.root.button("Delete property").fire("click");
		await vi.waitFor(() => expect(page.text()).toContain(said));
		expect(page.save).not.toHaveBeenCalled();
	});

	it("offers nothing for a type Obsidian has locked", async () => {
		const app = fakeVault(notes, { status: "multitext" });
		const isTypeLocked = vi.fn(() => true);
		Object.assign(app.metadataTypeManager!, { isTypeLocked });
		const page = render({ app });
		await page.scanned();
		expect(isTypeLocked).toHaveBeenCalledWith("status");
		expect(page.has("Apply type to Obsidian")).toBe(false);
	});

	it("reports failure when Obsidian keeps the old type", async () => {
		const app = fakeVault(notes, { status: "multitext" });
		app.metadataTypeManager!.setType = async () => {};
		const page = render({ app });
		await page.scanned();
		page.root.button("Apply type to Obsidian").fire("click");
		await answer("Apply");
		await vi.waitFor(() =>
			expect(page.text()).toContain("Obsidian did not change the property type."),
		);
		expect(page.text()).not.toContain("Obsidian type set to");
	});

	it("uses setUserType rather than the deprecated setType", async () => {
		const app = fakeVault(notes, { status: "multitext" });
		const assigned: Record<string, string> = {};
		const setUserType = vi.fn(async (name: string, widget: string) => {
			assigned[name] = widget;
		});
		Object.assign(app.metadataTypeManager!, {
			setUserType,
			getAssignedWidget: (name: string) => assigned[name] ?? null,
		});
		const setType = vi.spyOn(app.metadataTypeManager!, "setType");
		const page = render({ app });
		await page.scanned();
		page.root.button("Apply type to Obsidian").fire("click");
		await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
		expect(Modal.last!.contentEl.texts().join(" ")).toContain(
			"The type is currently automatic and becomes fixed.",
		);
		await answer("Apply");
		await vi.waitFor(() => expect(page.text()).toContain("Obsidian type set to text."));
		expect(setUserType).toHaveBeenCalledWith("status", "text");
		expect(setType).not.toHaveBeenCalled();
	});

	it("does not call an assigned type automatic", async () => {
		const app = fakeVault(notes, { status: "multitext" });
		Object.assign(app.metadataTypeManager!, { getUserAssignedWidget: () => "multitext" });
		const page = render({ app });
		await page.scanned();
		page.root.button("Apply type to Obsidian").fire("click");
		await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
		expect(Modal.last!.contentEl.texts().join(" ")).not.toContain("automatic");
		await answer("Cancel");
	});

	it("deletes an unused property after confirming", async () => {
		const page = render({ app: fakeVault({ "a.md": { other: 1 } }) });
		page.root.button("Delete property").fire("click");
		await answer("Delete");
		await vi.waitFor(() => expect(page.go).toHaveBeenCalledWith({ page: "properties" }));
		expect(page.payload().properties).toEqual([]);
		expect(page.forget).toHaveBeenCalled();
	});

	it("rechecks notes after the confirmation", async () => {
		const held: Record<string, Record<string, unknown>> = { "a.md": {} };
		const page = render({ app: fakeVault(held) });
		page.root.button("Delete property").fire("click");
		await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
		held["a.md"] = { STATUS: null };
		await answer("Delete");
		await vi.waitFor(() => expect(page.text()).toContain("Not deleted: this property is in use."));
		expect(page.save).not.toHaveBeenCalled();
	});

	it("rechecks the stored dictionary at delete time", async () => {
		const page = render({ app: fakeVault({}) });
		page.root.button("Delete property").fire("click");
		await vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
		page.replace({ ...dictionary, base: [{ ref: "s" }] });
		await answer("Delete");
		await vi.waitFor(() => expect(page.text()).toContain("Objects: Note standard."));
		expect(page.save).not.toHaveBeenCalled();
	});

	it("deletes nothing when a note could not be read", async () => {
		const app = fakeVault({ "a.md": {} });
		app.unread.add("a.md");
		const page = render({ app });
		page.root.button("Delete property").fire("click");
		await vi.waitFor(() =>
			expect(page.text()).toContain("Not deleted: 1 notes could not be read (a.md)."),
		);
		expect(page.save).not.toHaveBeenCalled();
	});
});
