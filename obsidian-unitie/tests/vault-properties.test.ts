// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { buildVaultProperties, readPropertyTypes } from "../src/platform/VaultProperties";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [
		{ id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
		{ id: "s", key: "Status", label: "Status", storage: "text", editor: "select", options: [] },
	],
};
const notes = [
	{ path: "a.md", frontmatter: { status: "planned", tags: ["x", "y"], rating: 3 } },
	{ path: "b.md", frontmatter: { STATUS: "planned", tags: ["x"], empty: null, nested: { a: 1 } } },
	{ path: "c.md", frontmatter: { tags: [], done: false } },
];
const types = new Map([
	["status", { name: "Status", type: "text" }],
	["cssclasses", { name: "cssclasses", type: "multitext" }],
]);

describe("vault properties", () => {
	const entries = buildVaultProperties(dictionary, notes, types);
	const entry = (key: string) => entries.find((item) => item.key.toLowerCase() === key)!;

	it("has one entry per key, whatever its case, from notes, Obsidian and the dictionary", () => {
		expect(entries.map((item) => item.key).sort()).toEqual([
			"Status",
			"cssclasses",
			"done",
			"due",
			"empty",
			"nested",
			"rating",
			"tags",
		]);
		expect(entry("status")).toMatchObject({
			noteCount: 2,
			obsidianType: "text",
			definition: { id: "s" },
		});
		expect(entry("cssclasses")).toMatchObject({
			noteCount: 0,
			obsidianType: "multitext",
			values: [],
		});
		expect(entry("due")).toMatchObject({ noteCount: 0, definition: { id: "d" } });
		expect(entry("due").obsidianType).toBeUndefined();
	});

	it("counts scalar and list values, leaving out blanks and nested data", () => {
		expect(entry("status").values).toEqual([{ value: "planned", count: 2, raw: "planned" }]);
		expect(entry("tags").values.map(({ value, count }) => [value, count])).toEqual([
			["x", 2],
			["y", 1],
		]);
		expect(entry("rating").values).toEqual([{ value: "3", count: 1, raw: 3 }]);
		expect(entry("done").values).toEqual([{ value: "false", count: 1, raw: false }]);
		expect(entry("empty").values).toEqual([]);
		expect(entry("nested").values).toEqual([]);
	});

	it("orders managed first, then by note count", () => {
		expect(entries.slice(0, 3).map((item) => item.key)).toEqual(["Status", "due", "tags"]);
	});

	it("counts a note once when it spells a key twice", () => {
		const twice = buildVaultProperties(
			emptyDictionary(),
			[{ path: "a.md", frontmatter: { a: 1, A: 2 } }],
			new Map(),
		);
		expect(twice).toMatchObject([{ key: "a", noteCount: 1 }]);
	});
});

describe("Obsidian property types", () => {
	it("reads names and widgets", () => {
		const manager = {
			getAllProperties() {
				return this.all;
			},
			all: { status: { name: "Status", widget: "text" }, odd: { name: "odd" }, bad: null },
		};
		expect(readPropertyTypes({ metadataTypeManager: manager } as never)).toEqual(
			new Map([["status", { name: "Status", type: "text" }]]),
		);
	});

	it.each([
		["absent", {}],
		["not a function", { metadataTypeManager: { getAllProperties: 3 } }],
		["not an object", { metadataTypeManager: { getAllProperties: () => null } }],
		[
			"throwing",
			{
				metadataTypeManager: {
					getAllProperties: () => {
						throw new Error("no");
					},
				},
			},
		],
	])("knows no types when the manager is %s", (_, app) => {
		expect(readPropertyTypes(app as never).size).toBe(0);
	});
});
