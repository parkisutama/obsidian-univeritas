// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { generateMarkdown } from "../src/domain/Markdown";
import { emptyDictionary } from "../src/domain/Model";
import { documentationPath } from "../src/domain/OutputPolicy";
import { at } from "./helpers/must";

const property = (id: string, key: string, label: string) => ({
	id,
	key,
	label,
	storage: "text" as const,
	editor: "text" as const,
	options: [],
});
const object = (id: string, name: string, refs: string[] = []) => ({
	id,
	name,
	marker: { key: "type", value: id },
	properties: refs.map((ref) => ({ ref })),
});
const names = (dictionary: ReturnType<typeof emptyDictionary>) =>
	generateMarkdown(dictionary).map((page) => page.filename);

describe("documentation filenames", () => {
	it("uses labels and names, with encoded links", () => {
		const pages = generateMarkdown({
			...emptyDictionary(),
			properties: [property("1", "reading_status", "Reading status (v2)")],
			objects: [object("o", "Project", ["1"])],
		});

		expect(pages.map((page) => page.filename)).toEqual([
			"Unitie Index.md",
			"Project.md",
			"Reading status (v2).md",
		]);
		expect(at(pages, 0).markdown).toContain("[Project](Project.md)");
		expect(at(pages, 1).markdown).toContain("](Reading%20status%20%28v2%29.md)");
	});

	it("disambiguates clashes without regard to case and never reuses the index name", () => {
		expect(
			names({
				...emptyDictionary(),
				properties: [
					property("1", "status", "Status"),
					property("2", "task_status", "status"),
					property("3", "i", "Unitie Index"),
				],
				objects: [object("a", "STATUS")],
			}),
		).toEqual([
			"Unitie Index.md",
			"STATUS (object).md",
			"Status.md",
			"status (task_status).md",
			"Unitie Index (i).md",
		]);
	});

	it("keeps existing property names stable when a clashing definition is added later", () => {
		const first = { ...emptyDictionary(), properties: [property("1", "status", "Status")] };
		const later = {
			...first,
			properties: [...first.properties, property("2", "other", "Status")],
			objects: [object("a", "Status")],
		};

		expect(names(later)).toContain("Status.md");
		expect(
			generateMarkdown(later).find((page) => page.filename === "Status.md")!.markdown,
		).toContain("Key: status");
	});

	it("produces writable names from unsafe text", () => {
		const files = names({
			...emptyDictionary(),
			properties: [
				property("1", "a", '.hidden/..\\x:*?"<>|#^[]'),
				property("2", "b", "///"),
				property("3", "c", "x".repeat(300)),
			],
		});

		for (const file of files) expect(() => documentationPath("Docs", file)).not.toThrow();
		expect(files[1]).toBe("hidden .. x.md");
		expect(files[2]).toBe("Untitled.md");
		expect(at(files, 3).length).toBeLessThanOrEqual(103);
	});
});
