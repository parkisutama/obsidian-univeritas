// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { inferStorage } from "../src/domain/Audit";
import { addProperty } from "../src/domain/Dictionary";
import { emptyDictionary } from "../src/domain/Model";

describe("adopting a property from notes", () => {
	it.each([
		["title", ["a", "b"], "text"],
		["aliases", [["a"], []], "list"],
		["tags", [["a"]], "tags"],
		["effort", [1, 2, null], "number"],
		["done", [true, false], "checkbox"],
		["due", ["2027-01-01", ""], "date"],
		["at", ["2027-01-01T09:30:00+07:00"], "datetime"],
		["mixed", ["a", 1], "text"],
		["blank", [null, ""], "text"],
	])("infers %s", (key, values, expected) => {
		expect(inferStorage(key, values)).toBe(expected);
	});

	it("adds the property with the inferred type and a matching editor", () => {
		const next = addProperty(emptyDictionary(), "due", "due", () => "1", "date");

		expect(next.properties[0]).toMatchObject({ key: "due", storage: "date", editor: "date" });
	});
});
