// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type App, TFile } from "obsidian";

export interface MetadataEntry {
	path: string;
	frontmatter: Record<string, unknown>;
}

/** A properties block holding nothing but blank lines and comments. */
const EMPTY_BLOCK = /^\uFEFF?---[ \t]*\r?\n(?:[ \t]*(?:#[^\r\n]*)?\r?\n)*---[ \t]*(?:\r?\n|$)/;

export async function scanMetadata(
	app: App,
	onProgress: (completed: number, total: number) => void,
	signal: AbortSignal,
	/**
	 * Called for a file the result does not cover: one not read (changed, or not indexed yet), or one
	 * whose properties block is invalid.
	 */
	onMissed: (path: string, invalid: boolean) => void = () => {},
): Promise<MetadataEntry[]> {
	if (signal.aborted)
		throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");

	const files = [...app.vault.getMarkdownFiles()];
	const total = files.length;
	const entries: MetadataEntry[] = [];

	for (let completed = 0; completed < total; completed++) {
		if (completed > 0 && completed % 100 === 0) {
			await new Promise<void>((resolve) => setTimeout(resolve, 0));
		}
		if (signal.aborted)
			throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");

		const file = files[completed];
		const path = file.path;
		let read = false;
		let invalid = false;
		try {
			// A file can be renamed or deleted after getMarkdownFiles() returns.
			const current = app.vault.getAbstractFileByPath(path);
			if (current === file && current instanceof TFile && current.extension === "md") {
				// No cache at all means Obsidian has not indexed the file yet.
				const cache = app.metadataCache.getFileCache(current);
				const frontmatter = cache?.frontmatter;
				// Recheck after reading the cache so a concurrent rename cannot publish a stale path.
				// Obsidian gives a block it cannot parse no frontmatter, the same as an empty one.
				if (cache?.sections?.[0]?.type === "yaml" && !frontmatter) {
					invalid = !EMPTY_BLOCK.test(await app.vault.cachedRead(current));
				}
				const unchanged =
					current.path === path && app.vault.getAbstractFileByPath(path) === current;
				read = unchanged && !!cache && !invalid;
				if (
					unchanged &&
					frontmatter &&
					typeof frontmatter === "object" &&
					!Array.isArray(frontmatter)
				) {
					entries.push({ path, frontmatter: { ...frontmatter } });
				}
			}
		} finally {
			if (!read) onMissed(path, invalid);
			onProgress(completed + 1, total);
		}

		// Allow cancellation between entries, including after progress callbacks.
		if (signal.aborted)
			throw signal.reason ?? new DOMException("The metadata scan was aborted.", "AbortError");
	}

	return entries;
}
