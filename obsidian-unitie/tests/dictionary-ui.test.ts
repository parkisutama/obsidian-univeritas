// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderDictionary } from "../src/ui/Dictionary";
import type { PageMemory } from "../src/ui/routes";
import { fakeContext } from "./helpers/context";
import { at } from "./helpers/must";
import { fakeVault } from "./helpers/vault";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const status = {
	id: "s",
	key: "status",
	label: "Status",
	guidance: "Stage of the work.",
	storage: "text" as const,
	editor: "select" as const,
	options: [
		{ id: "1", value: "planned", label: "Planned" },
		{ id: "2", value: "On hold" },
		{ id: "3", value: "Old", archived: true },
		{ id: "4", value: "Doing" },
		{ id: "5", value: "Done" },
	],
};
const due = {
	id: "d",
	key: "due",
	label: "Due",
	storage: "date" as const,
	editor: "date" as const,
	options: [],
};
const object = (id: string, name: string, uses: boolean) => ({
	id,
	name,
	marker: { key: "type", value: id },
	properties: uses ? [{ ref: "s" }] : [],
});
const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [status, due],
	objects: [object("p", "Project", true), object("t", "Task", true), object("b", "Book", false)],
};

function render(payload = dictionary, memory: PageMemory = {}) {
	const page = fakeContext(payload, memory);
	renderDictionary(page.element, page.context);
	const search = () => page.root.all().find((element) => element.attrs.type === "search")!;
	const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
	const form = () => page.root.all().find((element) => element.tag === "form")!;
	return { ...page, search, rows, form };
}

describe("properties page", () => {
	const classed = (root: { all(): any[] }, name: string) =>
		root
			.all()
			.filter((element) => element.classes.includes(name))
			.map((element) => element.text);

	it("keeps a card to its label, key when different, type and description", () => {
		const { root } = render({
			...emptyDictionary(),
			objects: dictionary.objects,
			properties: [{ ...status, key: "state" }, due],
		});
		const texts = root.texts();
		expect(classed(root, "unitie-row-title")).toEqual(["Status", "Due"]);
		expect(classed(root, "unitie-row-key")).toEqual(["state"]);
		expect(classed(root, "unitie-row-description")).toEqual(["Stage of the work."]);
		expect(classed(root, "unitie-row-meta")).toEqual(["text", "date"]);
		expect(texts.some((text) => /^(Values|Used by):/.test(text))).toBe(false);
	});

	it("badges only the exceptions", () => {
		expect(classed(render().root, "unitie-row-badge")).toEqual(["No description"]);
	});

	it("shows the property's icon, else a muted icon for its type", () => {
		const { rows } = render({
			...emptyDictionary(),
			properties: [
				{ ...due, icon: "clock" },
				{ ...status, options: [] },
			],
		});
		const icons = rows().map(
			(row) => row.all().find((element) => element.classes.includes("unitie-icon"))!,
		);
		expect(icons.map((icon) => icon.dataset.icon)).toEqual(["clock", "lucide-text"]);
		expect(icons.map((icon) => icon.classes.includes("unitie-type-icon"))).toEqual([false, true]);
	});

	it("opens a property and remembers the row", () => {
		const { rows, go, memory } = render();
		at(rows(), 1).fire("click");
		expect(go).toHaveBeenCalledWith({ page: "property", id: "d" });
		expect(memory.focus).toBe("d");
	});

	it("reveals the add form from the header action and focuses the key", () => {
		const { run, form, root } = render();
		expect(form().hidden).toBe(true);
		run("New property");
		expect(form().hidden).toBe(false);
		expect(root.field("Property key").focused).toBe(true);
	});

	it("goes to the property it added", async () => {
		const { root, form, save, go, payload } = render();
		root.field("Property key").value = "owner";
		root.field("Display label").value = "Owner";
		form().fire("submit");
		await vi.waitFor(() => expect(go).toHaveBeenCalled());
		expect(save).toHaveBeenCalledOnce();
		const added = payload().properties.at(-1)!;
		expect(added).toMatchObject({ key: "owner", label: "Owner" });
		expect(go).toHaveBeenCalledWith({ page: "property", id: added.id });
	});

	it("keeps what was typed when a property cannot be added", async () => {
		const { root, form, go, save } = render();
		root.field("Property key").value = "status";
		root.field("Display label").value = "Again";
		form().fire("submit");
		await vi.waitFor(() =>
			expect(root.texts()).toContain("A property with this key already exists."),
		);
		expect(root.field("Property key").value).toBe("status");
		expect(save).not.toHaveBeenCalled();
		expect(go).not.toHaveBeenCalled();
	});

	it("remembers the filter and applies it again", () => {
		const first = render();
		first.search().value = "due";
		first.search().fire("input");
		expect(first.memory.query).toBe("due");
		const again = render(dictionary, first.memory);
		expect(again.search().value).toBe("due");
		expect(again.rows().map((row) => row.dataset.rowId)).toEqual(["d"]);
	});

	it("focuses the remembered row", () => {
		expect(
			render(dictionary, { focus: "d" })
				.rows()
				.map((row) => row.focused),
		).toEqual([false, true]);
	});

	it("uses the remembered row focus once", () => {
		const memory: PageMemory = { focus: "d" };
		render(dictionary, memory);
		expect(
			render(dictionary, memory)
				.rows()
				.map((row) => row.focused),
		).toEqual([false, false]);
	});

	it("clears the filter after adding a property so it is not hidden", async () => {
		const memory: PageMemory = { query: "stat" };
		const { root, form, run, go } = render(dictionary, memory);
		run("New property");
		root.field("Property key").value = "owner";
		root.field("Display label").value = "Owner";
		form().fire("submit");
		await vi.waitFor(() => expect(go).toHaveBeenCalled());
		expect(memory.query).toBeUndefined();
	});
});

