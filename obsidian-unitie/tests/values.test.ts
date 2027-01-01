// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import type { PropertyDefinition } from "../src/domain/Model";
import { chooseValue, optionFor, selectedValues } from "../src/domain/Values";

const property = (
	storage: PropertyDefinition["storage"],
	editor: PropertyDefinition["editor"],
): PropertyDefinition => ({
	id: "p",
	key: "Status",
	label: "Status",
	storage,
	editor,
	options: [
		{ id: "a", value: "Planned" },
		{ id: "b", value: "Done" },
	],
});
const single = property("text", "select");
const many = property("list", "multi-select");
const tags = property("tags", "multi-select");

function chosen(
	frontmatter: Record<string, unknown>,
	definition: PropertyDefinition,
	value: string | null,
) {
	chooseValue(frontmatter, definition, value);
	return frontmatter;
}

describe("chooseValue", () => {
	it("replaces a single value and keeps the note's key spelling", () => {
		expect(chosen({ status: "Planned" }, single, "Done")).toEqual({ status: "Done" });
		expect(chosen({}, single, "Done")).toEqual({ Status: "Done" });
	});

	it("clears a single value but keeps the property", () => {
		expect(chosen({ STATUS: "Planned" }, single, null)).toEqual({ STATUS: null });
	});

	it("toggles membership without duplicating or dropping unregistered values", () => {
		expect(chosen({ status: ["mine", 3] }, many, "Done")).toEqual({ status: ["mine", 3, "Done"] });
		expect(chosen({ status: ["Done", "mine", "Done"] }, many, "Done")).toEqual({
			status: ["mine"],
		});
		expect(chosen({ status: "mine" }, many, "Done")).toEqual({ status: ["mine", "Done"] });
		expect(chosen({ status: null }, many, "Done")).toEqual({ status: ["Done"] });
	});

	it("toggles a list found under a single-value property instead of replacing it", () => {
		expect(chosen({ status: ["mine"] }, single, "Done")).toEqual({ status: ["mine", "Done"] });
	});

	it("matches values whatever their Unicode form, and tags whatever their case", () => {
		const accented = { ...many, options: [{ id: "c", value: "caf\u00e9" }] };
		expect(optionFor(accented, "cafe\u0301")?.id).toBe("c");
		expect(chosen({ status: ["cafe\u0301"] }, accented, "caf\u00e9")).toEqual({ status: [] });
		expect(optionFor(tags, "#DONE")?.id).toBe("b");
		expect(optionFor(many, "DONE")).toBeUndefined();
		expect(chosen({ status: ["done"] }, tags, "Done")).toEqual({ status: [] });
	});

	it("refuses a note with two spellings of the key", () => {
		const frontmatter = { status: "a", Status: "b" };
		expect(() => chooseValue(frontmatter, single, "Done")).toThrow("status, Status");
		expect(frontmatter).toEqual({ status: "a", Status: "b" });
	});

	it("matches tags with or without # and splits a tag string", () => {
		expect(chosen({ status: "#Done, mine" }, tags, "Done")).toEqual({ status: ["mine"] });
		expect(selectedValues({ status: "#Done mine" }, tags)).toEqual(["#Done", "mine"]);
		expect(optionFor(tags, "#Done")?.id).toBe("b");
		expect(optionFor(many, "#Done")).toBeUndefined();
	});
});
