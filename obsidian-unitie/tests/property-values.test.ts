// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { at, must } from "./helpers/must";

vi.mock("obsidian", () => import("./helpers/obsidian"));

import type { Dictionary } from "../src/domain/Model";
import { createValueDecorator, setPropertyValue } from "../src/ui/PropertyValues";
import { ElementStub } from "./helpers/dom";
import { FuzzySuggestModal, Notice, TFile } from "./helpers/obsidian";

const dictionary: Dictionary = {
	base: [],
	objects: [],
	templates: [],
	properties: [
		{
			id: "s",
			key: "Status",
			label: "Status",
			storage: "text",
			editor: "select",
			options: [
				{ id: "a", value: "Planned", color: "blue", icon: "lucide-clock" },
				{ id: "b", value: "Done", label: "Finished", description: "All work ended" },
				{ id: "c", value: "Old", color: "red", archived: true },
			],
		},
		{
			id: "t",
			key: "topics",
			label: "Topics",
			storage: "list",
			editor: "multi-select",
			options: [{ id: "d", value: "art", color: "#123456", icon: "lucide-flag" }],
		},
		{ id: "n", key: "title", label: "Title", storage: "text", editor: "text", options: [] },
	],
};

class Observer {
	static all: Observer[] = [];
	connected = false;
	constructor(private readonly callback: () => void) {
		Observer.all.push(this);
	}
	observe(): void {
		this.connected = true;
	}
	disconnect(): void {
		this.connected = false;
	}
	takeRecords(): [] {
		return [];
	}
	mutate(): void {
		if (this.connected) this.callback();
	}
}

function textRow(container: ElementStub, key: string, value: string) {
	const row = container.createDiv({ cls: "metadata-property", attr: { "data-property-key": key } });
	const input = row
		.createDiv({ cls: "metadata-property-value" })
		.createDiv({ cls: "metadata-input-longtext", text: value, attr: { contenteditable: "true" } });
	return { row, input };
}

function listRow(container: ElementStub, key: string, values: string[]) {
	const row = container.createDiv({ cls: "metadata-property", attr: { "data-property-key": key } });
	const box = row
		.createDiv({ cls: "metadata-property-value" })
		.createDiv({ cls: "multi-select-container" });
	const pills = values.map((value) => {
		const pill = box.createDiv({ cls: "multi-select-pill" });
		pill.createDiv({ cls: "multi-select-pill-content" }).createSpan({ text: value });
		return pill;
	});
	return { row, box, pills };
}

function file(path: string): TFile {
	return Object.assign(new TFile(), { path, extension: "md" });
}

function fixture(frontmatter: Record<string, unknown> = { Status: "Planned", topics: ["mine"] }) {
	const containerEl = new ElementStub();
	const note = file("a.md");
	const view: { containerEl: ElementStub; file: TFile | null } = { containerEl, file: note };
	const leaves: Record<string, unknown[]> = { markdown: [{ view }], "file-properties": [] };
	const processFrontMatter = vi.fn(
		async (_file: unknown, change: (data: Record<string, unknown>) => void) => change(frontmatter),
	);
	const app = {
		workspace: { getLeavesOfType: (type: string) => leaves[type] ?? [], getActiveFile: () => note },
		metadataCache: { getFileCache: () => ({ frontmatter }) },
		fileManager: { processFrontMatter },
	} as never;
	return { app, containerEl, view, leaves, note, frontmatter, processFrontMatter };
}

async function start(
	app: never,
	load: () => Promise<Dictionary | undefined> = async () => dictionary,
) {
	const decorator = createValueDecorator(app, load);
	await decorator.reload();
	vi.runAllTimers();
	return decorator;
}

