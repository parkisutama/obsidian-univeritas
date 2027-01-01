// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import { type MetadataEntry, scanMetadata } from "../platform/MetadataIndex";

export const PATHS_SHOWN = 5;

/** Every note's properties, or an error: deleting on a partial scan could orphan what a note holds. */
export async function scanEvery(
	app: App,
	status: HTMLElement,
	signal: AbortSignal,
): Promise<MetadataEntry[]> {
	const missed: string[] = [];
	const invalid: string[] = [];
	const notes = await scanMetadata(
		app,
		(done, total) => status.setText(`Checking ${done} of ${total} notes`),
		signal,
		(path, isInvalid) => (isInvalid ? invalid : missed).push(path),
	);
	if (invalid.length) {
		throw new Error(
			`Not deleted: these notes have invalid properties: ${invalid.slice(0, PATHS_SHOWN).join(", ")}${invalid.length > PATHS_SHOWN ? ` and ${invalid.length - PATHS_SHOWN} more` : ""}. Fix them and try again.`,
		);
	}
	if (missed.length) {
		throw new Error(
			`Not deleted: ${missed.length} notes could not be read (${missed.slice(0, PATHS_SHOWN).join(", ")}). Try again once Obsidian has indexed the vault.`,
		);
	}
	return notes;
}
