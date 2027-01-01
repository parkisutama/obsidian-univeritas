// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { emptyDictionary, type PropertyDefinition } from "../src/domain/Model";
import { moveOption, suggestedOptions, updateProperty } from "../src/domain/Options";
import { at } from "./helpers/must";

function status(): PropertyDefinition {
	return {
		id: "status",
		key: "status",
		label: "Status",
		storage: "text",
		editor: "select",
		options: [
			{ id: "planned", value: "planned", label: "Planned" },
			{ id: "done", value: "done", label: "Done" },
		],
	};
}

describe("property options", () => {
	it("preserves stored values for retained IDs and validates schema defaults", () => {
		const original = status();
		const dictionary = {
			...emptyDictionary(),
			properties: [original],
			base: [{ ref: "status", defaultOption: "planned" }],
		};
		const changed = updateProperty(dictionary, {
			...original,
			options: [
				{ id: "planned", value: "renamed", label: "Scheduled" },
				{ id: "done", value: "finished" },
			],
		});
		expect(at(changed.properties, 0).options.map((option) => option.value)).toEqual([
			"planned",
			"done",
		]);
		expect(dictionary.properties[0]).toBe(original);
		expect(() =>
			updateProperty(dictionary, {
				...original,
				options: [
					{ id: "planned", value: "planned", archived: true },
					{ id: "done", value: "done" },
				],
			}),
		).toThrow(/active option/i);
	});

	it("rejects incompatible editor and storage choices", () => {
		const dictionary = { ...emptyDictionary(), properties: [status()] };
		expect(() =>
			updateProperty(dictionary, {
				...status(),
				storage: "number",
				editor: "select",
			}),
		).toThrow(/incompatible/i);
		expect(() =>
			updateProperty(dictionary, {
				...status(),
				editor: "text",
			}),
		).toThrow(/choices require/i);
	});

	it("keeps the icon editor on text storage", () => {
		const property: PropertyDefinition = { ...status(), editor: "icon", options: [] };
		const dictionary = { ...emptyDictionary(), properties: [property] };
		expect(at(updateProperty(dictionary, property).properties, 0).editor).toBe("icon");
		expect(() => updateProperty(dictionary, { ...property, storage: "list" })).toThrow(
			"The icon editor is incompatible with list storage.",
		);
	});

	it("hides archived choices from suggestions and keeps their definitions", () => {
		const property = {
			...status(),
			options: [
				{ id: "planned", value: "planned" },
				{ id: "done", value: "done", archived: true },
			],
		};
		expect(suggestedOptions(property).map((option) => option.id)).toEqual(["planned"]);
		expect(property.options).toHaveLength(2);
	});

	it("moves choices one step and leaves edge moves unchanged", () => {
		const property = status();
		expect(moveOption(property, "done", -1).options.map((option) => option.id)).toEqual([
			"done",
			"planned",
		]);
		expect(moveOption(property, "planned", -1)).toBe(property);
		expect(() => moveOption(property, "missing", 1)).toThrow(/unknown option/i);
	});
});
