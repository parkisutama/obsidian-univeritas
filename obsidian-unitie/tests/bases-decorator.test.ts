// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { at, must } from "./helpers/must";

vi.mock("obsidian", () => import("./helpers/obsidian"));

import type { BasesViewType, Dictionary, PropertyBasesDisplay } from "../src/domain/Model";
import { createBasesDecorator } from "../src/ui/BasesDecorator";
import { ElementStub } from "./helpers/dom";

const dictionary = (bases?: PropertyBasesDisplay): Dictionary => ({
	base: [],
	objects: [],
	templates: [],
	properties: [
		{
			id: "s",
			key: "Status",
			label: "Status",
			description: "Stage of work.",
			storage: "text",
			editor: "select",
			options: [
				{
					id: "a",
					value: "Active",
					label: "In progress",
					description: "Being worked on.",
					color: "green",
					icon: "lucide-play",
				},
				{ id: "b", value: "Done", color: "blue" },
			],
			...(bases ? { presentation: { bases } } : {}),
		},
		{
			id: "p",
			key: "priority",
			label: "Priority",
			storage: "text",
			editor: "select",
			options: [{ id: "c", value: "Active", color: "red" }],
		},
		{
			id: "l",
			key: "topics",
			label: "Topics",
			storage: "list",
			editor: "multi-select",
			options: [{ id: "d", value: "art", color: "pink" }],
		},
		{ id: "n", key: "done", label: "Progress", storage: "number", editor: "progress", options: [] },
		{
			id: "d",
			key: "due",
			label: "Due",
			description: "When it is due.",
			storage: "date",
			editor: "date",
			options: [],
			presentation: { dateFormat: "long" },
		},
		{
			id: "t",
			key: "labels",
			label: "Labels",
			storage: "tags",
			editor: "multi-select",
			options: [
				{ id: "e", value: "art", color: "pink" },
				{ id: "f", value: "music", color: "cyan" },
			],
		},
	],
});

