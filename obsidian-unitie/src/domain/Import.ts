// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import {
	type Dictionary,
	type ObjectDefinition,
	type PropertyUsage,
	parseDictionary,
	withoutLocalObjectSettings,
} from "./Model";
import { effectiveSchema, validateDefault } from "./Schema";

export function parsePackage(text: string): Dictionary {
	const parsed: unknown = JSON.parse(text);
	if (
		!parsed ||
		typeof parsed !== "object" ||
		!("schemaVersion" in parsed) ||
		parsed.schemaVersion !== 1
	) {
		throw new Error("Unsupported Unitie package.");
	}
	if ("dictionary" in parsed) return received(parseDictionary(parsed.dictionary));
	const root = parsed as Record<string, unknown>;
	return received(
		parseDictionary({
			properties: root.properties,
			base: root.base ?? [],
			objects: root.objects,
			templates: root.templates ?? [],
		}),
	);
}

/** A file path from another vault means nothing here. */
function received(dictionary: Dictionary): Dictionary {
	const { objectTrigger: _, iconFolder: __, ...shared } = dictionary;
	return validate({ ...shared, objects: shared.objects.map(withoutLocalObjectSettings) });
}

function validate(dictionary: Dictionary): Dictionary {
	for (const usage of dictionary.base) {
		const property = dictionary.properties.find((entry) => entry.id === usage.ref);
		if (!property) throw new Error("Unknown Note standard property.");
		validateDefault(property, usage);
	}
	for (const object of dictionary.objects) effectiveSchema(dictionary, object);
	return dictionary;
}

export type ImportDecision = "local" | "incoming" | { readonly separateKey: string };

export function mergePackage(
	local: Dictionary,
	incoming: Dictionary,
	resolve: (conflict: string) => ImportDecision | undefined,
	preview = false,
): { candidate: Dictionary; conflicts: string[] } {
	const conflicts: string[] = [];
	const refs = new Map<string, string>();
	const optionRefs = new Map<string, string>();
	const properties = [...local.properties];
	function decision(message: string): ImportDecision {
		conflicts.push(message);
		return resolve(message) ?? "local";
	}
	for (const property of incoming.properties) {
		const byId = properties.find((entry) => entry.id === property.id);
		const byKey = properties.find(
			(entry) =>
				entry.key.normalize("NFC").toLowerCase() === property.key.normalize("NFC").toLowerCase(),
		);
		if (byId && byKey && byId !== byKey)
			throw new Error(`Property ID and key conflict with different local entries: ${property.key}`);
		const existing = byId ?? byKey;
		if (!existing) {
			properties.push(property);
			continue;
		}
		refs.set(property.id, existing.id);
		if (JSON.stringify(existing) === JSON.stringify(property)) continue;
		const use = decision(`Property ${property.key}`);
		if (typeof use === "object") {
			const key = use.separateKey.trim();
			if (
				!key ||
				properties.some(
					(entry) =>
						entry.key.normalize("NFC").toLowerCase() === key.normalize("NFC").toLowerCase(),
				)
			) {
				throw new Error(`Choose a unique key for ${property.key}.`);
			}
			const id = `import:${JSON.stringify([property.id, key])}`;
			refs.set(property.id, id);
			const options = property.options.map((option) => {
				const newId = `import:${JSON.stringify([property.id, key, option.id])}`;
				optionRefs.set(option.id, newId);
				return { ...option, id: newId };
			});
			properties.push({ ...property, id, key, options });
			continue;
		}
		const chosen = use === "incoming" ? { ...property, id: existing.id } : existing;
		if (use === "incoming") properties[properties.indexOf(existing)] = chosen;
		for (const option of property.options) {
			const match = chosen.options.find((entry) => entry.value === option.value);
			if (match) optionRefs.set(option.id, match.id);
		}
	}
	function mapUsage(usage: PropertyUsage): PropertyUsage {
		return {
			...usage,
			ref: refs.get(usage.ref) ?? usage.ref,
			...(usage.defaultOption
				? { defaultOption: optionRefs.get(usage.defaultOption) ?? usage.defaultOption }
				: {}),
		};
	}
	function combine<T>(
		left: readonly T[],
		right: readonly T[],
		identify: (value: T) => string,
		label: string,
		shared: (value: T) => unknown = (value) => value,
	): T[] {
		const map = new Map(left.map((entry) => [identify(entry), entry]));
		for (const entry of right) {
			const id = identify(entry);
			const existing = map.get(id);
			if (existing === undefined) map.set(id, entry);
			else if (
				JSON.stringify(shared(existing)) !== JSON.stringify(shared(entry)) &&
				decision(`${label} ${id}`) === "incoming"
			)
				map.set(id, entry);
		}
		return [...map.values()];
	}
	const localObjects = new Map(local.objects.map((object) => [object.id, object]));
	function incomingObject(object: ObjectDefinition): ObjectDefinition {
		const existing = localObjects.get(object.id);
		return {
			...withoutLocalObjectSettings(object),
			properties: object.properties.map(mapUsage),
			...(existing?.templaterFile ? { templaterFile: existing.templaterFile } : {}),
			...(existing?.outputFolder ? { outputFolder: existing.outputFolder } : {}),
		};
	}
	const candidate = {
		...local,
		properties,
		base: combine(
			local.base,
			incoming.base.map(mapUsage),
			(entry) => entry.ref,
			"Note standard usage",
		),
		objects: combine(
			local.objects,
			incoming.objects.map(incomingObject),
			(entry) => entry.id,
			"Object",
			withoutLocalObjectSettings,
		),
		templates: combine(local.templates, incoming.templates, (entry) => entry.id, "Template"),
	};
	if (preview) return { candidate, conflicts };
	const markers = new Set<string>();
	for (const object of candidate.objects) {
		const marker = JSON.stringify([
			object.marker.key.normalize("NFC").toLowerCase(),
			object.marker.value.normalize("NFC").toLowerCase(),
		]);
		if (markers.has(marker)) throw new Error(`Duplicate object marker: ${object.marker.value}`);
		markers.add(marker);
	}
	return { candidate: validate(parseDictionary(candidate)), conflicts };
}
