// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary, PropertyDefinition, ValueOption } from "./Model";
import { parseDictionary } from "./Model";
import { validateDefault } from "./Schema";

/** Replace a property definition while keeping the stored value for every retained option ID. */
export function updateProperty(dictionary: Dictionary, property: PropertyDefinition): Dictionary {
	const index = dictionary.properties.findIndex((current) => current.id === property.id);
	const previous = dictionary.properties[index];
	if (!previous) throw new Error(`Unknown property ID: ${property.id}.`);
	const oldValues = new Map(previous.options.map((option) => [option.id, option.value]));
	const updated: PropertyDefinition = {
		...property,
		options: property.options.map((option) => {
			const value = oldValues.get(option.id);
			return value === undefined ? option : { ...option, value };
		}),
	};
	validateEditor(updated);
	const properties = [...dictionary.properties];
	properties[index] = updated;
	const result = { ...dictionary, properties };
	parseDictionary(result);

	for (const usage of result.base) {
		if (usage.ref === updated.id) validateDefault(updated, usage);
	}
	for (const object of result.objects) {
		for (const usage of object.properties) {
			if (usage.ref === updated.id) validateDefault(updated, usage);
		}
	}
	return result;
}

/** Return active choices in their configured order. */
export function suggestedOptions(property: PropertyDefinition): readonly ValueOption[] {
	return property.options.filter((option) => !option.archived);
}

/** Move an option one position up (-1) or down (1), preserving all other fields. */
export function moveOption(
	property: PropertyDefinition,
	id: string,
	direction: -1 | 1,
): PropertyDefinition {
	const index = property.options.findIndex((option) => option.id === id);
	const moved = property.options[index];
	if (!moved) throw new Error(`Unknown option ID: ${id}.`);
	const destination = index + direction;
	const displaced = property.options[destination];
	// Nothing to swap with at either end.
	if (!displaced) return property;
	const options = [...property.options];
	options[index] = displaced;
	options[destination] = moved;
	return { ...property, options };
}

function validateEditor(property: PropertyDefinition): void {
	const compatible: Record<PropertyDefinition["editor"], readonly PropertyDefinition["storage"][]> =
		{
			text: ["text"],
			list: ["list"],
			tags: ["tags"],
			number: ["number"],
			date: ["date"],
			datetime: ["datetime"],
			checkbox: ["checkbox"],
			select: ["text"],
			"multi-select": ["list", "tags"],
			relation: ["text", "list"],
			progress: ["number"],
			icon: ["text"],
		};
	if (!compatible[property.editor].includes(property.storage)) {
		throw new Error(
			`The ${property.editor} editor is incompatible with ${property.storage} storage.`,
		);
	}
	if (
		property.options.length > 0 &&
		property.editor !== "select" &&
		property.editor !== "multi-select"
	) {
		throw new Error("Choices require a select or multi-select editor.");
	}
}