class Observer {
	static all: Observer[] = [];
	connected = false;
	constructor(private readonly callback: (records: unknown[]) => void) {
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
	mutate(target: ElementStub): void {
		if (this.connected) this.callback([{ target, addedNodes: [] }]);
	}
}

type Values = Record<string, unknown>;

/** One view holding one row per note, shaped as Obsidian 1.16.2 shapes it. */
function basesView(type: BasesViewType, ids: string[], notes: Values[]) {
	const containerEl = new ElementStub();
	containerEl.isPage = true;
	const page = containerEl.createDiv({ cls: "bases-view" });
	const text = (value: unknown): string =>
		value === null || value === undefined ? "" : String(value);

	function row(values: Values) {
		const el = page.createDiv();
		const entry = {
			file: { extension: "md" },
			getRawProperty: (key: string) => values[key.toLowerCase()] ?? null,
		};
		const cells = ids.map((id) => {
			const value = values[id.replace(/^\w+\./, "").toLowerCase()];
			const holder = el.createDiv({ attr: type === "list" ? {} : { "data-property": id } });
			const labelEl = holder.createDiv({ cls: "bases-cards-label", text: id });
			const valueEl = holder.createDiv({
				cls: "value",
				text: Array.isArray(value) ? "" : text(value),
			});
			if (Array.isArray(value))
				for (const entry of value)
					valueEl.createSpan({
						cls: type === "table" ? "multi-select-pill" : "value-list-element",
						text: text(entry),
					});
			const renderer = {
				el: valueEl,
				val: type === "table" ? JSON.stringify(value ?? null) : undefined,
			};
			return type === "list"
				? { propertyId: id, el: valueEl, renderer }
				: { prop: id, el: holder, labelEl, renderer };
		});
		return {
			el,
			entry,
			height: 20,
			measured: true,
			...(type === "cards" ? { props: cells } : { cells }),
		};
	}

	const rows = notes.map(row);
	const head = page.createDiv();
	const header = { cells: ids.map((prop) => ({ prop, el: head.createDiv({ text: prop }) })) };
	const columnInfo: Record<string, { contentWidth: number; customWidth: number }> =
		Object.fromEntries(ids.map((id) => [id, { contentWidth: 50, customWidth: 0 }]));
	const view = {
		type,
		containerEl: page,
		queryController: {},
		updateVirtualDisplay: vi.fn(),
		...(type === "table"
			? { rows, header, columnInfo }
			: type === "cards"
				? { items: rows }
				: { groups: [{ rows, measured: true }] }),
	};
	const leafView = { containerEl, _children: [{ _children: [view] }] };
	const value = (note: number, id: string): ElementStub =>
		(rows[note] as unknown as { cells?: any[]; props?: any[] })[
			type === "cards" ? "props" : "cells"
		]![ids.indexOf(id)].renderer.el;
	return { containerEl, page, view, leafView, rows, header, columnInfo, value };
}

async function start(
	fixture: ReturnType<typeof basesView>,
	load: () => Promise<Dictionary | undefined> = async () => dictionary(),
) {
	const leaves = { bases: [{ view: fixture.leafView }] } as Record<string, unknown[]>;
	const app = { workspace: { getLeavesOfType: (type: string) => leaves[type] ?? [] } } as never;
	const decorator = createBasesDecorator(app, load);
	await decorator.reload();
	vi.runAllTimers();
	return { decorator, leaves };
}

const COLOR = "--unitie-bases-color";
const kind = (element: ElementStub): string | null => element.getAttribute("data-unitie-bases");
const added = (root: ElementStub): ElementStub[] =>
	root.querySelectorAll("[data-unitie-bases-mark]");
const untouched = (root: ElementStub): boolean =>
	root
		.all()
		.every(
			(element) =>
				!Object.keys(element.attrs).some(
					(name) => name.startsWith("data-unitie") || name === "aria-label",
				) && !(COLOR in element.style),
		);

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("MutationObserver", Observer);
	Observer.all = [];
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe.each(["table", "cards", "list"] as const)("styling in %s", (type) => {
	it("styles by key and stored value, so the same text in two properties differs", async () => {
		const fixture = basesView(
			type,
			["note.status", "note.priority"],
			[{ status: "Active", priority: "Active" }],
		);
		await start(fixture);
		expect(fixture.value(0, "note.status").style[COLOR]).toBe("var(--color-green)");
		expect(fixture.value(0, "note.priority").style[COLOR]).toBe("var(--color-red)");
		expect(
			at(fixture.value(0, "note.status").children, 0).querySelector(".unitie-icon")?.dataset.icon,
		).toBe("lucide-play");
	});

	it("leaves formula and file columns, unknown values and unmanaged properties native", async () => {
		const fixture = basesView(
			type,
			["formula.status", "file.status", "note.status", "note.other"],
			[{ status: "Active" }, { status: "Foreign", other: "Active" }, { status: null }],
		);
		await start(fixture);
		for (const id of ["formula.status", "file.status"])
			expect(untouched(fixture.value(0, id))).toBe(true);
		for (const note of [1, 2]) expect(untouched(fixture.value(note, "note.status"))).toBe(true);
		expect(untouched(fixture.value(1, "note.other"))).toBe(true);
	});

	it("marks only the list entries that have an option", async () => {
		const fixture = basesView(type, ["note.topics"], [{ topics: ["other", "art"] }]);
		await start(fixture);
		const [other, art] = fixture.value(0, "note.topics").children;
		expect([kind(must(other)), kind(must(art))]).toEqual([null, "badge"]);
	});

	it("shows progress from 0 and formatted dates, and leaves invalid ones native", async () => {
		const fixture = basesView(
			type,
			["note.done", "note.due"],
			[
				{ done: 0, due: "2026-01-01" },
				{ done: 120, due: "2026-02-30" },
			],
		);
		await start(fixture);
		expect(
			fixture
				.value(0, "note.done")
				.all()
				.find((element) => element.tag === "progress")?.attrs.value,
		).toBe("0");
		expect(at(added(fixture.value(0, "note.due")), 0).text).toContain("2026");
		expect(untouched(fixture.value(1, "note.done"))).toBe(true);
		expect(untouched(fixture.value(1, "note.due"))).toBe(true);
	});

	it("follows the per-view setting", async () => {
		const hidden = basesView(
			type,
			["note.status", "note.priority"],
			[{ status: "Active", priority: "Active" }],
		);
		await start(hidden, async () => dictionary({ hiddenIn: [type] }));
		expect(untouched(hidden.value(0, "note.status"))).toBe(true);
		expect(kind(hidden.value(0, "note.priority"))).toBe("badge");
	});

	it("removes everything it added when unloaded", async () => {
		const fixture = basesView(
			type,
			["note.status", "note.topics", "note.done", "note.due"],
			[{ status: "Active", topics: ["art"], done: 50, due: "2026-01-01" }],
		);
		const { decorator } = await start(fixture);
		expect(untouched(fixture.containerEl)).toBe(false);
		decorator.destroy();
		expect(untouched(fixture.containerEl)).toBe(true);
		expect(fixture.value(0, "note.status").children).toEqual([]);
		at(Observer.all, 0).mutate(fixture.page);
		vi.runAllTimers();
		expect(untouched(fixture.containerEl)).toBe(true);
	});
});

describe("Bases lifecycle", () => {
	it("restyles a reused row before the next paint and never marks it twice", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		await start(fixture);
		const cell = fixture.value(0, "note.status");
		at(Observer.all, 0).mutate(fixture.page);
		expect(added(cell)).toHaveLength(1);
		// Obsidian empties the element and renders the next note's value into it.
		cell.empty();
		(fixture.rows[0] as any).cells[0].renderer.val = JSON.stringify("Done");
		at(Observer.all, 0).mutate(cell);
		expect(cell.style[COLOR]).toBe("var(--color-blue)");
		expect(added(cell)).toHaveLength(0);
		(fixture.rows[0] as any).cells[0].renderer.val = JSON.stringify("Foreign");
		at(Observer.all, 0).mutate(cell);
		expect(untouched(cell)).toBe(true);
	});

	it("strips a row that leaves the page, so the pool stays native", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		await start(fixture);
		at(fixture.rows, 0).el.remove();
		at(Observer.all, 0).mutate(fixture.page);
		expect(untouched(at(fixture.rows, 0).el)).toBe(true);
	});

