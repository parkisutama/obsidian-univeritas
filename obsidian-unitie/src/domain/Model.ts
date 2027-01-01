// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

export type StorageType = "text" | "list" | "tags" | "number" | "date" | "datetime" | "checkbox";
export type PropertyEditor =
	| StorageType
	| "select"
	| "multi-select"
	| "relation"
	| "progress"
	| "icon";
export type PropertyValue = string | number | boolean | readonly string[];
export type PropertyDateFormat = "native" | "short" | "medium" | "long" | "iso";
export type PropertyVisibility = "always" | "hide-empty" | "hidden";

export type BasesViewType = "table" | "cards" | "list";
export type BasesValueStyle = "badge" | "dot";

/** How Obsidian's own Bases views show the property. Absent fields mean badge, in every view. */
export interface PropertyBasesDisplay {
	readonly style?: BasesValueStyle;
	readonly hiddenIn?: readonly BasesViewType[];
}

/** Read-only display preferences; values remain in native frontmatter form. */
export interface PropertyPresentation {
	readonly dateFormat?: PropertyDateFormat;
	readonly visibility?: PropertyVisibility;
	readonly bases?: PropertyBasesDisplay;
}

export interface ValueOption {
	readonly id: string;
	readonly value: string;
	readonly label?: string;
	readonly description?: string;
	readonly guidance?: string;
	readonly color?: string;
	readonly icon?: string;
	readonly archived?: boolean;
}

export interface PropertyDefinition {
	readonly id: string;
	readonly key: string;
	readonly label: string;
	readonly description?: string;
	readonly guidance?: string;
	readonly icon?: string;
	readonly storage: StorageType;
	readonly editor: PropertyEditor;
	readonly options: readonly ValueOption[];
	readonly presentation?: PropertyPresentation;
}

export interface PropertyUsage {
	readonly ref: string;
	readonly defaultValue?: PropertyValue;
	readonly defaultOption?: string;
	readonly recommended?: boolean;
	readonly position?: number;
}

export interface ObjectDefinition {
	readonly id: string;
	readonly name: string;
	readonly description?: string;
	readonly guidance?: string;
	readonly marker: { readonly key: string; readonly value: string };
	readonly properties: readonly PropertyUsage[];
	/** Vault path of a Templater template file. Vault-specific, so never part of a package. */
	readonly templaterFile?: string;
	/** Vault-relative default for new notes of this object. */
	readonly outputFolder?: string;
}

export function withoutTemplaterFile({
	templaterFile: _,
	...object
}: ObjectDefinition): ObjectDefinition {
	return object;
}

export function withoutLocalObjectSettings({
	templaterFile: _,
	outputFolder: __,
	...object
}: ObjectDefinition): ObjectDefinition {
	return object;
}

export interface ObjectTriggerOptions {
	readonly enabled: boolean;
	readonly symbol: string;
}

export const DEFAULT_OBJECT_TRIGGER: ObjectTriggerOptions = Object.freeze({
	enabled: false,
	symbol: "@",
});

