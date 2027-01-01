// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { findProperty } from "../domain/Dictionary";
import type { Dictionary, PropertyDefinition, ValueOption } from "../domain/Model";
import { optionFor } from "../domain/Values";

export type MetadataPropertyV1 = Omit<PropertyDefinition, "presentation">;

export interface MetadataSnapshotV1 {
	getProperty(key: string): MetadataPropertyV1 | undefined;
	getOptions(key: string): readonly ValueOption[];
	getOption(key: string, value: string): ValueOption | undefined;
}

export interface UnitieMetadataApiV1 {
	readonly version: 1;
	/** Reads a consistent copy. Returns undefined when the dictionary is unavailable. */
	getSnapshot(): Promise<MetadataSnapshotV1 | undefined>;
	/** Listen for invalidation, then read a new snapshot. Returns an unsubscribe function. */
	subscribe(listener: () => void): () => void;
}

const NO_OPTIONS: readonly ValueOption[] = Object.freeze([]);

export function createMetadataApi(load: () => Promise<Dictionary | undefined>) {
	const listeners = new Set<() => void>();
	let disposed = false;

	function notify(): void {
		for (const listener of [...listeners]) {
			if (!listeners.has(listener)) continue;
			try {
				void Promise.resolve(listener()).catch(() => {});
			} catch {
				// Consumers cannot interrupt other listeners or the operation that changed metadata.
			}
		}
	}

	const api: UnitieMetadataApiV1 = Object.freeze({
		version: 1,
		async getSnapshot() {
			if (disposed) return undefined;
			let dictionary: Dictionary | undefined;
			try {
				dictionary = await load();
			} catch {
				return undefined;
			}
			if (!dictionary || disposed) return undefined;
			const metadata = {
				properties: dictionary.properties.map(
					({ id, key, label, description, guidance, icon, storage, editor, options }) =>
						Object.freeze({
							id,
							key,
							label,
							description,
							guidance,
							icon,
							storage,
							editor,
							options: Object.freeze(
								options.map(({ id, value, label, description, guidance, color, icon, archived }) =>
									Object.freeze({ id, value, label, description, guidance, color, icon, archived }),
								),
							),
						}),
				),
			};
			const getProperty = (key: string) => findProperty(metadata, key);
			return Object.freeze({
				getProperty,
				getOptions: (key: string) => getProperty(key)?.options ?? NO_OPTIONS,
				getOption: (key: string, value: string) => {
					const property = getProperty(key);
					return property && optionFor(property, value);
				},
			});
		},
		subscribe(listener: () => void) {
			if (disposed) return () => {};
			listeners.add(listener);
			return () => {
				listeners.delete(listener);
			};
		},
	});

	return {
		api,
		changed() {
			if (!disposed) notify();
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			notify();
			listeners.clear();
		},
	};
}