const buttons = (root: ElementStub) => root.querySelectorAll(".unitie-value-button");
const picker = () => FuzzySuggestModal.last as any;

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("MutationObserver", Observer);
	Observer.all = [];
	FuzzySuggestModal.last = undefined;
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe("value decoration", () => {
	it("colours a registered value and adds a labelled button without touching the editable text", async () => {
		const { app, containerEl } = fixture();
		const { row, input } = textRow(containerEl, "status", "Planned");
		await start(app);

		expect(input.textContent).toBe("Planned");
		expect(input.children).toHaveLength(0);
		expect(input.style["--unitie-value-color"]).toBe("var(--color-blue)");
		const [button] = buttons(row);
		expect(must(button).attrs["aria-label"]).toBe("Choose value for Status");
		expect(must(button).tag).toBe("button");
		expect(must(button).querySelector(".unitie-dot")).toBeTruthy();
		expect(must(button).querySelector(".unitie-icon")?.dataset.icon).toBe("lucide-clock");
		expect(must(button).parentElement).toBe(row);
	});

	it("styles list pills, including nothing for unregistered ones", async () => {
		const { app, containerEl } = fixture();
		const { row, pills } = listRow(containerEl, "topics", ["art", "mine"]);
		await start(app);

		expect(at(pills, 0).style["--unitie-value-color"]).toBe("#123456");
		expect(at(pills, 0).querySelector(".unitie-icon")?.dataset.icon).toBe("lucide-flag");
		expect(at(pills, 0).querySelector(".multi-select-pill-content")?.textContent).toBe("art");
		expect(at(pills, 1).attrs).toEqual({});
		expect(at(pills, 1).children).toHaveLength(1);
		expect(buttons(row)).toHaveLength(1);
	});

	it("styles archived values and leaves other rows alone", async () => {
		const { app, containerEl } = fixture();
		const { input } = textRow(containerEl, "status", "Old");
		const other = textRow(containerEl, "title", "Planned");
		await start(app);

		expect(input.style["--unitie-value-color"]).toBe("var(--color-red)");
		expect(other.row.all()).toHaveLength(3);
		expect(other.input.attrs).toEqual({ contenteditable: "true" });
	});

	it("is idempotent, follows edits and restores rows Obsidian re-renders", async () => {
		const { app, containerEl } = fixture();
		const { row, input } = textRow(containerEl, "status", "Planned");
		await start(app);
		const [button] = buttons(row);
		const mark = must(button).children[0];

		at(Observer.all, 0).mutate();
		vi.runAllTimers();
		expect(buttons(row)).toEqual([button]);
		expect(must(button).children[0]).toBe(mark);

		input.setText("something else");
		at(Observer.all, 0).mutate();
		vi.runAllTimers();
		expect(input.style["--unitie-value-color"]).toBeUndefined();
		expect(input.attrs).toEqual({ contenteditable: "true" });
		expect(must(button).querySelector(".unitie-dot")).toBeNull();

		must(button).remove();
		at(Observer.all, 0).mutate();
		at(Observer.all, 0).mutate();
		vi.runAllTimers();
		expect(buttons(row)).toHaveLength(1);
	});

	it("adds no button without a file, and none inside an embedded note", async () => {
		const { app, containerEl, view } = fixture();
		view.file = null;
		textRow(containerEl, "status", "Planned");
		textRow(containerEl.createDiv({ cls: "markdown-embed" }), "status", "Planned");
		const decorator = await start(app);
		expect(buttons(containerEl)).toHaveLength(0);

		view.file = file("b.md");
		decorator.attach();
		vi.runAllTimers();
		expect(buttons(containerEl)).toHaveLength(1);
	});

	it("covers the file properties view and stops watching closed views", async () => {
		const { app, containerEl, leaves, note } = fixture();
		const side = new ElementStub();
		const { row } = textRow(side, "status", "Planned");
		leaves["file-properties"] = [{ view: { containerEl: side, file: note } }];
		textRow(containerEl, "status", "Planned");
		const decorator = await start(app);
		expect(buttons(row)).toHaveLength(1);

		leaves["file-properties"] = [];
		decorator.attach();
		vi.runAllTimers();
		expect(buttons(row)).toHaveLength(0);
		expect(Observer.all.filter((observer) => observer.connected)).toHaveLength(1);
	});

	it("removes everything on destroy and ignores later changes", async () => {
		const { app, containerEl } = fixture();
		const single = textRow(containerEl, "status", "Planned");
		const many = listRow(containerEl, "topics", ["art"]);
		const decorator = await start(app);
		decorator.destroy();
		at(Observer.all, 0).mutate();
		vi.runAllTimers();

		expect(buttons(containerEl)).toHaveLength(0);
		expect(containerEl.querySelectorAll(".unitie-value-mark")).toHaveLength(0);
		for (const element of [single.input, many.pills[0]]) {
			expect(must(element).attrs["data-unitie-value"]).toBeUndefined();
			expect(must(element).style["--unitie-value-color"]).toBeUndefined();
		}
		expect(at(Observer.all, 0).connected).toBe(false);
	});

	it("does nothing when the dictionary cannot be loaded", async () => {
		const { app, containerEl } = fixture();
		textRow(containerEl, "status", "Planned");
		await start(app, async () => {
			throw new Error("broken");
		});
		expect(buttons(containerEl)).toHaveLength(0);
	});

	it("follows a changed dictionary", async () => {
		const { app, containerEl } = fixture();
		const { input } = textRow(containerEl, "status", "Planned");
		let current = dictionary;
		const decorator = await start(app, async () => current);
		current = { ...dictionary, properties: [] };
		await decorator.reload();
		vi.runAllTimers();
		expect(buttons(containerEl)).toHaveLength(0);
		expect(input.style["--unitie-value-color"]).toBeUndefined();
	});
});

