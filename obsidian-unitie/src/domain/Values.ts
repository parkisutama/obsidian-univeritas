// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { PropertyDefinition, ValueOption } from "./Model";

const fold = (key: string): string => key.normalize("NFC").toLowerCase();

/** Only these hold options as Obsidian edits them. */
export function pickable(property: PropertyDefinition): boolean {
	return property.storage === "text" || property.storage === "list" || property.storage === "tags";
}

export function propertyForKey(
	properties: readonly PropertyDefinition[],
	key: string,
): PropertyDefinition | undefined {
	return properties.find(
		(property) =>
			pickable(property) &&
			(property.editor === "icon" || property.options.length > 0) &&
			fold(property.key) === fold(key),
	);
}

/** The note's own spelling of the key, if it already has the property. */
function ownKey(
	frontmatter: Record<string, unknown>,
	property: PropertyDefinition,
): string | undefined {
	const spellings = Object.keys(frontmatter).filter((key) => fold(key) === fold(property.key));
	if (spellings.length > 1) {
		throw new Error(
			`This note spells the property more than once (${spellings.join(", ")}). Keep one first.`,
		);
	}
	return spellings[0];
}

/** Obsidian writes tags with or without #, and ignores their case. */
function comparable(property: PropertyDefinition, value: unknown): string {
	const text = String(value).normalize("NFC");
	return property.storage === "tags" ? text.replace(/^#/, "").toLocaleLowerCase() : text;
}

export function optionFor(property: PropertyDefinition, value: string): ValueOption | undefined {
	return property.options.find(
		(option) => comparable(property, option.value) === comparable(property, value),
	);
}

/** The stored values one by one; tags may be written as one string. */
export function entries(property: PropertyDefinition, current: unknown): unknown[] {
	if (Array.isArray(current)) return current;
	if (current === undefined || current === null || current === "") return [];
	return property.storage === "tags" && typeof current === "string"
		? current.split(/[,\s]+/).filter(Boolean)
		: [current];
}

/** A value already stored as a list stays a list, so nothing in it is lost. */
export function holdsMany(
	property: PropertyDefinition,
	frontmatter: Record<string, unknown>,
): boolean {
	const key = ownKey(frontmatter, property);
	return (
		property.storage === "list" ||
		property.storage === "tags" ||
		property.editor === "multi-select" ||
		(key !== undefined && Array.isArray(frontmatter[key]))
	);
}

export function selectedValues(
	frontmatter: Record<string, unknown>,
	property: PropertyDefinition,
): string[] {
	const key = ownKey(frontmatter, property);
	return key === undefined ? [] : entries(property, frontmatter[key]).map(String);
}

/** Set or clear (null) a single value; for lists, toggle membership. */
export function chooseValue(
	frontmatter: Record<string, unknown>,
	property: PropertyDefinition,
	value: string | null,
): void {
	const key = ownKey(frontmatter, property) ?? property.key;
	if (property.editor === "icon") {
		const current = frontmatter[key];
		if (current !== undefined && current !== null && typeof current !== "string")
			throw new Error(`The "${key}" property must contain text to choose an icon.`);
	}
	if (!holdsMany(property, frontmatter)) {
		frontmatter[key] = value;
		return;
	}
	if (value === null) return;
	const current = entries(property, frontmatter[key]);
	const others = current.filter(
		(entry) => comparable(property, entry) !== comparable(property, value),
	);
	frontmatter[key] = others.length < current.length ? others : [...current, value];
}