describe("properties page over the vault", () => {
	const vault = () =>
		fakeVault(
			{
				"a.md": { status: "planned", rating: 3 },
				"b.md": { status: "done", rating: 4, mood: "ok" },
				"c.md": { rating: 5 },
			},
			{ rating: "number", status: "text" },
		);

	function open(memory: PageMemory = {}, app: unknown = vault(), payload = dictionary) {
		const page = fakeContext(payload, memory);
		(page.context as { app: unknown }).app = app;
		renderDictionary(page.element, page.context);
		const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
		const titles = () =>
			rows().map(
				(row) => row.all().find((element) => element.classes.includes("unitie-row-title"))!.text,
			);
		const search = () => page.root.all().find((element) => element.attrs.type === "search")!;
		const scanned = () =>
			vi.waitFor(() => expect(page.root.texts().join("\n")).toMatch(/in 3 notes/));
		return { ...page, rows, titles, search, scanned };
	}

	it("shows the dictionary at once and adds the vault's properties after the scan", async () => {
		const page = open();
		expect(page.titles()).toEqual(["Status", "Due"]);
		await page.scanned();
		expect(page.titles()).toEqual(["Status", "Due", "rating", "mood"]);
		expect(page.root.texts()).toContain("4 properties in 3 notes.");
		const texts = page.root.texts();
		expect(texts).toContain("text · 2 notes");
		expect(texts).toContain("number · 3 notes");
		expect(texts).toContain("date · 0 notes");
		expect(texts).toContain("1 note");
		expect(texts).toContain("Unmanaged");
		expect(texts).toContain("No description");
		expect(
			at(page.rows(), 3)
				.all()
				.find((element) => element.classes.includes("unitie-type-icon"))?.dataset.icon,
		).toBe("lucide-help-circle");
	});

	it.each([
		["All", ["Status", "Due", "rating", "mood"]],
		["Managed", ["Status", "Due"]],
		["Unmanaged", ["rating", "mood"]],
		["Unused", ["Due"]],
		["No description", ["Due"]],
	])("filters by %s and remembers it", async (name, expected) => {
		const page = open();
		await page.scanned();
		page.root.button(name).fire("click");
		expect(page.titles()).toEqual(expected);
		expect(page.root.button(name).attrs["aria-pressed"]).toBe("true");
		const again = open(page.memory);
		await again.scanned();
		expect(again.titles()).toEqual(expected);
	});

	it("counts each filter, adding scan counts after the scan and ignoring the search", async () => {
		const page = open({ query: "status" });
		const counts = () =>
			page.root
				.all()
				.find((element) => element.classes.includes("unitie-filters"))!
				.children.map((button) => button.textContent);
		expect(counts()).toEqual(["All", "Managed 2", "Unmanaged", "Unused", "No description 1"]);
		await page.scanned();
		expect(counts()).toEqual(["All 4", "Managed 2", "Unmanaged 2", "Unused 1", "No description 1"]);
	});

	it("combines the filter with search and its shared-word suggestion", async () => {
		const page = open();
		await page.scanned();
		page.search().value = "rating_old";
		page.search().fire("input");
		expect(page.titles()).toEqual(["rating"]);
		page.root.button("Managed").fire("click");
		expect(page.titles()).toEqual([]);
		expect(page.root.texts()).toContain("No properties match.");
	});

	it("calls nothing unused before the scan finishes", async () => {
		const page = open({ filter: "unused" });
		expect(page.titles()).toEqual([]);
		await page.scanned();
		expect(page.titles()).toEqual(["Due"]);
	});

	it("focuses a remembered vault row once the scan has drawn it", async () => {
		const page = open({ focus: "vault:mood" });
		await page.scanned();
		expect(page.rows().map((row) => row.focused)).toEqual([false, false, false, true]);
	});

	it("opens an unmanaged property by its key and remembers the row", async () => {
		const page = open();
		await page.scanned();
		at(page.rows(), 2).fire("click");
		expect(page.go).toHaveBeenCalledWith({ page: "vaultProperty", key: "rating" });
		expect(page.memory.focus).toBe("vault:rating");
	});

	it("keeps a row focused when the scan redraws the list", async () => {
		const page = open();
		at(page.rows(), 1).focus();
		const before = page.rows()[1];
		await page.scanned();
		expect(page.rows()[1]).not.toBe(before);
		expect(at(page.rows(), 1).focused).toBe(true);
	});

	it("says when some notes were not read", async () => {
		const app = vault();
		app.unread.add("c.md");
		const page = open({}, app);
		await vi.waitFor(() =>
			expect(page.root.texts().join("\n")).toContain(
				"1 note could not be read, so counts may be low.",
			),
		);
	});

	it("keeps the dictionary list and says why when the scan fails", async () => {
		const page = open(
			{},
			{
				vault: {
					getMarkdownFiles: () => {
						throw new Error("Vault is busy.");
					},
				},
			},
		);
		await vi.waitFor(() =>
			expect(page.root.texts()).toContain(
				"Could not scan the vault: Vault is busy. Only the dictionary is shown.",
			),
		);
		expect(page.titles()).toEqual(["Status", "Due"]);
	});

	it("draws no scan result once the page is left", async () => {
		const page = open();
		page.leave();
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(page.titles()).toEqual(["Status", "Due"]);
		expect(page.root.texts().join("\n")).not.toMatch(/in 3 notes/);
	});
});