/** Choose as the user does: Obsidian closes the modal before it reports the item. */
const choose = (modal: any, index: number) =>
	modal.selectSuggestion({ item: modal.getItems()[index] }, {});

describe("focus around a pick", () => {
	function focused(container: ElementStub) {
		const { row, input } = textRow(container, "status", "Planned");
		const document: { activeElement: unknown } = { activeElement: input };
		const blur = vi.fn(() => {
			document.activeElement = null;
		});
		Object.assign(input, { blur });
		vi.stubGlobal("activeDocument", document);
		return { row, input, blur };
	}

	it("leaves an edited value before writing, then focuses the row button", async () => {
		const { app, containerEl, processFrontMatter } = fixture();
		const { row, blur } = focused(containerEl);
		await start(app);
		const [button] = buttons(row);
		must(button).fire("click");
		const modal = picker();
		choose(modal, 1);

		expect(modal.shouldRestoreSelection).toBe(false);
		expect(blur.mock.invocationCallOrder[0]).toBeLessThan(
			at(processFrontMatter.mock.invocationCallOrder, 0),
		);
		expect(must(button).focused).toBe(true);
	});

	it("does the same from the command, for both pickers", async () => {
		const { app, containerEl, note, processFrontMatter } = fixture();
		const { row, blur } = focused(containerEl);
		await start(app);
		setPropertyValue(app, dictionary, note as never);
		const properties = picker();
		choose(properties, 0);
		const values = picker();
		choose(values, 1);

		expect([properties.shouldRestoreSelection, values.shouldRestoreSelection]).toEqual([
			false,
			false,
		]);
		expect(blur.mock.invocationCallOrder[0]).toBeLessThan(
			at(processFrontMatter.mock.invocationCallOrder, 0),
		);
		expect(at(buttons(row), 0).focused).toBe(true);
	});

	it("restores focus as usual when the picker is dismissed", async () => {
		const { app, containerEl } = fixture();
		const { row } = textRow(containerEl, "status", "Planned");
		await start(app);
		at(buttons(row), 0).fire("click");
		picker().close();
		expect(picker().shouldRestoreSelection).toBe(true);
	});
});

describe("picker limits", () => {
	it.each(["number", "date", "datetime", "checkbox"] as const)(
		"offers nothing for %s storage",
		async (storage) => {
			const { app, containerEl, note } = fixture();
			const other = { ...dictionary, properties: [{ ...at(dictionary.properties, 0), storage }] };
			const { row } = textRow(containerEl, "status", "Planned");
			await start(app, async () => other);
			expect(buttons(row)).toHaveLength(0);
			Notice.messages = [];
			setPropertyValue(app, other, note as never);
			expect(FuzzySuggestModal.last).toBeUndefined();
			expect(Notice.messages).toHaveLength(1);
		},
	);

	it("closes an open picker on destroy", async () => {
		const { app, containerEl } = fixture();
		const { row } = textRow(containerEl, "status", "Planned");
		const decorator = await start(app);
		at(buttons(row), 0).fire("click");
		decorator.destroy();
		expect(picker().isOpen).toBe(false);
	});

	it("refuses a note with two spellings of the key", async () => {
		const { app, containerEl, processFrontMatter } = fixture({ status: "Planned", Status: "Done" });
		const { row } = textRow(containerEl, "status", "Planned");
		await start(app);
		Notice.messages = [];
		at(buttons(row), 0).fire("click");
		expect(FuzzySuggestModal.last).toBeUndefined();
		expect(Notice.messages[0]).toContain("status, Status");
		expect(processFrontMatter).not.toHaveBeenCalled();
	});
});

