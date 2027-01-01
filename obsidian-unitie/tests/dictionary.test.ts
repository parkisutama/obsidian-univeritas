// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { addProperty, findOption, findProperty, searchProperties } from "../src/domain/Dictionary";
import { emptyDictionary, type PropertyDefinition } from "../src/domain/Model";

function property(
	id: string,
	key: string,
	options: PropertyDefinition["options"] = [],
): PropertyDefinition {
	return { id, key, label: key, storage: "text", editor: "text", options };
}

describe("dictionary", () => {
	it("adds text properties with injectable IDs and rejects NFC/case collisions", () => {
		const initial = emptyDictionary();
		const created = addProperty(initial, "Café", "Cafe", () => "prop-1");
		expect(created.properties[0]).toEqual({
			id: "prop-1",
			key: "Café",
			label: "Cafe",
			storage: "text",
			editor: "text",
			options: [],
		});
		expect(initial.properties).toHaveLength(0);
		expect(() => addProperty(created, "CAFE\u0301", "Duplicate", () => "prop-2")).toThrow(
			/already exists/i,
		);
		expect(() => addProperty(created, "Another", "Another", () => "prop-1")).toThrow(
			/ID already exists/i,
		);
	});

	it("searches keys and labels without case or canonical-form sensitivity", () => {
		const dictionary = {
			...emptyDictionary(),
			properties: [
				property("one", "re\u0301sume\u0301"),
				{ ...property("two", "due_date"), label: "Re\u0301sume\u0301" },
			],
		};
		expect(searchProperties(dictionary, "RÉSUMÉ").map((item) => item.id)).toEqual(["one", "two"]);
		expect(searchProperties(dictionary, "due").map((item) => item.id)).toEqual(["two"]);
		expect(searchProperties(dictionary, " ")).toHaveLength(2);
	});

	it("looks up an exact property key and scopes an exact value to that property", () => {
		const sharedValue = { id: "same", value: "active", label: "Active" };
		const dictionary = {
			...emptyDictionary(),
			properties: [
				property("status", "Status", [sharedValue]),
				property("priority", "Priority", [{ ...sharedValue, id: "other" }]),
			],
		};
		expect(findProperty(dictionary, "status")?.id).toBe("status");
		expect(findOption(dictionary, "STATUS", "active")?.id).toBe("same");
		expect(findOption(dictionary, "Priority", "active")?.id).toBe("other");
		expect(findOption(dictionary, "Status", "Active")).toBeUndefined();
		expect(findProperty(dictionary, "missing")).toBeUndefined();
	});
});

describe("similar property names", () => {
	const dictionary = {
		...emptyDictionary(),
		properties: [property("s", "status"), property("o", "owner")],
	};

	it("suggests an existing property that shares a word with the query", () => {
		expect(searchProperties(dictionary, "status_task").map((item) => item.id)).toEqual(["s"]);
		expect(searchProperties(dictionary, "Task-Status").map((item) => item.id)).toEqual(["s"]);
	});

	it("ignores very short words and keeps direct matches exclusive", () => {
		expect(searchProperties(dictionary, "is_on")).toEqual([]);
		expect(searchProperties(dictionary, "own").map((item) => item.id)).toEqual(["o"]);
	});
});
