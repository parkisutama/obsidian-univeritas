// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { composeNote } from "../src/domain/Compose";
import { exportPackage } from "../src/domain/Export";
import { mergePackage, parsePackage } from "../src/domain/Import";
import { generateMarkdown } from "../src/domain/Markdown";
import { emptyDictionary } from "../src/domain/Model";
import { documentationPath, outputPolicy } from "../src/domain/OutputPolicy";
import { work } from "./fixtures/work";

describe("Unitie MVP flows", () => {
	it("previews frontmatter conflicts and preserves template content", () => {
		const task = work.objects.find((object) => object.name === "Task")!;
		const yaml = { parse: JSON.parse, stringify: JSON.stringify };
		const template = `---\n${JSON.stringify({ [task.marker.key]: "other", extra: "retained" })}\n---\nBody`;
		const output = composeNote(work, task, template, yaml, () => "schema");
		expect(output.conflicts).toHaveLength(1);
		expect(output.markdown).toContain('"extra":"retained"');
		expect(output.markdown).toContain(JSON.stringify(task.marker.value));
		expect(output.markdown).toMatch(/\nBody$/);
		expect(() => composeNote(work, task, "---\nunclosed", yaml, () => undefined)).toThrow();
	});

	it("exports only the selected object's dependencies and imports idempotently", () => {
		const project = work.objects.find((object) => object.name === "Project")!;
		const incoming = parsePackage(exportPackage(work, [project.id]));
		expect(incoming.objects).toEqual([project]);
		expect(incoming.properties.map((property) => property.key)).not.toContain("reading_status");
		const once = mergePackage(emptyDictionary(), incoming, () => undefined);
		const twice = mergePackage(once.candidate, incoming, () => undefined);
		expect(twice.candidate).toEqual(once.candidate);
		expect(twice.conflicts).toEqual([]);
		expect(() => parsePackage('{"schemaVersion":2}')).toThrow("Unsupported");
	});

	it("remaps a conflicting property and its default option to a separate key", () => {
		const status = work.properties.find((entry) => entry.key === "status")!;
		const local = { ...emptyDictionary(), properties: [{ ...status, label: "Local status" }] };
		const planned = mergePackage(local, work, () => ({ separateKey: "imported_status" }));
		const imported = planned.candidate.properties.find((entry) => entry.key === "imported_status");
		expect(planned.candidate.properties.find((entry) => entry.key === "status")?.label).toBe(
			"Local status",
		);
		expect(imported?.id).not.toBe(status.id);
		const references = planned.candidate.objects.flatMap((entry) => entry.properties);
		expect(references.some((entry) => entry.ref === imported?.id)).toBe(true);
		for (const usage of references.filter(
			(entry) => entry.ref === imported?.id && entry.defaultOption,
		)) {
			expect(imported?.options.some((option) => option.id === usage.defaultOption)).toBe(true);
		}
	});

	it("documents one shared property and preserves changed or untracked outputs", () => {
		const pages = generateMarkdown(work);
		const status = pages.find((page) => page.markdown.includes("Key: status"));
		expect(status?.markdown).toContain("[Project]");
		expect(status?.markdown).toContain("[Task]");
		expect(pages.filter((page) => page.markdown.includes("Key: status"))).toHaveLength(1);
		expect(outputPolicy("changed", "original")).toBe("conflict");
		expect(outputPolicy("unknown", undefined)).toBe("conflict");
		expect(outputPolicy("original", "original")).toBe("replace");
		expect(() => documentationPath("../outside", "note.md")).toThrow();
	});
});