describe("picking a value", () => {
	it("offers non-archived values and clearing, and writes only on choice", async () => {
		const { app, containerEl, note, frontmatter, processFrontMatter } = fixture();
		const { row } = textRow(containerEl, "status", "Planned");
		await start(app);
		at(buttons(row), 0).fire("click");

		const modal = picker();
		const items = modal.getItems();
		expect(items.map((item: unknown) => modal.getItemText(item))).toEqual([
			"Planned",
			"Finished Done All work ended",
			"Clear value",
		]);
		const suggestion = new ElementStub();
		modal.renderSuggestion({ item: items[1] }, suggestion);
		expect(suggestion.texts()).toEqual(["Finished", "Done", "All work ended"]);
		expect(processFrontMatter).not.toHaveBeenCalled();

		modal.onChooseItem(items[1]);
		expect(at(processFrontMatter.mock.calls, 0)[0]).toBe(note);
		expect(frontmatter.Status).toBe("Done");
	});

	it("toggles a list value into the file belonging to the view", async () => {
		const { app, containerEl, view, frontmatter, processFrontMatter } = fixture();
		const { row } = listRow(containerEl, "topics", ["mine"]);
		await start(app);
		view.file = file("b.md");
		at(buttons(row), 0).fire("click");
		picker().onChooseItem(picker().getItems()[0]);

		expect(at(processFrontMatter.mock.calls, 0)[0]).toBe(view.file);
		expect(frontmatter.topics).toEqual(["mine", "art"]);
	});

	it("asks for the property first from the command", async () => {
		const { app, note, frontmatter } = fixture();
		setPropertyValue(app, dictionary, note as never);
		const properties = picker();
		expect(properties.getItems().map((item: unknown) => properties.getItemText(item))).toEqual([
			"Status Status",
			"Topics topics",
		]);
		properties.onChooseItem(properties.getItems()[0]);
		picker().onChooseItem(picker().getItems()[1]);
		expect(frontmatter.Status).toBe("Done");
	});

	it("reveals hidden properties on command and restores visibility classes on cleanup", async () => {
		const { app, containerEl } = fixture({ Status: "Planned" });
		const { row } = textRow(containerEl, "status", "Planned");
		const configured: Dictionary = {
			...dictionary,
			properties: dictionary.properties.map((property) =>
				property.key === "Status"
					? { ...property, presentation: { visibility: "hidden" as const } }
					: property,
			),
		};
		const decorator = await start(app, async () => configured);
		expect(row.classes).toContain("unitie-property-hidden");

		decorator.toggleHiddenProperties();
		expect(row.classes).not.toContain("unitie-property-hidden");
		decorator.toggleHiddenProperties();
		expect(row.classes).toContain("unitie-property-hidden");

		decorator.destroy();
		expect(row.classes).not.toContain("unitie-property-hidden");
	});

	it("decorates numeric and date properties without adding controls to native editors", async () => {
		const { app, containerEl } = fixture();
		const progressRow = containerEl.createDiv({
			cls: "metadata-property",
			attr: { "data-property-key": "progress" },
		});
		const progressValue = progressRow.createDiv({ cls: "metadata-property-value" });
		const number = progressValue.createEl("input", { attr: { type: "number" }, value: "50" });
		const dateRow = containerEl.createDiv({
			cls: "metadata-property",
			attr: { "data-property-key": "due" },
		});
		const dateValue = dateRow.createDiv({ cls: "metadata-property-value" });
		const dateInput = dateValue.createEl("input", { attr: { type: "date" }, value: "2025-01-01" });
		const configured: Dictionary = {
			...dictionary,
			properties: [
				...dictionary.properties,
				{
					id: "progress",
					key: "progress",
					label: "Progress",
					storage: "number",
					editor: "progress",
					options: [],
				},
				{
					id: "due",
					key: "due",
					label: "Due",
					storage: "date",
					editor: "date",
					options: [],
					presentation: { dateFormat: "iso" },
				},
			],
		};
		const decorator = await start(app, async () => configured);

		expect(progressRow.all().some((element) => element.tag === "progress")).toBe(true);
		expect(dateRow.textContent).toContain("2025-01-01");
		expect(progressValue.children).toEqual([number]);
		expect(dateValue.children).toEqual([dateInput]);
		number.value = "100";
		progressRow.fire("input");
		vi.runAllTimers();
		expect(progressRow.all().find((element) => element.tag === "progress")?.attrs.value).toBe(
			"100",
		);
		decorator.destroy();
		expect(progressRow.all().some((element) => element.tag === "progress")).toBe(false);
		expect(dateRow.textContent).toBe("");
	});
});

