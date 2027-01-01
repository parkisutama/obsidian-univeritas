// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import {
	emptyDictionary,
	type ObjectDefinition,
	type PropertyDefinition,
} from "../src/domain/Model";
import { effectiveSchema, validateDefault } from "../src/domain/Schema";
import { at } from "./helpers/must";

function property(
	id: string,
	storage: PropertyDefinition["storage"] = "text",
	editor: PropertyDefinition["editor"] = storage,
	options: PropertyDefinition["options"] = [],
): PropertyDefinition {
	return { id, key: id, label: id, storage, editor, options };
}

function object(properties: ObjectDefinition["properties"]): ObjectDefinition {
	return { id: "project", name: "Project", marker: { key: "type", value: "project" }, properties };
}

describe("object schema", () => {
	it("shares one global property definition across objects and keeps each object's local usage", () => {
		const status = property("status", "text", "select", [
			{ id: "planned", value: "planned" },
			{ id: "done", value: "done" },
		]);
		const dictionary = {
			...emptyDictionary(),
			properties: [status],
			objects: [
				{ ...object([{ ref: "status", defaultOption: "planned" }]), id: "project" },
				{ ...object([{ ref: "status", defaultOption: "done" }]), id: "task", name: "Task" },
			],
		};
		expect(effectiveSchema(dictionary, at(dictionary.objects, 0))).toEqual([
			{ ref: "status", defaultOption: "planned" },
		]);
		expect(effectiveSchema(dictionary, at(dictionary.objects, 1))).toEqual([
			{ ref: "status", defaultOption: "done" },
		]);
		expect(dictionary.properties[0]).toBe(status);
	});

	it("puts base usages first, merges an object override once, and appends object-only usages", () => {
		const dictionary = {
			...emptyDictionary(),
			properties: [property("owner"), property("tags", "tags")],
			base: [{ ref: "owner", defaultValue: "Ayu", recommended: true }],
		};
		expect(
			effectiveSchema(
				dictionary,
				object([
					{ ref: "tags", defaultValue: ["planning"] },
					{ ref: "owner", defaultValue: "Bima" },
				]),
			),
		).toEqual([
			{ ref: "owner", defaultValue: "Bima", recommended: true },
			{ ref: "tags", defaultValue: ["planning"] },
		]);
	});

	it("accepts an icon name as a default", () => {
		const icon = property("icon", "text", "icon");
		expect(() => validateDefault(icon, { ref: icon.id, defaultValue: "coffee" })).not.toThrow();
		expect(() => validateDefault(icon, { ref: icon.id, defaultValue: ["coffee"] })).toThrow(
			"Default value does not match the icon editor and text storage.",
		);
	});

	it("lets an object replace the inherited default kind", () => {
		const status = property("status", "text", "select", [{ id: "planned", value: "planned" }]);
		const dictionary = {
			...emptyDictionary(),
			properties: [status],
			base: [{ ref: "status", defaultOption: "planned" }],
		};
		expect(
			effectiveSchema(dictionary, object([{ ref: "status", defaultValue: "planned" }])),
		).toEqual([{ ref: "status", defaultValue: "planned" }]);
	});

	it("checks scalar, list, boolean and option defaults against storage and active choices", () => {
		expect(() =>
			validateDefault(property("count", "number"), { ref: "count", defaultValue: 2 }),
		).not.toThrow();
		expect(() =>
			validateDefault(property("tags", "tags"), { ref: "tags", defaultValue: ["work"] }),
		).not.toThrow();
		expect(() =>
			validateDefault(property("done", "checkbox"), { ref: "done", defaultValue: true }),
		).not.toThrow();
		expect(() =>
			validateDefault(property("status", "text", "select", [{ id: "planned", value: "planned" }]), {
				ref: "status",
				defaultOption: "planned",
			}),
		).not.toThrow();
		expect(() =>
			validateDefault(property("count", "number"), { ref: "count", defaultValue: "two" }),
		).toThrow(/does not match/i);
		expect(() =>
			validateDefault(property("status", "text", "select", [{ id: "planned", value: "planned" }]), {
				ref: "status",
				defaultValue: "missing",
			}),
		).toThrow(/active options/i);
		expect(() =>
			validateDefault(
				property("status", "text", "select", [{ id: "planned", value: "planned", archived: true }]),
				{ ref: "status", defaultOption: "planned" },
			),
		).toThrow(/active option/i);
	});

	it("rejects malformed references and competing defaults", () => {
		const dictionary = { ...emptyDictionary(), properties: [property("count", "number")] };
		expect(() => effectiveSchema(dictionary, object([{ ref: "missing" }]))).toThrow(
			/unknown property/i,
		);
		expect(() =>
			validateDefault(property("count", "number"), {
				ref: "count",
				defaultValue: 1,
				defaultOption: "one",
			}),
		).toThrow(/both/i);
	});
});
