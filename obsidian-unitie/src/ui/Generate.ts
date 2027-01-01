// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import { generateMarkdown } from "../domain/Markdown";
import type { Dictionary } from "../domain/Model";
import { writeDocumentation } from "../platform/WriteDocs";
import { suggestFolders } from "./FolderSuggest";
import type { PageContext } from "./routes";

export function renderGenerator(
	container: HTMLElement,
	app: App,
	directory: string | undefined,
	dictionary: Dictionary,
	{ action, signal }: Pick<PageContext, "action" | "signal">,
): void {
	container.createEl("p", {
		text: "Generate writes Markdown pages describing your properties and objects into this folder.",
		cls: "unitie-hint",
	});
	const folder = container
		.createEl("label", { text: "Documentation folder" })
		.createEl("input", { attr: { type: "text" } });
	folder.value = "Unitie Documentation";
	suggestFolders(app, folder, signal);
	const copies = container
		.createEl("label", { text: "Create a copy when a page was edited", cls: "unitie-copies" })
		.createEl("input", { attr: { type: "checkbox" } });
	const status = container.createDiv({ attr: { role: "status" } });
	let generating = false;
	action("Generate", async () => {
		if (generating || !directory) return;
		generating = true;
		try {
			const result = await writeDocumentation(
				app.vault,
				directory,
				folder.value,
				generateMarkdown(dictionary),
				copies.checked,
			);
			status.setText(
				`Wrote ${result.written.length} pages.${result.conflicts.length ? ` Preserved: ${result.conflicts.join(", ")}.` : ""}`,
			);
		} catch (error) {
			status.setText(error instanceof Error ? error.message : String(error));
		} finally {
			generating = false;
		}
	});
}
