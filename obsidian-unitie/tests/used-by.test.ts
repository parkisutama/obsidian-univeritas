// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderPropertyPage } from "../src/ui/PropertyPage";
import type { PageMemory, Route } from "../src/ui/routes";
import { renderValuePage } from "../src/ui/ValuePage";
import { fakeContext } from "./helpers/context";
import { at } from "./helpers/must";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: ["s", "d", "x"].map((id) => ({
		id,
		key: id,
		label: id,
		storage: "text" as const,
		editor: "select" as const,
		options: [{ id: "a", value: "a" }],
	})),
	base: [{ ref: "s" }],
	objects: [
		{
			id: "p",
			name: "Project",
			marker: { key: "type", value: "project" },
			properties: [{ ref: "d" }],
		},
		{ id: "t", name: "Task", marker: { key: "type", value: "task" }, properties: [{ ref: "s" }] },
	],
};

function property(id: string, memory: PageMemory = {}, from?: Route) {
	const page = fakeContext(dictionary, memory);
	const route: Route = { page: "property", id, ...(from ? { from } : {}) };
	renderPropertyPage(page.element, page.context, route);
	return { ...page, route };
}

const links = (page: { root: ReturnType<typeof property>["root"] }) =>
	page.root
		.all()
		.filter((element) => element.tag === "button" && element.classes.includes("unitie-link"));

describe("used by", () => {
	it("links each use to its page, the Note standard included", () => {
		const page = property("s");
		expect(links(page).map((link) => [link.text, link.attrs.type])).toEqual([
			["Note standard", "button"],
			["Task", "button"],
		]);
		at(links(page), 0).fire("click");
		expect(page.go).toHaveBeenLastCalledWith({ page: "standard", from: page.route });
		at(links(page), 1).fire("click");
		expect(page.go).toHaveBeenLastCalledWith({ page: "object", id: "t", from: page.route });
	});

	it("returns to the object the property was opened from", () => {
		const from: Route = { page: "object", id: "p" };
		const page = property("d", {}, from);
		at(links(page), 0).fire("click");
		expect(page.go).toHaveBeenCalledWith(from);
	});

	it("says when nothing uses the property", () => {
		const page = property("x");
		expect(page.root.texts()).toContain("No objects use this property.");
		expect(links(page)).toEqual([]);
	});

	it("keeps unsaved typing on the property page", () => {
		const memory: PageMemory = {};
		const first = property("d", memory);
		first.root.field("Display label").value = "Typed";
		first.root.field("Display label").fire("input");
		at(links(first), 0).fire("click");
		expect(property("d", memory).root.field("Display label").value).toBe("Typed");
		expect(first.save).not.toHaveBeenCalled();
	});

	it("links from the value page too", () => {
		const page = fakeContext(dictionary);
		const route: Route = { page: "value", propertyId: "d", optionId: "a" };
		renderValuePage(page.element, page.context, route);
		at(links(page), 0).fire("click");
		expect(page.go).toHaveBeenCalledWith({ page: "object", id: "p", from: route });
	});
});
