// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary, PropertyDefinition, ValueOption } from "./Model";

function normalized(value: string): string {
	return value.normalize("NFC").toLocaleLowerCase();
}

/** Add a property (text by default) while preserving its entered key and label. */
export function addProperty(
	dictionary: Dictionary,
	key: string,
	label: string,
	newId: () => string = () => crypto.randomUUID(),
	storage: PropertyDefinition["storage"] = "text",
): Dictionary {
	const cleanKey = key.trim();
	const cleanLabel = label.trim();
	if (!cleanKey || !cleanLabel) throw new Error("Property key and label are required.");
	if (dictionary.properties.some((property) => normalized(property.key) === normalized(cleanKey))) {
		throw new Error("A property with this key already exists.");
	}

	const property: PropertyDefinition = {
		id: newId(),
		key: cleanKey,
		label: cleanLabel,
		storage,
		editor: storage,
		options: [],
	};
	if (!property.id.trim()) throw new Error("Property ID is required.");
	if (dictionary.properties.some((existing) => existing.id === property.id)) {
		throw new Error("A property with this ID already exists.");
	}
	return { ...dictionary, properties: [...dictionary.properties, property] };
}

/** Find entries by key or label substring, else suggest ones sharing a word (`status_task` → `status`). */
export function searchByName<T extends { readonly key: string; readonly label: string }>(
	entries: readonly T[],
	query: string,
): readonly T[] {
	const needle = normalized(query.trim());
	if (!needle) return entries;
	const matching = (terms: readonly string[]) =>
		entries.filter((entry) =>
			terms.some(
				(term) => normalized(entry.key).includes(term) || normalized(entry.label).includes(term),
			),
		);
	const direct = matching([needle]);
	return direct.length
		? direct
		: matching(needle.split(/[\s_-]+/).filter((word) => word.length >= 3));
}

export function searchProperties(
	dictionary: Dictionary,
	query: string,
): readonly PropertyDefinition[] {
	return searchByName(dictionary.properties, query);
}

/** Names of the objects whose schema, including the Note standard, contains the property. */
export function usedBy(dictionary: Dictionary, propertyId: string): readonly string[] {
	return dictionary.objects
		.filter((object) =>
			[...dictionary.base, ...object.properties].some((usage) => usage.ref === propertyId),
		)
		.map((object) => object.name);
}

/** Look up a property by its NFC-normalized, case-insensitive key. */
export function findProperty(
	dictionary: Pick<Dictionary, "properties">,
	key: string,
): PropertyDefinition | undefined {
	const wanted = normalized(key.trim());
	return dictionary.properties.find((property) => normalized(property.key) === wanted);
}

/** Find an option by the exact property key and exact stored option value. */
export function findOption(
	dictionary: Dictionary,
	key: string,
	value: string,
): ValueOption | undefined {
	return findProperty(dictionary, key)?.options.find((option) => option.value === value);
}
