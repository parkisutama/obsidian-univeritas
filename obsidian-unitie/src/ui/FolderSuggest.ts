// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { AbstractInputSuggest, type App, TFolder } from "obsidian";

/** Suggests vault folders under a text input; Obsidian handles the arrow keys, Enter and Escape. */
class FolderSuggest extends AbstractInputSuggest<string> {
	constructor(
		private readonly host: App,
		private readonly field: HTMLInputElement,
		private readonly includeRoot = true,
	) {
		super(host, field);
	}

	protected getSuggestions(query: string): string[] {
		const wanted = query.trim().toLocaleLowerCase();
		return this.host.vault
			.getAllLoadedFiles()
			.filter((file): file is TFolder => file instanceof TFolder)
			.map((folder) => folder.path)
			.filter(
				(path) =>
					(this.includeRoot || path !== "/") &&
					!path.split("/").some((segment) => segment.startsWith(".")) &&
					path.toLocaleLowerCase().includes(wanted),
			)
			.sort((a, b) => a.localeCompare(b));
	}

	renderSuggestion(path: string, element: HTMLElement): void {
		element.setText(path);
	}

	override selectSuggestion(path: string): void {
		this.setValue(path);
		// setValue is silent; the form must hear the change.
		this.field.dispatchEvent(new Event("input", { bubbles: true }));
		this.close();
	}
}

/** Closes the suggestions once the page is left. */
export function suggestFolders(
	app: App,
	input: HTMLInputElement,
	signal: AbortSignal,
	includeRoot = true,
): void {
	const suggest = new FolderSuggest(app, input, includeRoot);
	signal.addEventListener("abort", () => suggest.close(), { once: true });
}
