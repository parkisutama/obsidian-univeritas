// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App, TFile } from "obsidian";
import type { ObjectDefinition } from "../domain/Model";

export interface ObjectNote {
	readonly file: TFile;
	readonly path: string;
}

/** Find Markdown notes whose cached frontmatter identifies the selected Unitie object. */
export function findObjectNotes(app: App, object: ObjectDefinition): ObjectNote[] {
	const notes: ObjectNote[] = [];
	for (const file of app.vault.getMarkdownFiles()) {
		const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter;
		if (
			frontmatter?.[object.marker.key] === object.marker.value &&
			app.vault.getAbstractFileByPath(file.path) === file
		) {
			notes.push({ file, path: file.path });
		}
	}
	return notes.sort((left, right) => left.path.localeCompare(right.path));
}

/** Resolve a vault path to Obsidian's canonical link text from the source note. */
export function objectNoteLink(app: App, file: TFile, sourcePath: string): string {
	return app.fileManager.generateMarkdownLink(file, sourcePath);
}
