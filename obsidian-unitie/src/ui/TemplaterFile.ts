// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import { templaterAvailable, templaterFolder } from "../platform/Templater";

/** Picks the Templater file of an object; those in Templater's folder are listed first. */
export function renderTemplaterFile(
	container: HTMLElement,
	app: App,
	stored: string | undefined,
	save: (path: string) => Promise<void>,
): void {
	const form = container.createEl("form", { cls: "unitie-inline-form" });
	const select = form
		.createEl("label", { text: "Templater template" })
		.createEl("select", { cls: "dropdown" });
	select.createEl("option", { text: "None (use the Markdown template)", value: "" });
	const folder = templaterFolder(app);
	const outside = (path: string): number => (folder && path.startsWith(`${folder}/`) ? 0 : 1);
	const paths = app.vault
		.getMarkdownFiles()
		.map((file) => file.path)
		.sort((a, b) => outside(a) - outside(b) || a.localeCompare(b));
	for (const path of paths) select.createEl("option", { text: path, value: path });
	if (stored && !paths.includes(stored))
		select.createEl("option", { text: `${stored} (not found)`, value: stored });
	select.value = stored ?? "";
	const button = form.createEl("button", {
		text: "Save",
		attr: { type: "submit", "aria-label": "Save template file" },
	});
	if (!templaterAvailable(app)) {
		form.createEl("p", {
			text: "Templater is not available, so the Markdown template is used.",
			cls: "unitie-hint",
		});
	}
	const status = form.createDiv({ attr: { role: "status" } });
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (button.disabled) return;
			button.disabled = true;
			status.setText("");
			try {
				await save(select.value);
				status.setText("Saved.");
			} catch (error) {
				status.setText(error instanceof Error ? error.message : String(error));
			} finally {
				button.disabled = false;
			}
		})();
	});
}
