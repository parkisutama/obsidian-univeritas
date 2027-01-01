// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary, PropertyDefinition, PropertyUsage } from "./Model";
import { effectiveSchema } from "./Schema";

export interface AuditNote {
	readonly path: string;
	readonly frontmatter: Record<string, unknown>;
}

export type AuditFinding =
	| { readonly kind: "unknown-key"; readonly path: string; readonly key: string }
	| {
			readonly kind: "type-mismatch";
			readonly path: string;
			readonly key: string;
			readonly expected: string;
			readonly actual: string;
	  }
	| {
			readonly kind: "unknown-value";
			readonly path: string;
			readonly key: string;
			readonly value: unknown;
	  }
	| { readonly kind: "recommended-empty"; readonly path: string; readonly key: string }
	| {
			readonly kind: "missing-documentation";
			readonly scope: "property" | "object";
			readonly id: string;
			readonly name: string;
	  }
	| { readonly kind: "unused-property"; readonly key: string };

export interface PropertyAudit {
	readonly propertyId: string;
	readonly key: string;
	/** Number of schema usages across the Note standard and all objects. */
	readonly schemaCount: number;
	/** Number of scanned notes with this key, regardless of whether it is in their schema. */
	readonly noteCount: number;
	readonly recommendedSchemaCount: number;
	readonly recommendedEmptyNoteCount: number;
	readonly unknownValueCount: number;
	readonly typeMismatchCount: number;
}

export interface AuditReport {
	readonly complete: boolean;
	readonly scannedNoteCount: number;
	readonly schemaCount: number;
	readonly noteCount: number;
	readonly properties: readonly PropertyAudit[];
	readonly findings: readonly AuditFinding[];
}

function normalized(value: string): string {
	return value.normalize("NFC").toLocaleLowerCase();
}

function actualType(value: unknown): string {
	if (value === null) return "null";
	if (Array.isArray(value))
		return value.every((item) => typeof item === "string") ? "list" : "array";
	if (typeof value === "number" && !Number.isFinite(value)) return "number";
	return typeof value;
}

export function matchesType(
	property: Pick<PropertyDefinition, "storage">,
	value: unknown,
): boolean {
	switch (property.storage) {
		case "text":
		case "date":
		case "datetime":
			return typeof value === "string";
		case "number":
			return typeof value === "number" && Number.isFinite(value);
		case "checkbox":
			return typeof value === "boolean";
		case "list":
		case "tags":
			return Array.isArray(value) && value.every((item) => typeof item === "string");
	}
}

function valuesOf(value: unknown): readonly unknown[] {
	return Array.isArray(value) ? value : [value];
}

function empty(value: unknown): boolean {
	return (
		value === undefined ||
		value === null ||
		value === "" ||
		(Array.isArray(value) && value.length === 0)
	);
}

/** Guess the storage type from the values found in notes; mixed or blank values stay text. */
export function inferStorage(
	key: string,
	values: readonly unknown[],
): PropertyDefinition["storage"] {
	const present = values.filter((value) => !empty(value));
	const every = (test: (value: unknown) => boolean) => present.length > 0 && present.every(test);
	if (key === "tags") return "tags";
	if (values.some(Array.isArray) && values.every((value) => value === null || Array.isArray(value)))
		return "list";
	if (every((value) => typeof value === "boolean")) return "checkbox";
	if (every((value) => typeof value === "number")) return "number";
	if (every((value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)))
		return "date";
	if (every((value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)))
		return "datetime";
	return "text";
}

function usagesFor(
	dictionary: Dictionary,
	frontmatter: Record<string, unknown>,
): readonly PropertyUsage[] {
	const normalizedFields = new Map(
		Object.keys(frontmatter).map((key) => [normalized(key), frontmatter[key]]),
	);
	const object = dictionary.objects.find(
		({ marker }) => normalizedFields.get(normalized(marker.key)) === marker.value,
	);
	if (!object) return dictionary.base;
	try {
		return effectiveSchema(dictionary, object);
	} catch {
		return [...dictionary.base, ...object.properties];
	}
}

