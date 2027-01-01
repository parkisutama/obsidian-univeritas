// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import type { AuditNote } from "../domain/Audit";
import type { Dictionary, PropertyDefinition, StorageType } from "../domain/Model";
import { scanMetadata } from "./MetadataIndex";

export interface VaultValue {
	readonly value: string;
	/** How often notes hold it, as a scalar or a list item. */
	readonly count: number;
	/** The first value seen as the note holds it, for type-aware matching. */
	readonly raw: string | number | boolean;
}

export interface VaultProperty {
	readonly key: string;
	readonly obsidianType?: string;
	readonly noteCount: number;
	/** Most used first. */
	readonly values: readonly VaultValue[];
	/** Present when the dictionary manages this key. */
	readonly definition?: PropertyDefinition;
}

export interface PropertyType {
	readonly name: string;
	readonly type: string;
}

export function normalizedKey(key: string): string {
	return key.normalize("NFC").toLocaleLowerCase();
}

interface TypeManager {
	getAllProperties?: unknown;
	setType?: unknown;
	setUserType?: unknown;
	isTypeLocked?: unknown;
	getAssignedWidget?: unknown;
	getUserAssignedWidget?: unknown;
}

/** Obsidian's type manager is not in the public typings, so it is only reached from here. */
function typeManager(app: App): TypeManager | undefined {
	return (app as unknown as { metadataTypeManager?: TypeManager }).metadataTypeManager;
}

/** The type assigned to a key; null when Obsidian only guesses it, undefined when it cannot tell. */
export function assignedWidget(app: App, key: string): string | null | undefined {
	try {
		const manager = typeManager(app);
		const read = [manager?.getAssignedWidget, manager?.getUserAssignedWidget].find(
			(method) => typeof method === "function",
		);
		if (!read) return undefined;
		const widget: unknown = (read as (name: string) => unknown).call(manager, key);
		return typeof widget === "string" && widget ? widget : null;
	} catch {
		return undefined;
	}
}

/** Obsidian's type per normalized key; empty when it cannot tell. */
export function readPropertyTypes(app: App): Map<string, PropertyType> {
	const types = new Map<string, PropertyType>();
	try {
		const manager = typeManager(app);
		if (typeof manager?.getAllProperties !== "function") return types;
		const all: unknown = manager.getAllProperties();
		if (typeof all !== "object" || all === null) return types;
		for (const [key, entry] of Object.entries(all as Record<string, unknown>)) {
			const { name, widget } = (entry ?? {}) as { name?: unknown; widget?: unknown };
			if (typeof widget !== "string") continue;
			const spelled = typeof name === "string" && name ? name : key;
			types.set(normalizedKey(spelled), { name: spelled, type: widget });
		}
	} catch {
		// A differently shaped manager: types are unknown.
		types.clear();
	}
	return types;
}

const WIDGETS: Record<StorageType, string> = {
	text: "text",
	list: "multitext",
	tags: "tags",
	number: "number",
	date: "date",
	datetime: "datetime",
	checkbox: "checkbox",
};

/** Obsidian fixes the type of these itself. */
const FIXED_TYPES = ["tags", "aliases", "cssclasses"];

export function widgetForStorage(storage: StorageType): string {
	return WIDGETS[storage];
}

export function storageForWidget(widget: string | undefined): StorageType | undefined {
	if (widget === "aliases") return "list";
	return (Object.keys(WIDGETS) as StorageType[]).find((storage) => WIDGETS[storage] === widget);
}

/** setType is deprecated since Obsidian 1.16.2, so it is only the fallback. */
function typeSetter(
	manager: TypeManager | undefined,
): ((key: string, widget: string) => unknown) | undefined {
	const method = [manager?.setUserType, manager?.setType].find(
		(entry) => typeof entry === "function",
	);
	return method ? (method as (key: string, widget: string) => unknown).bind(manager) : undefined;
}

function typeLocked(manager: TypeManager | undefined, key: string): boolean {
	if (typeof manager?.isTypeLocked !== "function") return false;
	try {
		return !!(manager.isTypeLocked as (name: string) => unknown).call(manager, key);
	} catch {
		return true;
	}
}

export function canSetPropertyType(app: App, key: string): boolean {
	const manager = typeManager(app);
	return (
		!!typeSetter(manager) && !FIXED_TYPES.includes(normalizedKey(key)) && !typeLocked(manager, key)
	);
}

export async function setPropertyType(app: App, key: string, widget: string): Promise<void> {
	const set = typeSetter(typeManager(app));
	if (!set || !canSetPropertyType(app, key)) {
		throw new Error("Obsidian's property type cannot be changed here.");
	}
	await set(key, widget);
	const assigned = assignedWidget(app, key);
	const now =
		assigned === undefined ? readPropertyTypes(app).get(normalizedKey(key))?.type : assigned;
	if (now !== widget) throw new Error("Obsidian did not change the property type.");
}

/** One entry per key from notes, Obsidian and the dictionary: managed first, then by note count. */
export function buildVaultProperties(
	dictionary: Dictionary,
	notes: readonly AuditNote[],
	types: ReadonlyMap<string, PropertyType>,
): VaultProperty[] {
	interface Seen {
		key: string;
		noteCount: number;
		values: Map<string, { value: string; count: number; raw: VaultValue["raw"] }>;
	}
	const seen = new Map<string, Seen>();
	const entry = (key: string): Seen => {
		const id = normalizedKey(key);
		let found = seen.get(id);
		if (!found) {
			found = { key, noteCount: 0, values: new Map() };
			seen.set(id, found);
		}
		return found;
	};
	// Dictionary first, in its order: it names managed keys and breaks ties between them.
	for (const property of dictionary.properties) entry(property.key);
	for (const note of notes) {
		const counted = new Set<Seen>();
		for (const [key, held] of Object.entries(note.frontmatter)) {
			const property = entry(key);
			if (!counted.has(property)) property.noteCount++;
			counted.add(property);
			for (const item of Array.isArray(held) ? held : [held]) {
				if (typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean")
					continue;
				const value = String(item).normalize("NFC");
				if (!value.trim()) continue;
				const known = property.values.get(value);
				if (known) known.count++;
				else property.values.set(value, { value, count: 1, raw: item });
			}
		}
	}
	for (const { name } of types.values()) entry(name);

	const definitions = new Map(
		dictionary.properties.map((property) => [normalizedKey(property.key), property]),
	);
	return [...seen]
		.map(([id, { key, noteCount, values }]) => ({
			key,
			obsidianType: types.get(id)?.type,
			noteCount,
			values: [...values.values()].sort(
				(a, b) => b.count - a.count || a.value.localeCompare(b.value),
			),
			definition: definitions.get(id),
		}))
		.sort(
			(a, b) =>
				Number(!!b.definition) - Number(!!a.definition) ||
				b.noteCount - a.noteCount ||
				(a.definition ? 0 : a.key.localeCompare(b.key)),
		);
}

export interface VaultScan {
	readonly notes: readonly AuditNote[];
	/** Notes the result does not cover. */
	readonly unread: number;
}

export async function scanVault(
	app: App,
	onProgress: (completed: number, total: number) => void,
	signal: AbortSignal,
): Promise<VaultScan & { readonly total: number }> {
	let unread = 0;
	let total = 0;
	const notes = await scanMetadata(
		app,
		(completed, count) => {
			total = count;
			onProgress(completed, count);
		},
		signal,
		() => {
			unread++;
		},
	);
	return { notes, unread, total };
}
