// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { auditDictionary } from "../src/domain/Audit";
import { composeNote } from "../src/domain/Compose";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { at } from "./helpers/must";

const yaml = { parse: JSON.parse, stringify: JSON.stringify };
const property = (id: string, storage: "text" | "list" | "number") => ({
	id,
	key: id,
	label: id.toUpperCase(),
	storage,
	editor: storage,
	options: [],
});
const object = {
	id: "p",
	name: "Project",
	marker: { key: "type", value: "project" },
	properties: [{ ref: "status" }, { ref: "owners" }, { ref: "effort" }],
};
const dictionary: Dictionary = {
	...emptyDictionary(),
	properties: [
		property("status", "text"),
		property("owners", "list"),
		property("effort", "number"),
	],
	objects: [object],
};
const frontmatter = (markdown: string): Record<string, unknown> =>
	JSON.parse(at(markdown.split("\n"), 1));
const compose = (template = "", source = dictionary) =>
	composeNote(source, at(source.objects, 0), template, yaml, () => "template");

describe("new note frontmatter", () => {
	it("lists every schema property, empty when it has no default", () => {
		expect(frontmatter(compose().markdown)).toEqual({
			status: null,
			owners: [],
			effort: null,
			type: "project",
		});
	});

	it("keeps template values for properties without a default, with no conflict", () => {
		const result = compose(`---\n{"status":"Planned"}\n---\n`);

		expect(result.conflicts).toEqual([]);
		expect(frontmatter(result.markdown).status).toBe("Planned");
	});

	it("does not report the empty values as wrong types", () => {
		const report = auditDictionary(
			dictionary,
			[{ path: "a.md", frontmatter: frontmatter(compose().markdown) }],
			true,
		);

		expect(report.findings.filter((finding) => finding.kind === "type-mismatch")).toEqual([]);
	});
});

describe("recommended properties", () => {
	const recommended: Dictionary = {
		...dictionary,
		objects: [
			{
				...object,
				properties: [
					{ ref: "status", recommended: true },
					{ ref: "owners", recommended: true },
					{ ref: "effort" },
				],
			},
		],
	};

	it("names the recommended properties that are still empty", () => {
		expect(compose("", recommended).missing).toEqual(["STATUS", "OWNERS"]);
	});

	it("drops a property once a value is supplied", () => {
		expect(
			compose(`---\n{"status":"Planned","owners":["Ayu"]}\n---\n`, recommended).missing,
		).toEqual([]);
	});
});