/** Read-only audit of a dictionary against a metadata index snapshot. */
export function auditDictionary(
	dictionary: Dictionary,
	notes: readonly AuditNote[],
	complete: boolean,
): AuditReport {
	const findings: AuditFinding[] = [];
	const propertyByKey = new Map(
		dictionary.properties.map((property) => [normalized(property.key), property]),
	);
	const managedKeys = new Set(propertyByKey.keys());
	for (const object of dictionary.objects) managedKeys.add(normalized(object.marker.key));

	const schemaCounts = new Map<string, number>();
	const recommendedCounts = new Map<string, number>();
	for (const usage of dictionary.base) {
		schemaCounts.set(usage.ref, (schemaCounts.get(usage.ref) ?? 0) + 1);
		if (usage.recommended)
			recommendedCounts.set(usage.ref, (recommendedCounts.get(usage.ref) ?? 0) + 1);
	}
	for (const object of dictionary.objects) {
		for (const usage of object.properties) {
			schemaCounts.set(usage.ref, (schemaCounts.get(usage.ref) ?? 0) + 1);
			if (usage.recommended)
				recommendedCounts.set(usage.ref, (recommendedCounts.get(usage.ref) ?? 0) + 1);
		}
	}

	const noteCounts = new Map<string, number>();
	const unknownValues = new Map<string, number>();
	const typeMismatches = new Map<string, number>();
	const recommendedEmpty = new Map<string, number>();
	for (const note of notes) {
		for (const key of Object.keys(note.frontmatter)) {
			const property = propertyByKey.get(normalized(key));
			if (!property) {
				if (!managedKeys.has(normalized(key)))
					findings.push({ kind: "unknown-key", path: note.path, key });
				continue;
			}
			noteCounts.set(property.id, (noteCounts.get(property.id) ?? 0) + 1);
			const value = note.frontmatter[key];
			if (value === null || value === "") continue;
			if (!matchesType(property, value)) {
				typeMismatches.set(property.id, (typeMismatches.get(property.id) ?? 0) + 1);
				findings.push({
					kind: "type-mismatch",
					path: note.path,
					key,
					expected: property.storage,
					actual: actualType(value),
				});
			} else if (property.options.length > 0) {
				const allowed = new Set(property.options.map((option) => option.value));
				for (const item of valuesOf(value)) {
					if (typeof item === "string" && !allowed.has(item)) {
						unknownValues.set(property.id, (unknownValues.get(property.id) ?? 0) + 1);
						findings.push({ kind: "unknown-value", path: note.path, key, value: item });
					}
				}
			}
		}

		for (const usage of usagesFor(dictionary, note.frontmatter)) {
			if (!usage.recommended) continue;
			const property = dictionary.properties.find(({ id }) => id === usage.ref);
			if (!property || !empty(note.frontmatter[property.key])) continue;
			recommendedEmpty.set(property.id, (recommendedEmpty.get(property.id) ?? 0) + 1);
			findings.push({ kind: "recommended-empty", path: note.path, key: property.key });
		}
	}

	for (const property of dictionary.properties) {
		if (!property.description?.trim() && !property.guidance?.trim()) {
			findings.push({
				kind: "missing-documentation",
				scope: "property",
				id: property.id,
				name: property.key,
			});
		}
		if ((schemaCounts.get(property.id) ?? 0) === 0)
			findings.push({ kind: "unused-property", key: property.key });
	}
	for (const object of dictionary.objects) {
		if (!object.description?.trim() && !object.guidance?.trim()) {
			findings.push({
				kind: "missing-documentation",
				scope: "object",
				id: object.id,
				name: object.name,
			});
		}
	}

	const properties = dictionary.properties.map((property) => ({
		propertyId: property.id,
		key: property.key,
		schemaCount: schemaCounts.get(property.id) ?? 0,
		noteCount: noteCounts.get(property.id) ?? 0,
		recommendedSchemaCount: recommendedCounts.get(property.id) ?? 0,
		recommendedEmptyNoteCount: recommendedEmpty.get(property.id) ?? 0,
		unknownValueCount: unknownValues.get(property.id) ?? 0,
		typeMismatchCount: typeMismatches.get(property.id) ?? 0,
	}));

	return {
		complete,
		scannedNoteCount: notes.length,
		schemaCount: [...schemaCounts.values()].reduce((sum, count) => sum + count, 0),
		noteCount: [...noteCounts.values()].reduce((sum, count) => sum + count, 0),
		properties,
		findings,
	};
}