describe("picking an icon", () => {
	const configured: Dictionary = {
		...dictionary,
		properties: [
			{ id: "icon", key: "icon", label: "Icon", storage: "text", editor: "icon", options: [] },
		],
	};

	async function startIcon(current: unknown, text = "") {
		const context = fixture({ icon: current, title: "Mine" });
		const { row, input } = textRow(context.containerEl, "icon", text);
		const decorator = await start(context.app, async () => configured);
		const button = at(buttons(row), 0);
		return { ...context, decorator, input, button };
	}

	it.each(["", undefined])(
		"opens the icon search from an icon property with value %s",
		async (current) => {
			const { button, frontmatter, processFrontMatter } = await startIcon(current);
			if (current === undefined) delete frontmatter.icon;
			button.fire("click");
			const modal = picker();
			expect(processFrontMatter).not.toHaveBeenCalled();
			choose(modal, modal.getItems().indexOf("lucide-clock"));

			expect(frontmatter).toEqual({ icon: "clock", title: "Mine" });
			expect(modal.shouldRestoreSelection).toBe(false);
			expect(button.focused).toBe(true);
		},
	);

	it("draws the current icon on the button", async () => {
		const { button, input } = await startIcon("clock", "clock");
		expect(button.querySelector(".unitie-icon")?.dataset.icon).toBe("clock");

		input.setText("no-such-icon");
		at(Observer.all, 0).mutate();
		vi.runAllTimers();
		expect(button.children).toEqual([button.querySelector(".unitie-value-chevron")]);
		expect(input.textContent).toBe("no-such-icon");
	});

	it.each(["clock", "", undefined])("clears an icon from %s", async (current) => {
		const { button, frontmatter } = await startIcon(current, current);
		if (current === undefined) delete frontmatter.icon;
		button.fire("click");
		const modal = picker();
		expect(modal.getItemText(at(modal.getItems(), 0))).toBe("Clear value");
		choose(modal, 0);
		expect(frontmatter).toEqual({ icon: null, title: "Mine" });
	});

	it.each([
		{ value: ["a", "b"], type: "list" },
		{ value: 123, type: "number" },
	])("leaves an icon $type alone", async ({ value }) => {
		const { button, frontmatter } = await startIcon(value);
		Notice.messages = [];
		button.fire("click");
		const modal = picker();
		choose(modal, modal.getItems().indexOf("lucide-clock"));
		await Promise.resolve();

		expect(frontmatter).toEqual({ icon: value, title: "Mine" });
		expect(Notice.messages[0]).toContain('The "icon" property must contain text');
	});

	it("rechecks the current value when it changes type while the search is open", async () => {
		const { button, frontmatter } = await startIcon("clock", "clock");
		Notice.messages = [];
		button.fire("click");
		frontmatter.icon = ["new"];
		choose(picker(), 0);
		await Promise.resolve();

		expect(frontmatter).toEqual({ icon: ["new"], title: "Mine" });
		expect(Notice.messages[0]).toContain('The "icon" property must contain text');
	});

	it("offers icon properties in the command", async () => {
		const { app, note, frontmatter } = fixture({ Icon: "clock" });
		setPropertyValue(app, configured, note as never);
		const properties = picker();
		expect(properties.getItemText(at(properties.getItems(), 0))).toBe("Icon icon");
		choose(properties, 0);

		const modal = picker();
		expect(modal).not.toBe(properties);
		choose(modal, modal.getItems().indexOf("custom-mark"));
		expect(frontmatter).toEqual({ Icon: "custom-mark" });
	});

	it("closes the icon search on unload", async () => {
		const { button, decorator } = await startIcon("");
		button.fire("click");
		const modal = picker();
		expect(modal.isOpen).toBe(true);
		decorator.destroy();
		expect(modal.isOpen).toBe(false);
	});
});