	it("ignores changes outside Bases, and follows an edit that replaces no element", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		await start(fixture);
		const cell = fixture.value(0, "note.status");
		(fixture.rows[0] as any).cells[0].renderer.val = JSON.stringify("Done");
		at(Observer.all, 0).mutate(fixture.containerEl.createDiv());
		expect(cell.style[COLOR]).toBe("var(--color-green)");
		fixture.containerEl.fire("focusout");
		vi.runAllTimers();
		expect(cell.style[COLOR]).toBe("var(--color-blue)");
	});

	it("marks no list entry while the editor and the stored list differ", async () => {
		const fixture = basesView("table", ["note.topics"], [{ topics: ["art"] }]);
		await start(fixture);
		const cell = fixture.value(0, "note.topics");
		cell.createSpan({ cls: "multi-select-pill", text: "new" });
		at(Observer.all, 0).mutate(cell);
		expect(untouched(cell)).toBe(true);
	});

	it("skips a cell whose own marking disagrees with the view", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		(fixture.rows[0] as any).cells[0].el.attrs["data-property"] = "note.other";
		await start(fixture);
		expect(untouched(fixture.value(0, "note.status"))).toBe(true);
	});

	it("applies a changed dictionary and turns native again without one", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		let current: Dictionary | undefined = dictionary();
		const { decorator } = await start(fixture, async () => current);
		current = dictionary({ style: "dot" });
		await decorator.reload();
		vi.runAllTimers();
		expect(kind(fixture.value(0, "note.status"))).toBe("dot");
		expect(
			at(added(fixture.value(0, "note.status")), 0).querySelector(".unitie-dot"),
		).not.toBeNull();
		current = undefined;
		await decorator.reload();
		vi.runAllTimers();
		expect(untouched(fixture.containerEl)).toBe(true);
	});

	it("releases a closed view", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		const { decorator, leaves } = await start(fixture);
		leaves.bases = [];
		decorator.attach();
		expect(at(Observer.all, 0).connected).toBe(false);
		expect(untouched(fixture.containerEl)).toBe(true);
	});

	it("stays native and reports once when Obsidian's view has another shape", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		(fixture.rows[0] as any).cells[0].renderer.val = "{not json";
		await start(fixture);
		at(Observer.all, 0).mutate(fixture.page);
		expect(error).toHaveBeenCalledOnce();
		expect(untouched(fixture.containerEl)).toBe(true);
		error.mockRestore();
	});
});

