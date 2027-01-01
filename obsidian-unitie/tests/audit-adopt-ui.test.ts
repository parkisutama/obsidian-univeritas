// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { at, must } from "./helpers/must";

vi.mock("obsidian", () => ({ setIcon: () => {} }));
vi.mock("../src/platform/MetadataIndex", () => ({
	scanMetadata: vi.fn(async () => [{ path: "a.md", frontmatter: { due: "2027-01-01" } }]),
}));

import { emptyDictionary } from "../src/domain/Model";
import { scanMetadata } from "../src/platform/MetadataIndex";
import { renderAuditPage } from "../src/ui/AuditPage";

class ElementStub {
	children: ElementStub[] = [];
	listeners = new Map<string, () => unknown>();
	disabled = false;
	hidden = false;
	value = "";
	attrs: Record<string, string> = {};
	constructor(
		readonly tag = "div",
		public text = "",
	) {}
	createEl(tag: string, options?: { text?: string; attr?: Record<string, string> }): ElementStub {
		const element = new ElementStub(tag, options?.text ?? "");
		element.attrs = options?.attr ?? {};
		this.children.push(element);
		return element;
	}
	createDiv(options?: { text?: string }): ElementStub {
		return this.createEl("div", options);
	}
	createSpan(options?: { text?: string }): ElementStub {
		return this.createEl("span", options);
	}
	empty(): void {
		this.children = [];
	}
	setText(text: string): void {
		this.text = text;
	}
	addEventListener(type: string, listener: () => unknown): void {
		this.listeners.set(type, listener);
	}
	focused = false;
	focus(): void {
		this.focused = true;
	}
	all(): ElementStub[] {
		return [this, ...this.children.flatMap((child) => child.all())];
	}
	button(text: string): ElementStub | undefined {
		return this.all().find((item) => item.tag === "button" && item.text === text);
	}
}

/** Renders the page and presses the header action. */
function render(app: unknown, commit: unknown) {
	const root = new ElementStub();
	const actions = new Map<string, () => unknown>();
	renderAuditPage(
		root as unknown as HTMLElement,
		app as never,
		{ revision: "1", payload: emptyDictionary() } as never,
		commit as never,
		new AbortController().signal,
		(text, run) => {
			actions.set(text, run);
			return undefined;
		},
	);
	return { root, actions, scan: () => actions.get("Scan vault")!() };
}

describe("audit page", () => {
	it("scans from the header action, not a button on the page", () => {
		const { root, actions } = render({}, vi.fn());
		expect([...actions.keys()]).toEqual(["Scan vault"]);
		expect(root.button("Scan vault")).toBeUndefined();
	});

	it("ignores a second scan while one is running", async () => {
		vi.mocked(scanMetadata).mockClear();
		const { scan } = render({}, vi.fn());
		scan();
		scan();
		await vi.waitFor(() => expect(scanMetadata).toHaveBeenCalled());
		expect(scanMetadata).toHaveBeenCalledOnce();
	});

	it("adds an unknown property to the dictionary and refreshes the findings", async () => {
		const commit = vi.fn(
			async (_base: unknown, payload: any) => ({ revision: "2", payload }) as never,
		);
		const { root, scan } = render({}, commit);
		await scan();
		await vi.waitFor(() => expect(root.button("Add to dictionary")).toBeDefined());

		await root.button("Add to dictionary")!.listeners.get("click")!();

		expect(at(commit.mock.calls, 0)[1].properties[0]).toMatchObject({
			key: "due",
			storage: "date",
		});
		expect(root.button("Add to dictionary")).toBeUndefined();
		expect(root.all().some((item) => item.text === "Added due to the dictionary.")).toBe(true);
		// The pressed button is gone; keyboard users continue from the filter, not the top of the window.
		expect(root.all().find((item) => item.tag === "input")!.focused).toBe(true);
	});
});

describe("audit page layout", () => {
	it("explains the scan before one has run", () => {
		const { root } = render({}, vi.fn());
		expect(root.all().map((item) => item.text)).toContain(
			"Scan the vault to check notes against the dictionary. Notes are not changed.",
		);
	});

	it("puts the usage table last, in a closed Property usage disclosure", async () => {
		const dictionary = {
			...emptyDictionary(),
			properties: [
				{ id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
			],
		};
		const root = new ElementStub();
		let scan!: () => unknown;
		renderAuditPage(
			root as unknown as HTMLElement,
			{} as never,
			{ revision: "1", payload: dictionary } as never,
			vi.fn() as never,
			new AbortController().signal,
			(_, run) => {
				scan = run;
				return undefined;
			},
		);
		await scan();
		const results = root.children[1];
		const usage = must(results).children.at(-1)!;
		expect(usage.tag).toBe("details");
		expect(at(usage.children, 0).text).toBe("Property usage");
		expect(usage.all().some((item) => item.tag === "table")).toBe(true);
	});

	async function scanned() {
		const open = vi.fn();
		const { root, scan } = render({ workspace: { openLinkText: open } }, vi.fn());
		await scan();
		await vi.waitFor(() => expect(root.button("a.md")).toBeDefined());
		return { root, open };
	}

	it("summarises the scan and sections findings by kind of problem", async () => {
		const { root } = await scanned();
		const texts = root.all().map((item) => item.text);

		expect(texts).toContain("Scanned 1 notes · 1 findings.");
		expect(texts).toContain("Property not in the dictionary (1)");
		expect(texts).toContain("due · 1 note");
	});

	it("opens a note from its finding", async () => {
		const { root, open } = await scanned();

		root.button("a.md")!.listeners.get("click")!();

		expect(open).toHaveBeenCalledWith("a.md", "", "tab");
	});

	it("filters findings by property name and hides empty sections", async () => {
		const { root } = await scanned();
		const search = root.all().find((item) => item.tag === "input")!;
		search.value = "zzz";

		search.listeners.get("input")!();

		expect(root.all().find((item) => item.tag === "section")!.hidden).toBe(true);
	});
});

describe("audit findings without notes", () => {
	const dictionary = {
		...emptyDictionary(),
		properties: [
			{ id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
		],
		objects: [
			{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [] },
		],
	};

	async function scanned() {
		vi.mocked(scanMetadata).mockResolvedValueOnce([{ path: "a.md", frontmatter: { topic: "x" } }]);
		const root = new ElementStub();
		const go = vi.fn();
		let scan!: () => unknown;
		renderAuditPage(
			root as unknown as HTMLElement,
			{} as never,
			{ revision: "1", payload: dictionary } as never,
			vi.fn() as never,
			new AbortController().signal,
			(_, run) => {
				scan = run;
				return undefined;
			},
			undefined,
			go,
		);
		await scan();
		const open = (name: string) =>
			root.all().find((item) => item.attrs["aria-label"] === `Open ${name}`);
		return { root, go, open };
	}

	it("are plain rows, not a list repeating their name", async () => {
		const { root } = await scanned();
		const summaries = root
			.all()
			.filter((item) => item.tag === "summary")
			.map((item) => item.text);
		expect(summaries).toEqual(["topic · 1 note", "Property usage"]);
		expect(root.all().filter((item) => item.tag === "li")).toHaveLength(1);
	});

	it("open the property or object they are about, keeping the way back", async () => {
		const { go, open } = await scanned();
		open("due")!.listeners.get("click")!();
		expect(go).toHaveBeenLastCalledWith({ page: "property", id: "d", from: { page: "quality" } });
		open("Project")!.listeners.get("click")!();
		expect(go).toHaveBeenLastCalledWith({ page: "object", id: "p", from: { page: "quality" } });
		expect(open("topic")).toBeUndefined();
	});
});