export function validObjectTriggerSymbol(value: unknown): value is string {
	return typeof value === "string" && /^[@#!%&;:~^]$/.test(value);
}

export interface NoteTemplate {
	readonly id: string;
	readonly name: string;
	readonly objectId: string;
	readonly markdown: string;
}

export interface Dictionary {
	readonly properties: readonly PropertyDefinition[];
	readonly base: readonly PropertyUsage[];
	readonly objects: readonly ObjectDefinition[];
	readonly templates: readonly NoteTemplate[];
	readonly objectTrigger?: ObjectTriggerOptions;
	/** Vault-relative folder of custom SVG icons. Local to one vault, never part of a package. */
	readonly iconFolder?: string;
}

export function emptyDictionary(): Dictionary {
	return { properties: [], base: [], objects: [], templates: [] };
}

function record(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
	return typeof value === "string" && value.trim().length > 0;
}

function optionalText(fields: Record<string, unknown>, keys: readonly string[]): boolean {
	return keys.every((key) => fields[key] === undefined || typeof fields[key] === "string");
}

function usage(value: unknown): boolean {
	if (!record(value) || !text(value.ref) || !optionalText(value, ["defaultOption"])) return false;
	const initial = value.defaultValue;
	return (
		(value.position === undefined ||
			(typeof value.position === "number" &&
				Number.isSafeInteger(value.position) &&
				value.position >= 0)) &&
		(value.recommended === undefined || typeof value.recommended === "boolean") &&
		(initial === undefined ||
			typeof initial === "string" ||
			typeof initial === "boolean" ||
			(typeof initial === "number" && Number.isFinite(initial)) ||
			(Array.isArray(initial) && initial.every((item) => typeof item === "string")))
	);
}

const storageTypes: readonly string[] = [
	"text",
	"list",
	"tags",
	"number",
	"date",
	"datetime",
	"checkbox",
];
const editors = [...storageTypes, "select", "multi-select", "relation", "progress", "icon"];
const dateFormats: readonly string[] = ["native", "short", "medium", "long", "iso"];
const visibilities: readonly string[] = ["always", "hide-empty", "hidden"];
const basesStyles: readonly unknown[] = ["badge", "dot"];
const basesViews: readonly unknown[] = ["table", "cards", "list"];

function basesDisplay(value: unknown): boolean {
	return (
		record(value) &&
		(value.style === undefined || basesStyles.includes(value.style)) &&
		(value.hiddenIn === undefined ||
			(Array.isArray(value.hiddenIn) && value.hiddenIn.every((view) => basesViews.includes(view))))
	);
}

export function parseDictionary(value: unknown): Dictionary {
	if (!record(value)) throw new Error("Invalid Unitie dictionary.");
	const { properties, base, objects, templates, objectTrigger, iconFolder } = value;
	if (iconFolder !== undefined && typeof iconFolder !== "string") {
		throw new Error("Invalid Unitie icon folder.");
	}
	if (
		objectTrigger !== undefined &&
		(!record(objectTrigger) ||
			typeof objectTrigger.enabled !== "boolean" ||
			!validObjectTriggerSymbol(objectTrigger.symbol))
	)
		throw new Error("Invalid Unitie object trigger.");
	if (![properties, base, objects, templates].every(Array.isArray)) {
		throw new Error("Unitie dictionary collections are missing.");
	}
	const ids = new Set<string>();
	function entity(entry: unknown): entry is Record<string, unknown> {
		if (!record(entry) || !text(entry.id) || ids.has(entry.id)) return false;
		ids.add(entry.id);
		return true;
	}

	const keys = new Set<string>();
	for (const property of properties as unknown[]) {
		if (
			!entity(property) ||
			!text(property.key) ||
			!text(property.label) ||
			typeof property.storage !== "string" ||
			!storageTypes.includes(property.storage) ||
			typeof property.editor !== "string" ||
			!editors.includes(property.editor) ||
			!optionalText(property, ["description", "guidance", "icon"]) ||
			!Array.isArray(property.options)
		)
			throw new Error("Invalid Unitie property.");
		if (
			property.presentation !== undefined &&
			(!record(property.presentation) ||
				(property.presentation.dateFormat !== undefined &&
					(typeof property.presentation.dateFormat !== "string" ||
						!dateFormats.includes(property.presentation.dateFormat))) ||
				(property.presentation.visibility !== undefined &&
					(typeof property.presentation.visibility !== "string" ||
						!visibilities.includes(property.presentation.visibility))) ||
				(property.presentation.bases !== undefined && !basesDisplay(property.presentation.bases)))
		) {
			throw new Error("Invalid Unitie property presentation.");
		}
		const key = property.key.normalize("NFC").toLowerCase();
		if (keys.has(key)) throw new Error("Duplicate Unitie property key.");
		keys.add(key);
		const values = new Set<string>();
		for (const option of property.options) {
			if (
				!entity(option) ||
				typeof option.value !== "string" ||
				values.has(option.value) ||
				!optionalText(option, ["label", "description", "guidance", "color", "icon"]) ||
				(option.archived !== undefined && typeof option.archived !== "boolean")
			) {
				throw new Error("Invalid Unitie value option.");
			}
			values.add(option.value);
		}
	}

	for (const object of objects as unknown[]) {
		if (
			!entity(object) ||
			!text(object.name) ||
			!optionalText(object, ["description", "guidance", "templaterFile", "outputFolder"]) ||
			!record(object.marker) ||
			!text(object.marker.key) ||
			!text(object.marker.value) ||
			!Array.isArray(object.properties) ||
			!object.properties.every(usage)
		) {
			throw new Error("Invalid Unitie object.");
		}
	}
	for (const template of templates as unknown[]) {
		if (
			!entity(template) ||
			!text(template.name) ||
			!text(template.objectId) ||
			typeof template.markdown !== "string"
		)
			throw new Error("Invalid Unitie template.");
	}
	if (!(base as unknown[]).every(usage)) throw new Error("Invalid Note standard.");

	const dictionary = value as unknown as Dictionary;
	const byId = new Map(dictionary.properties.map((property) => [property.id, property]));
	for (const references of [
		dictionary.base,
		...dictionary.objects.map((object) => object.properties),
	]) {
		const seen = new Set<string>();
		for (const reference of references) {
			const property = byId.get(reference.ref);
			if (
				!property ||
				seen.has(reference.ref) ||
				(reference.defaultOption !== undefined &&
					!property.options.some((option) => option.id === reference.defaultOption))
			) {
				throw new Error("Invalid Unitie property reference.");
			}
			seen.add(reference.ref);
		}
	}
	const objectIds = new Set(dictionary.objects.map((object) => object.id));
	if (dictionary.templates.some((template) => !objectIds.has(template.objectId))) {
		throw new Error("Invalid Unitie template reference.");
	}
	return dictionary;
}
