// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { normalizePath, type Vault } from "obsidian";

/** The checked vault path of a new note, ".md" included. */
export function noteTarget(path: string): string {
	const segments = path.trim().split("/");
	if (
		segments.some(
			(segment) => !segment.trim() || segment.startsWith(".") || /[\\:*?"<>|\r\n]/.test(segment),
		)
	) {
		throw new Error("Enter a valid vault-relative note path.");
	}
	const relative = segments.join("/");
	return normalizePath(relative.endsWith(".md") ? relative : `${relative}.md`);
}

export async function assertFree(vault: Vault, target: string): Promise<void> {
	if (await vault.adapter.exists(target)) throw new Error("A file already exists at this path.");
}

export async function createNote(vault: Vault, path: string, markdown: string) {
	const target = noteTarget(path);
	await assertFree(vault, target);
	const segments = path.trim().split("/");
	for (let depth = 1; depth < segments.length; depth++) {
		const folder = normalizePath(segments.slice(0, depth).join("/"));
		if (!(await vault.adapter.exists(folder))) await vault.createFolder(folder);
	}
	return vault.create(target, markdown);
}
