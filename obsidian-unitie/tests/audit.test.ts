// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { auditDictionary } from "../src/domain/Audit";
import { type Dictionary, emptyDictionary, type PropertyDefinition } from "../src/domain/Model";

const status: PropertyDefinition = {
	id: "status-id",
	key: "status",
	label: "Status",
	storage: "text",
	editor: "select",
	options: [{ id: "open-id", value: "open", label: "Open" }],
	description: "Current status",
};

function dictionary(): Dictionary {
	return {
		...emptyDictionary(),
		properties: [
			status,
			{
				id: "owner-id",
				key: "owner",
				label: "Owner",
				storage: "text",
				editor: "text",
				options: [],
			},
		],
		base: [{ ref: status.id, recommended: true }],
		objects: [
			{
				id: "project-id",
				name: "Project",
				marker: { key: "kind", value: "project" },
				properties: [{ ref: status.id, recommended: true }],
				description: "A project",
			},
		],
	};
}

describe("auditDictionary", () => {
	it("separates schema usage from note usage and reports legacy unknown values without changing input", () => {
		const source = dictionary();
		const notes = [
			{
				path: "Projects/Alpha.md",
				frontmatter: { kind: "project", status: "legacy", custom_field: "kept" },
			},
			{ path: "Old.md", frontmatter: { status: 42 } },
		] as const;

		const result = auditDictionary(source, notes, true);

		expect(result.complete).toBe(true);
		expect(result.scannedNoteCount).toBe(2);
		expect(result.schemaCount).toBe(2);
		expect(result.noteCount).toBe(2);
		expect(result.properties.find((entry) => entry.key === "status")).toMatchObject({
			schemaCount: 2,
			noteCount: 2,
			recommendedSchemaCount: 2,
			unknownValueCount: 1,
			typeMismatchCount: 1,
		});
		expect(result.findings).toContainEqual({
			kind: "unknown-value",
			path: "Projects/Alpha.md",
			key: "status",
			value: "legacy",
		});
		expect(result.findings).toContainEqual({
			kind: "unknown-key",
			path: "Projects/Alpha.md",
			key: "custom_field",
		});
		expect(result.findings).toContainEqual({
			kind: "type-mismatch",
			path: "Old.md",
			key: "status",
			expected: "text",
			actual: "number",
		});
		expect(notes[0].frontmatter).toEqual({
			kind: "project",
			status: "legacy",
			custom_field: "kept",
		});
	});

	it("reports recommended blanks and marks an incomplete index", () => {
		const result = auditDictionary(
			dictionary(),
			[{ path: "Projects/Empty.md", frontmatter: { kind: "project" } }],
			false,
		);

		expect(result.complete).toBe(false);
		expect(result.findings).toContainEqual({
			kind: "recommended-empty",
			path: "Projects/Empty.md",
			key: "status",
		});
		expect(
			result.properties.find((entry) => entry.key === "status")?.recommendedEmptyNoteCount,
		).toBe(1);
	});

	it("marks definitions without schema use and incomplete documentation", () => {
		const result = auditDictionary({ ...dictionary(), objects: [] }, [], true);

		expect(result.findings).toContainEqual({ kind: "unused-property", key: "owner" });
		expect(result.findings).toContainEqual({
			kind: "missing-documentation",
			scope: "property",
			id: "owner-id",
			name: "owner",
		});
	});
});
