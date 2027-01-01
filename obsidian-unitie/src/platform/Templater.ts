// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type App, normalizePath, TFile } from "obsidian";

/** Templater is not in the public typings, so it is only reached from here (written against 2.27.0). */
interface Plugin {
	settings?: { templates_folder?: unknown };
	templater?: { create_new_note_from_template?: unknown };
}

function plugin(app: App): Plugin | undefined {
	return (app as unknown as { plugins?: { plugins?: Record<string, Plugin | undefined> } }).plugins
		?.plugins?.["templater-obsidian"];
}

/** Templater's templates folder; undefined when none is set. */
export function templaterFolder(app: App): string | undefined {
	const folder = plugin(app)?.settings?.templates_folder;
	if (typeof folder !== "string" || !folder.trim()) return undefined;
	const path = normalizePath(folder.trim());
	return path === "/" ? undefined : path;
}

export function templaterAvailable(app: App): boolean {
	return typeof plugin(app)?.templater?.create_new_note_from_template === "function";
}

export function templateFile(app: App, path: string): TFile | undefined {
	const file = app.vault.getAbstractFileByPath(path);
	return file instanceof TFile ? file : undefined;
}

/** Runs the template into a new note at target (a ".md" path). Undefined when Templater made none. */
export async function createFromTemplate(
	app: App,
	template: TFile,
	target: string,
): Promise<TFile | undefined> {
	const templater = plugin(app)?.templater;
	const create = templater?.create_new_note_from_template;
	if (typeof create !== "function") throw new Error("Templater is not available.");
	const slash = target.lastIndexOf("/");
	// An empty folder would mean Obsidian's default location to Templater, so the root is "/".
	const created: unknown = await create.call(
		templater,
		template,
		slash < 0 ? "/" : target.slice(0, slash),
		target.slice(slash + 1, -".md".length),
		false,
	);
	return created instanceof TFile ? created : undefined;
}
