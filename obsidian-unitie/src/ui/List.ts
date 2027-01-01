// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { setIcon } from "obsidian";

/** One list entry that opens a page. Returns the button, so a caller can focus it. */
export function renderRow(
	list: HTMLElement,
	row: {
		title: string;
		description?: string | readonly string[];
		badge?: string;
		id?: string;
		/** Muted text after the title. */
		key?: string;
		/** Muted text at the right, before the badge; under the title when the pane is narrow. */
		meta?: string;
		onOpen: () => void;
		/** Draws a decoration before the text. */
		mark?: (button: HTMLElement) => void;
	},
): HTMLElement {
	const button = list
		.createEl("li")
		.createEl("button", { cls: "unitie-row", attr: { type: "button" } });
	if (row.id !== undefined) button.dataset.rowId = row.id;
	row.mark?.(button);
	const text = button.createSpan({ cls: "unitie-row-text" });
	const heading = row.key ? text.createSpan({ cls: "unitie-row-heading" }) : text;
	heading.createSpan({ text: row.title, cls: "unitie-row-title" });
	if (row.key) heading.createSpan({ text: row.key, cls: "unitie-row-key" });
	for (const line of [row.description ?? []].flat()) {
		if (line) text.createSpan({ text: line, cls: "unitie-row-description" });
	}
	if (row.meta) button.createSpan({ text: row.meta, cls: "unitie-row-meta" });
	if (row.badge !== undefined) button.createSpan({ text: row.badge, cls: "unitie-row-badge" });
	setIcon(
		button.createSpan({ cls: "unitie-row-chevron", attr: { "aria-hidden": "true" } }),
		"lucide-chevron-right",
	);
	button.addEventListener("click", row.onOpen);
	return button;
}
