// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type Dictionary, withoutLocalObjectSettings } from "./Model";

export function exportPackage(dictionary: Dictionary, objectIds?: readonly string[]): string {
	let selected = dictionary;
	if (objectIds) {
		const ids = new Set(objectIds);
		const objects = dictionary.objects.filter((entry) => ids.has(entry.id));
		const references = new Set(
			[...dictionary.base, ...objects.flatMap((entry) => entry.properties)].map(
				(entry) => entry.ref,
			),
		);
		selected = {
			base: dictionary.base,
			objects,
			properties: dictionary.properties.filter((entry) => references.has(entry.id)),
			templates: dictionary.templates.filter((entry) => ids.has(entry.objectId)),
		};
	}
	return JSON.stringify(
		{
			schemaVersion: 1,
			properties: selected.properties,
			base: selected.base,
			objects: selected.objects.map(withoutLocalObjectSettings),
			templates: selected.templates,
		},
		null,
		2,
	);
}
