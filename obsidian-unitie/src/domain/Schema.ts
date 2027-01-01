// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type {
	Dictionary,
	ObjectDefinition,
	PropertyDefinition,
	PropertyUsage,
	PropertyValue,
} from "./Model";

/** Return the Note standard (base) followed by object-only properties, once per property ID. */
export function effectiveSchema(dictionary: Dictionary, object: ObjectDefinition): PropertyUsage[] {
	const properties = new Map(dictionary.properties.map((property) => [property.id, property]));
	const usages = new Map<string, PropertyUsage>();
	const ordered: string[] = [];

	for (const usage of dictionary.base) {
		const property = properties.get(usage.ref);
		if (!property) throw new Error(`Unknown property reference: ${usage.ref}.`);
		validateDefault(property, usage);
		usages.set(usage.ref, usage);
		ordered.push(usage.ref);
	}

	for (const usage of object.properties) {
		const property = properties.get(usage.ref);
		if (!property) throw new Error(`Unknown property reference: ${usage.ref}.`);
		const inherited = usages.get(usage.ref);
		let merged = usage;
		if (inherited) {
			merged = { ...inherited, ...usage };
			if (usage.defaultValue !== undefined) {
				const { defaultOption: _defaultOption, ...withoutDefaultOption } = merged;
				merged = withoutDefaultOption;
			} else if (usage.defaultOption !== undefined) {
				const { defaultValue: _defaultValue, ...withoutDefaultValue } = merged;
				merged = withoutDefaultValue;
			}
		}
		validateDefault(property, merged);
		if (!inherited) ordered.push(usage.ref);
		usages.set(usage.ref, merged);
	}

	return ordered
		.flatMap((ref, index) => {
			const usage = usages.get(ref);
			return usage ? [{ usage, index }] : [];
		})
		.sort(
			(left, right) => (left.usage.position ?? left.index) - (right.usage.position ?? right.index),
		)
		.map(({ usage }) => usage);
}

/** Throw when a usage's initial value does not fit its property's storage and editor. */
export function validateDefault(property: PropertyDefinition, usage: PropertyUsage): void {
	if (usage.defaultOption !== undefined) {
		if (usage.defaultValue !== undefined)
			throw new Error("A usage cannot set both a default value and a default option.");
		if (property.editor !== "select")
			throw new Error("A default option requires a single-select property.");
		const option = property.options.find((candidate) => candidate.id === usage.defaultOption);
		if (!option || option.archived)
			throw new Error("The default option must be an active option of the property.");
		return;
	}

	const value = usage.defaultValue;
	if (value === undefined) return;
	if (!matchesStorage(property, value) || !matchesEditor(property, value)) {
		throw new Error(
			`Default value does not match the ${property.editor} editor and ${property.storage} storage.`,
		);
	}

	if (property.options.length > 0) {
		const allowed = new Set(
			property.options.filter((option) => !option.archived).map((option) => option.value),
		);
		const values = Array.isArray(value) ? value : [value];
		if (values.some((item) => typeof item !== "string" || !allowed.has(item))) {
			throw new Error("Default value must use active options of the property.");
		}
	}
}

function matchesStorage(property: PropertyDefinition, value: PropertyValue): boolean {
	switch (property.storage) {
		case "text":
		case "date":
		case "datetime":
			return typeof value === "string";
		case "list":
		case "tags":
			return Array.isArray(value) && value.every((item) => typeof item === "string");
		case "number":
			return typeof value === "number" && Number.isFinite(value);
		case "checkbox":
			return typeof value === "boolean";
	}
}

function matchesEditor(property: PropertyDefinition, value: PropertyValue): boolean {
	switch (property.editor) {
		case "select":
		case "relation":
			return typeof value === "string" || Array.isArray(value);
		case "text":
		case "icon":
		case "date":
		case "datetime":
			return typeof value === "string";
		case "multi-select":
			return Array.isArray(value) && value.every((item) => typeof item === "string");
		case "number":
		case "progress":
			return typeof value === "number" && Number.isFinite(value);
		case "checkbox":
			return typeof value === "boolean";
		case "list":
		case "tags":
			return Array.isArray(value) && value.every((item) => typeof item === "string");
	}
}
