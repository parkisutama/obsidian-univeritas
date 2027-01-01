// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { setIcon } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderShell } from "../src/ui/Shell";
import { ElementStub } from "./helpers/dom";
import { at } from "./helpers/must";

vi.mock("obsidian", () => ({ setIcon: vi.fn() }));

const d: Dictionary = {
	...emptyDictionary(),
	properties: [
		{
			id: "s",
			key: "status",
			label: "Status",
			storage: "text",
			editor: "select",
			options: [{ id: "h", value: "hold", label: "On hold" }],
		},
	],
	objects: [
		{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [] },
	],
};

function setup() {
	const root = new ElementStub();
	const go = vi.fn();
	const shell = renderShell(root as unknown as HTMLElement, go);
	const heading = () => root.all().find((element) => element.classes.includes("unitie-title"))!;
	const back = () => root.all().find((element) => element.classes.includes("unitie-back"))!;
	const tabs = root.all().filter((element) => element.attrs.role === "tab");
	return { root, go, shell, heading, back, tabs };
}

const sections = [
	"Overview",
	"Properties",
	"Note standard",
	"Objects",
	"Create note",
	"Data quality",
	"Packages",
	"Docs",
];

describe("settings shell", () => {
	it("offers every Unitie section as a top tab", () => {
		const { go, tabs } = setup();
		expect(tabs.map((tab) => tab.text)).toEqual(sections);
		at(tabs, 5).fire("click");
		expect(go).toHaveBeenLastCalledWith({ page: "quality" });
	});

	it("marks only the current section and labels the panel with its tab", () => {
		const { root, shell, heading, tabs } = setup();
		shell.show({ page: "properties" }, d);
		shell.show({ page: "objects" }, d);
		expect(
			tabs.filter((tab) => tab.attrs["aria-selected"] === "true").map((tab) => tab.text),
		).toEqual(["Objects"]);
		const panel = root.all().find((element) => element.attrs.role === "tabpanel")!;
		expect(panel.attrs["aria-labelledby"]).toBe(at(tabs, 3).attrs.id);
		expect(at(tabs, 3).attrs.tabindex).toBe("0");
		expect(heading().text).toBe("Objects");
	});

	it("moves tab focus with arrows, Home and End without opening another section", () => {
		const { shell, tabs, go, root } = setup();
		shell.show({ page: "overview" }, d);
		const last = tabs.at(-1)!;
		at(tabs, 0).fire("keydown", { key: "ArrowLeft" });
		expect(last.focused).toBe(true);
		expect(last.attrs.tabindex).toBe("0");
		expect(at(tabs, 0).attrs["aria-selected"]).toBe("true");
		last.fire("keydown", { key: "Home" });
		at(tabs, 0).fire("keydown", { key: "End" });
		expect(last.attrs.tabindex).toBe("0");
		expect(go).not.toHaveBeenCalled();
		const tabList = root.all().find((element) => element.attrs.role === "tablist")!;
		tabList.fire("focusout");
		expect(at(tabs, 0).attrs.tabindex).toBe("0");
		expect(last.attrs.tabindex).toBe("-1");
		ElementStub.document.activeElement = undefined;
	});

	it("shows the title as visible text in a focusable h2, with no breadcrumb", () => {
		const { root, shell, heading } = setup();
		shell.show(
			{ page: "value", propertyId: "s", optionId: "h", from: { page: "object", id: "p" } },
			d,
		);
		expect(heading()).toMatchObject({ tag: "h2", text: "On hold", hidden: false });
		expect(heading().attrs.tabindex).toBe("-1");
		expect(
			root
				.all()
				.filter((element) => element.tag === "nav" || element.classes.includes("unitie-crumb")),
		).toEqual([]);
		expect(root.texts()).not.toContain("Project");
	});

	it("has no back button on top-level sections", () => {
		const { shell, back } = setup();
		for (const page of [
			"overview",
			"properties",
			"standard",
			"objects",
			"create",
			"quality",
			"packages",
			"docs",
		] as const) {
			shell.show({ page: "object", id: "p" }, d);
			expect(back().hidden).toBe(false);
			shell.show({ page }, d);
			expect(back().hidden).toBe(true);
		}
	});

	it("goes back to the nearest ancestor and moves focus to the new title", () => {
		const { root, go, shell, heading, back } = setup();
		shell.show(
			{ page: "value", propertyId: "s", optionId: "h", from: { page: "object", id: "p" } },
			d,
		);
		expect(heading().focused).toBe(false);
		expect(back()).toMatchObject({ tag: "button", hidden: false });
		expect(back().classes).toContain("clickable-icon");
		expect(back().attrs).toMatchObject({ type: "button", "aria-label": "Back to Status" });
		expect(setIcon).toHaveBeenCalledWith(back(), "lucide-arrow-left");
		const row = back().parentElement!;
		expect(row.children.map((child) => child.classes.at(-1))).toEqual([
			"unitie-back",
			"unitie-title",
			"unitie-actions",
		]);
		back().fire("click");
		const parent = { page: "property", id: "s", from: { page: "object", id: "p" } } as const;
		expect(go).toHaveBeenCalledExactlyOnceWith(parent, true);
		shell.show(parent, d);
		expect(heading().focused).toBe(true);
		expect(back().attrs["aria-label"]).toBe("Back to Project");
		expect(root.all().filter((element) => element.classes.includes("unitie-back"))).toHaveLength(1);
	});

	it("keeps the back button, and its focus, when retitled", () => {
		const { shell, back } = setup();
		shell.show({ page: "object", id: "p" }, d);
		const button = back();
		button.focus();
		shell.retitle({ page: "object", id: "p" }, d);
		expect(back()).toBe(button);
		expect(button.hidden).toBe(false);
		expect(ElementStub.document.activeElement).toBe(button);
		ElementStub.document.activeElement = undefined;
	});

	it("keeps one header action, cleared with the body by the next page", () => {
		const { root, shell } = setup();
		const body = shell.body as unknown as ElementStub;
		const run = vi.fn();
		const actions = () => root.all().filter((element) => element.classes.includes("mod-cta"));
		shell.show({ page: "objects" }, d);
		body.createEl("p", { text: "Old page" });
		shell.action("First", vi.fn());
		shell.action("New object", run);
		expect(actions().map((button) => button.text)).toEqual(["New object"]);
		at(actions(), 0).fire("click");
		expect(run).toHaveBeenCalledOnce();
		shell.show({ page: "properties" }, d);
		expect(actions()).toEqual([]);
		expect(body.children).toEqual([]);
	});

	it("labels the tab list", () => {
		const { root, shell } = setup();
		shell.show({ page: "value", propertyId: "s", optionId: "h" }, d);
		expect(
			root.all().find((element) => element.attrs.role === "tablist")?.attrs["aria-label"],
		).toBe("Unitie sections");
	});
});

describe("header button", () => {
	it("is marked disabled and ignores clicks while its work runs, keeping focus", async () => {
		const { shell } = setup();
		let finish = () => {};
		const run = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		const button = shell.action("Scan vault", run) as unknown as ElementStub;
		button.fire("click");
		expect(button.attrs["aria-disabled"]).toBe("true");
		expect(button.disabled).toBe(false);
		button.fire("click");
		expect(run).toHaveBeenCalledOnce();
		finish();
		await vi.waitFor(() => expect(button.attrs["aria-disabled"]).toBeUndefined());
		button.fire("click");
		expect(run).toHaveBeenCalledTimes(2);
	});
});