describe("room and descriptions", () => {
	it("widens only automatic columns, in memory, and gives the width back", async () => {
		const fixture = basesView(
			"table",
			["note.status", "note.priority", "note.other"],
			[{ status: "Active" }],
		);
		must(fixture.columnInfo["note.priority"]).customWidth = 200;
		const { decorator } = await start(fixture);
		const info = fixture.columnInfo;
		expect(must(info["note.status"]).contentWidth).toBeGreaterThan(50);
		expect(must(info["note.other"]).contentWidth).toBe(50);
		expect(must(info["note.priority"]).customWidth).toBe(200);
		const given = must(info["note.status"]).contentWidth;
		at(Observer.all, 0).mutate(fixture.page);
		expect(must(info["note.status"]).contentWidth).toBe(given);
		expect(fixture.view.updateVirtualDisplay).toHaveBeenCalledTimes(1);
		decorator.destroy();
		expect(must(info["note.status"]).contentWidth).toBe(50);
	});

	it("gives List the new height of a row that changed size, and has it place the rows again", async () => {
		const fixture = basesView(
			"list",
			["note.status"],
			[{ status: "Active" }, { status: "Active" }],
		);
		at(fixture.rows, 0).el.height = 20;
		at(fixture.rows, 1).el.height = 40;
		await start(fixture);
		expect(fixture.rows.map((row) => row.height)).toEqual([20, 40]);
		expect(fixture.view.updateVirtualDisplay).toHaveBeenCalledWith(true);
	});

	it("leaves placing to List while it is still measuring", async () => {
		const fixture = basesView("list", ["note.status"], [{ status: "Active" }]);
		at(fixture.rows, 0).el.height = 40;
		(fixture.view as any).groups[0].measured = false;
		await start(fixture);
		expect(at(fixture.rows, 0).height).toBe(40);
		expect(fixture.view.updateVirtualDisplay).not.toHaveBeenCalled();
	});

	it("describes the value on the value and the property on its header or label", async () => {
		const table = basesView(
			"table",
			["note.status", "note.priority"],
			[{ status: "Active", priority: "Active" }],
		);
		await start(table);
		expect(table.value(0, "note.status").attrs["aria-label"]).toBe("In progress\nBeing worked on.");
		expect(at(table.header.cells, 0).el.attrs["aria-label"]).toBe("Status\nStage of work.");
		expect(at(table.header.cells, 1).el.attrs["aria-label"]).toBeUndefined();
		const list = basesView(
			"list",
			["note.status", "note.due", "note.done"],
			[{ status: "Done", due: "2026-01-01", done: 5 }],
		);
		await start(list);
		expect(list.value(0, "note.status").attrs["aria-label"]).toBe("Done\nStage of work.");
		expect(list.value(0, "note.due").attrs["aria-label"]).toBe("Due\nWhen it is due.");
		expect(list.value(0, "note.done").attrs["aria-label"]).toBeUndefined();
	});
});

