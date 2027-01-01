// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { TFile } from "./obsidian";

/** An app over these notes, as far as scanMetadata and the property type adapter look. */
export function fakeVault(
	notes: Record<string, Record<string, unknown>>,
	types?: Record<string, string>,
) {
	const files = Object.keys(notes).map((path) =>
		Object.assign(new TFile(), { path, extension: "md" }),
	);
	const all = Object.fromEntries(
		Object.entries(types ?? {}).map(([name, widget]) => [name.toLowerCase(), { name, widget }]),
	);
	const unread = new Set<string>();
	return {
		unread,
		vault: {
			getMarkdownFiles: () => files,
			getAbstractFileByPath: (path: string) => files.find((file) => file.path === path) ?? null,
			cachedRead: async () => "",
		},
		metadataCache: {
			getFileCache: (file: TFile) =>
				unread.has(file.path) ? null : { frontmatter: notes[file.path] },
		},
		metadataTypeManager: types && {
			getAllProperties: () => all,
			setType: async (name: string, widget: string) => {
				all[name.toLowerCase()] = { name, widget };
			},
		},
	};
}
