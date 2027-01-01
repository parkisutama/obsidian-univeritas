// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { isUsed, removeObject, removeOption, valueUsage } from "../src/domain/Delete";
import { type Dictionary, emptyDictionary, parseDictionary } from "../src/domain/Model";
import { at } from "./helpers/must";

const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [
		{
			id: "s",
			key: "Status",
			label: "Status",
			storage: "text",
			editor: "select",
			options: [
				{ id: "a", value: "planned" },
				{ id: "b", value: "done" },
			],
		},
		{
			id: "t",
			key: "topics",
			label: "Topics",
			storage: "list",
			editor: "multi-select",
			options: [{ id: "x", value: "1" }],
		},
		{
			id: "ty",
			key: "type",
			label: "Type",
			storage: "text",
			editor: "select",
			options: [{ id: "pr", value: "project" }],
		},
	],
	base: [{ ref: "t" }],
	objects: [
		{
			id: "p",
			name: "Project",
			marker: { key: "type", value: "project" },
			properties: [{ ref: "s" }],
		},
		{ id: "k", name: "Task", marker: { key: "kind", value: "task" }, properties: [] },
	],
	templates: [{ id: "tp", name: "Project", objectId: "p", markdown: "Body" }],
};
const yaml = (text: string): unknown => JSON.parse(text);
const usage = (
	source: Dictionary,
	notes: Record<string, unknown>[] = [],
	property = "s",
	option = "a",
) =>
	valueUsage(
		source,
		property,
		option,
		notes.map((frontmatter, index) => ({ path: `${index}.md`, frontmatter })),
		yaml,
	);
const none = { notes: [], objects: [], unreadable: [] };

describe("value usage", () => {
	it("is empty for a value nothing holds", () => {
		const result = usage(dictionary, [{ status: "done" }, { other: "planned" }, {}]);
		expect(result).toEqual(none);
		expect(isUsed(result)).toBe(false);
	});

	it("finds notes holding it under the key in any case, as a scalar or a list item", () => {
		const result = usage(dictionary, [
			{ STATUS: "planned" },
			{ status: ["done", "planned"] },
			{ status: "Planned " },
		]);
		expect(result.notes).toEqual(["0.md", "1.md"]);
		expect(isUsed(result)).toBe(true);
		expect(usage(dictionary, [{ topics: [1] }], "t", "x").notes).toEqual(["0.md"]);
	});

	it("finds schema defaults on objects and the Note standard", () => {
		const object = {
			...dictionary,
			objects: [{ ...at(dictionary.objects, 0), properties: [{ ref: "s", defaultOption: "a" }] }],
		};
		expect(usage(object).objects).toEqual(["Project"]);
		const base = { ...dictionary, base: [{ ref: "t", defaultValue: ["1"] }] };
		expect(usage(base, [], "t", "x").objects).toEqual(["Note standard"]);
		const scalar = { ...dictionary, base: [{ ref: "s", defaultValue: "planned" }] };
		expect(usage(scalar).objects).toEqual(["Note standard"]);
	});

	it("finds a template that sets it and names its object", () => {
		const templated = {
			...dictionary,
			templates: [
				{ ...at(dictionary.templates, 0), markdown: '---\n{"status":"planned"}\n---\nBody' },
			],
		};
		expect(usage(templated).objects).toEqual(["Project"]);
	});

	it("counts an object whose type marker is the value", () => {
		expect(usage(dictionary, [], "ty", "pr").objects).toEqual(["Project"]);
	});

	it("reports a template whose frontmatter cannot be read", () => {
		for (const markdown of ["---\n{broken\n---\nBody", "---\nstatus: planned", "---\n[1]\n---\n"]) {
			const result = usage({
				...dictionary,
				templates: [{ ...at(dictionary.templates, 0), markdown }],
			});
			expect(result.unreadable).toEqual(["Project"]);
			expect(isUsed(result)).toBe(true);
		}
	});
});

describe("removing", () => {
	it("removes an object and its templates, keeping properties", () => {
		const result = removeObject(dictionary, "p");
		expect(result.objects.map((object) => object.id)).toEqual(["k"]);
		expect(result.templates).toEqual([]);
		expect(result.properties).toBe(dictionary.properties);
		expect(() => parseDictionary(result)).not.toThrow();
	});

	it("never removes the Note standard or an unknown object", () => {
		expect(() => removeObject(dictionary, "")).toThrow();
		expect(() => removeObject(dictionary, "gone")).toThrow();
	});

	it("removes one value", () => {
		expect(at(removeOption(dictionary, "s", "a").properties, 0).options).toEqual([
			{ id: "b", value: "done" },
		]);
		expect(() => removeOption(dictionary, "s", "gone")).toThrow();
	});
});
