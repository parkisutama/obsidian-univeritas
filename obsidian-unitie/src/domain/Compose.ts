// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary, ObjectDefinition, PropertyValue } from "./Model";
import { effectiveSchema } from "./Schema";

export interface ComposeConflict {
	readonly key: string;
	readonly schemaValue: PropertyValue;
	readonly templateValue: unknown;
}

/** A template's frontmatter and the text after it. Throws when it is not closed or not a mapping. */
export function templateFrontmatter(
	template: string,
	parse: (text: string) => unknown,
): {
	frontmatter: Record<string, unknown>;
	body: string;
} {
	const split = /^---\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(template);
	if (template.startsWith("---\n") || template.startsWith("---\r\n")) {
		if (split?.index !== 0) throw new Error("Template frontmatter is not closed.");
	}
	const header = split?.index === 0 ? split : undefined;
	// The one group always takes part in a match, so the fallback is never used.
	const raw = header ? parse(header[1] ?? "") : null;
	if (raw != null && (typeof raw !== "object" || Array.isArray(raw))) {
		throw new Error("Template frontmatter must be a mapping.");
	}
	return {
		frontmatter: (raw ?? {}) as Record<string, unknown>,
		body: header ? template.slice(header[0].length) : template,
	};
}

/** Each property of the object's schema with the value a note starts with, then the type marker. */
export function ensuredProperties(
	dictionary: Dictionary,
	object: ObjectDefinition,
): {
	key: string;
	initial: PropertyValue | undefined;
	list: boolean;
}[] {
	const ensured = effectiveSchema(dictionary, object).flatMap((usage) => {
		const property = dictionary.properties.find((entry) => entry.id === usage.ref);
		if (!property || property.key === object.marker.key) return [];
		const option = property.options.find((entry) => entry.id === usage.defaultOption);
		return [
			{
				key: property.key,
				initial: option?.value ?? usage.defaultValue,
				list: property.storage === "list" || property.storage === "tags",
			},
		];
	});
	return [...ensured, { key: object.marker.key, initial: object.marker.value, list: false }];
}

const blank = (value: unknown): boolean =>
	value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);

/**
 * Completes frontmatter a template wrote: missing schema keys are added and empty ones get the
 * default. A value the template set stays, except the object marker. Returns what differs.
 */
export function ensureFrontmatter(
	dictionary: Dictionary,
	object: ObjectDefinition,
	frontmatter: Record<string, unknown>,
): string[] {
	const differs: string[] = [];
	const normalized = (key: string): string => key.normalize("NFC").toLocaleLowerCase();
	for (const { key, initial, list } of ensuredProperties(dictionary, object)) {
		const name =
			Object.keys(frontmatter).find((entry) => normalized(entry) === normalized(key)) ?? key;
		const held = Object.hasOwn(frontmatter, name) ? frontmatter[name] : undefined;
		const value = Array.isArray(initial) ? [...initial] : initial;
		if (blank(held)) {
			if (value !== undefined) frontmatter[name] = value;
			else if (held === undefined) frontmatter[name] = list ? [] : null;
		} else if (value !== undefined && JSON.stringify(held) !== JSON.stringify(value)) {
			if (key === object.marker.key) {
				frontmatter[name] = value;
				differs.push(
					`${name}: template ${JSON.stringify(held)} replaced by the object marker ${JSON.stringify(value)}`,
				);
			} else {
				differs.push(`${name}: template ${JSON.stringify(held)}, default ${JSON.stringify(value)}`);
			}
		}
	}
	return differs;
}

export function composeNote(
	dictionary: Dictionary,
	object: ObjectDefinition,
	template: string,
	yaml: { parse(text: string): unknown; stringify(value: unknown): string },
	resolve: (conflict: ComposeConflict) => "schema" | "template" | undefined,
): { markdown: string; conflicts: ComposeConflict[]; missing: string[] } {
	const { frontmatter, body } = templateFrontmatter(template, yaml.parse);
	const entries = new Map(Object.entries(frontmatter));
	const conflicts: ComposeConflict[] = [];
	function merge(key: string, schemaValue: PropertyValue): void {
		if (entries.has(key) && JSON.stringify(entries.get(key)) !== JSON.stringify(schemaValue)) {
			const conflict = { key, schemaValue, templateValue: entries.get(key) };
			conflicts.push(conflict);
			if (resolve(conflict) !== "schema") return;
		}
		entries.set(key, schemaValue);
	}
	for (const usage of effectiveSchema(dictionary, object)) {
		const property = dictionary.properties.find((entry) => entry.id === usage.ref);
		if (!property || property.key === object.marker.key) continue;
		const option = property.options.find((entry) => entry.id === usage.defaultOption);
		const initial = option?.value ?? usage.defaultValue;
		if (initial !== undefined) merge(property.key, initial);
		// No default: list the property anyway so it can be filled in; a template value stays.
		else if (!entries.has(property.key)) {
			entries.set(
				property.key,
				property.storage === "list" || property.storage === "tags" ? [] : null,
			);
		}
	}
	merge(object.marker.key, object.marker.value);
	const missing = effectiveSchema(dictionary, object).flatMap((usage) => {
		const property = usage.recommended
			? dictionary.properties.find((entry) => entry.id === usage.ref)
			: undefined;
		if (!property) return [];
		const value = entries.get(property.key);
		return value === undefined ||
			value === null ||
			value === "" ||
			(Array.isArray(value) && !value.length)
			? [property.label]
			: [];
	});
	return {
		markdown: `---\n${yaml.stringify(Object.fromEntries(entries)).trimEnd()}\n---\n${body}`,
		conflicts,
		missing,
	};
}
