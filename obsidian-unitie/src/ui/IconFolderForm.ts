// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Parkis Utama

import type { Dictionary } from "../domain/Model";
import { type IconReport, MAX_ICONS } from "../platform/IconFolder";
import { suggestFolders } from "./FolderSuggest";
import type { PageContext } from "./routes";

const INVALID_FOLDER = "Enter a relative folder inside the vault, without .. or dot folders.";

/** A vault-relative folder path, undefined for an empty setting, or an error for unsafe input. */
export function validateIconFolder(value: string): string | undefined {
	const trimmed = value.trim();
	if (!trimmed) return undefined;
	if (
		trimmed.startsWith("/") ||
		trimmed.startsWith("\\") ||
		trimmed.includes("\\") ||
		/^[A-Za-z]:/.test(trimmed)
	) {
		throw new Error(INVALID_FOLDER);
	}
	const path = trimmed.replace(/\/+$/, "");
	if (
		!path ||
		path
			.split("/")
			.some((segment) => !segment || segment === "." || segment === ".." || segment.startsWith("."))
	) {
		throw new Error(INVALID_FOLDER);
	}
	return path;
}

const count = (number: number, one: string, many = `${one}s`): string =>
	`${number} ${number === 1 ? one : many}`;

export function renderIconFolderForm(container: HTMLElement, context: PageContext): void {
	const dictionary = context.snapshot().payload;
	container.createEl("h3", { text: "Custom icons" });
	container.createEl("p", {
		text:
			`Pick one vault folder of SVG files. Its direct SVG children become icons named ` +
			`unitie-… in every icon picker. Up to ${MAX_ICONS} files are registered; unsafe or ` +
			"oversized files are skipped. Leave empty to register nothing.",
		cls: "unitie-hint",
	});
	const form = container.createEl("form");
	const line = form.createDiv({ cls: "unitie-inline-form" });
	const input = line.createEl("label", { text: "Icon folder" }).createEl("input", {
		attr: { type: "text", placeholder: "Icons", autocomplete: "off" },
	});
	input.value = dictionary.iconFolder ?? "";
	suggestFolders(context.app, input, context.signal, false);
	const save = line.createEl("button", { text: "Save icon folder", attr: { type: "submit" } });
	const feedback = form.createDiv({ attr: { role: "status" } });
	const summary = form.createDiv({ cls: "unitie-icon-folder-summary" });
	const skipped = form.createEl("ul", { cls: "unitie-icon-folder-skipped" });

	function showReport(report: IconReport): void {
		summary.setText(
			`${count(report.icons.length, "icon")} added. ${count(report.skipped.length, "file")} skipped.`,
		);
		skipped.empty();
		for (const item of report.skipped)
			skipped.createEl("li", { text: `${item.path}: ${item.reason}` });
	}

	showReport(context.icons());

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (save.disabled) return;
			let folder: string | undefined;
			try {
				folder = validateIconFolder(input.value);
			} catch (error) {
				feedback.setText(error instanceof Error ? error.message : String(error));
				return;
			}
			save.disabled = true;
			try {
				const { iconFolder: _, ...rest } = context.snapshot().payload;
				const candidate: Dictionary = folder ? { ...rest, iconFolder: folder } : rest;
				await context.save(candidate);
				await context.syncIcons?.();
				input.value = folder ?? "";
				feedback.setText("Saved.");
				showReport(context.icons());
			} catch (error) {
				feedback.setText(error instanceof Error ? error.message : String(error));
			} finally {
				save.disabled = false;
			}
		})();
	});
}
