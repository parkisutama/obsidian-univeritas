// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { PageContext } from "./routes";

/** What a page that needs properties shows while the dictionary has none. */
export function renderPropertiesFirst(container: HTMLElement, context: PageContext): void {
	const empty = container.createDiv({ cls: "unitie-empty" });
	empty.createEl("p", { text: "Define properties first." });
	empty
		.createEl("button", { text: "Go to Properties", attr: { type: "button" } })
		.addEventListener("click", () => context.go({ page: "properties" }));
}
