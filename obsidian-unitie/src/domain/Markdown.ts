// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary } from "./Model";
import { effectiveSchema } from "./Schema";

export interface DocumentationPage {
	readonly filename: string;
	readonly markdown: string;
}

function text(value: string): string {
	return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_[\]<>|]/g, "\\$&");
}

const INDEX = "Unitie Index.md";

/** A file name that Obsidian and common filesystems accept. */
function stem(name: string): string {
	const safe = name
		.normalize("NFC")
		.replace(/[\u0000-\u001f\\/:*?"<>|#^[\]]+/g, " ")
		.replace(/\s+/g, " ")
		.slice(0, 100)
		.replace(/^[. ]+|[. ]+$/g, "");
	return safe || "Untitled";
}

/** Earlier entries keep the plain name, so adding a definition never renames an existing page. */
function claim(taken: Set<string>, name: string, qualifier: string): string {
	let candidate = stem(name);
	for (let attempt = 1; taken.has(candidate.toLowerCase()); attempt++) {
		candidate = `${stem(name)} (${stem(qualifier)}${attempt > 1 ? ` ${attempt}` : ""})`;
	}
	taken.add(candidate.toLowerCase());
	return `${candidate}.md`;
}

function link(file: string, label: string): string {
	const target = encodeURIComponent(file).replace(/[()]/g, (character) =>
		character === "(" ? "%28" : "%29",
	);
	return `[${text(label)}](${target})`;
}

export function generateMarkdown(dictionary: Dictionary): DocumentationPage[] {
	const schemaByObject = dictionary.objects.map((object) => ({
		object,
		refs: new Set(effectiveSchema(dictionary, object).map((usage) => usage.ref)),
	}));
	const taken = new Set([INDEX.slice(0, -3).toLowerCase()]);
	// Properties claim names first: they are the pages people look up most.
	const propertyFiles = new Map(
		dictionary.properties.map((property) => [
			property.id,
			claim(taken, property.label, property.key),
		]),
	);
	const objectFiles = new Map(
		dictionary.objects.map((object) => [object.id, claim(taken, object.name, "object")]),
	);
	const objects = schemaByObject.map(({ object, refs }) => ({
		filename: objectFiles.get(object.id)!,
		markdown:
			[
				`# ${text(object.name)}`,
				object.description,
				object.guidance,
				"## Properties",
				...dictionary.properties
					.filter((property) => refs.has(property.id))
					.map((property) => `- ${link(propertyFiles.get(property.id)!, property.label)}`),
			]
				.filter(Boolean)
				.join("\n\n") + "\n",
	}));
	const properties = dictionary.properties.map((property) => ({
		filename: propertyFiles.get(property.id)!,
		markdown:
			[
				`# ${text(property.label)}`,
				`Key: ${text(property.key)}`,
				property.description,
				property.guidance,
				...(property.options.length
					? [
							"## Options",
							[
								"| Value | Label | Description |",
								"| --- | --- | --- |",
								...property.options.map(
									(option) =>
										`| ${text(option.value)} | ${text(option.label ?? "")} | ${text(option.description ?? "")} |`,
								),
							].join("\n"),
							...property.options
								.filter((option) => option.guidance)
								.map((option) => `### ${text(option.label || option.value)}\n\n${option.guidance}`),
						]
					: []),
				"## Used by",
				...schemaByObject
					.filter(({ refs }) => refs.has(property.id))
					.map(({ object }) => `- ${link(objectFiles.get(object.id)!, object.name)}`),
			]
				.filter(Boolean)
				.join("\n\n") + "\n",
	}));
	const index =
		[
			"# Unitie dictionary",
			"## Objects",
			...dictionary.objects.map(
				(object, index) => `- ${link(objects[index].filename, object.name)}`,
			),
			"## Properties",
			...dictionary.properties.map(
				(property, index) => `- ${link(properties[index].filename, property.label)}`,
			),
		].join("\n\n") + "\n";
	return [{ filename: INDEX, markdown: index }, ...objects, ...properties];
}