describe("List heights", () => {
	it("never stores the height of a hidden List, and corrects it once it is on screen", async () => {
		const fixture = basesView("list", ["note.status"], [{ status: "Active" }]);
		const row = fixture.rows[0];
		must(row).el.height = 0;
		const { decorator } = await start(fixture);
		expect(must(row).height).toBe(20);
		expect(fixture.view.updateVirtualDisplay).not.toHaveBeenCalled();
		must(row).el.height = 40;
		decorator.attach();
		vi.runAllTimers();
		expect(must(row).height).toBe(40);
		expect(fixture.view.updateVirtualDisplay).toHaveBeenCalledWith(true);
		const measure = vi.spyOn(must(row).el, "getBoundingClientRect");
		decorator.refresh();
		vi.runAllTimers();
		expect(measure).not.toHaveBeenCalled();
	});

	it.each([
		["styling is switched off", dictionary({ hiddenIn: ["list"] })],
		["the dictionary is unavailable", undefined],
	])("measures rows again when %s", async (_, next) => {
		const fixture = basesView("list", ["note.status"], [{ status: "Active" }]);
		at(fixture.rows, 0).el.height = 40;
		let current: Dictionary | undefined = dictionary();
		const { decorator } = await start(fixture, async () => current);
		expect(at(fixture.rows, 0).height).toBe(40);
		current = next;
		at(fixture.rows, 0).el.height = 20;
		await decorator.reload();
		vi.runAllTimers();
		expect(at(fixture.rows, 0).height).toBe(20);
	});
});

describe("unrecognized shapes", () => {
	let error: ReturnType<typeof vi.spyOn>;
	beforeEach(() => {
		error = vi.spyOn(console, "error").mockImplementation(() => {});
	});
	afterEach(() => {
		error.mockRestore();
	});

	async function startTwo() {
		const broken = basesView("list", ["note.status"], [{ status: "Active" }]);
		const fine = basesView("table", ["note.status"], [{ status: "Active" }]);
		const started = await start(broken);
		started.leaves.bases = [{ view: broken.leafView }, { view: fine.leafView }];
		started.decorator.attach();
		vi.runAllTimers();
		(broken.view as any).groups = {};
		return { broken, fine, ...started };
	}

	function expectReleased({ broken, fine }: Awaited<ReturnType<typeof startTwo>>): void {
		expect(Observer.all.map((observer) => observer.connected)).toEqual([false, false]);
		expect(untouched(broken.containerEl)).toBe(true);
		expect(untouched(fine.containerEl)).toBe(true);
		expect(must(fine.columnInfo["note.status"]).contentWidth).toBe(50);
		expect(error).toHaveBeenCalledOnce();
	}

	it("unloads every view even when one cannot be restored", async () => {
		const both = await startTwo();
		expect(() => both.decorator.destroy()).not.toThrow();
		expectReleased(both);
		// A callback already queued by the browser.
		at(Observer.all, 1).connected = true;
		at(Observer.all, 1).mutate(both.fine.page);
		expect(untouched(both.fine.containerEl)).toBe(true);
	});

	it("releases every closed view even when one cannot be restored", async () => {
		const both = await startTwo();
		both.leaves.bases = [];
		expect(() => both.decorator.attach()).not.toThrow();
		expectReleased(both);
	});

	it("survives a row that cannot be measured", async () => {
		const fixture = basesView("list", ["note.status"], [{ status: "Active" }]);
		at(fixture.rows, 0).el.getBoundingClientRect = () => {
			throw new Error("shape");
		};
		const { decorator } = await start(fixture);
		at(Observer.all, 0).mutate(fixture.page);
		expect(() => decorator.destroy()).not.toThrow();
		expect(error).toHaveBeenCalledOnce();
	});

	it("leaves nothing styled in a view that fails partway", async () => {
		const fixture = basesView("table", ["note.status"], [{ status: "Active" }]);
		Object.defineProperty(fixture.header, "cells", {
			get() {
				throw new Error("shape");
			},
		});
		await start(fixture);
		expect(untouched(fixture.containerEl)).toBe(true);
		expect(fixture.value(0, "note.status").children).toEqual([]);
		expect(must(fixture.columnInfo["note.status"]).contentWidth).toBe(50);
		expect(error).toHaveBeenCalledOnce();
	});
});

describe("tags written as one string", () => {
	it("does not style the whole element after the first of several tags", async () => {
		const fixture = basesView(
			"table",
			["note.labels"],
			[{ labels: "art, music" }, { labels: "art" }],
		);
		await start(fixture);
		expect(untouched(fixture.value(0, "note.labels"))).toBe(true);
		expect(kind(fixture.value(1, "note.labels"))).toBe("badge");
	});
});
