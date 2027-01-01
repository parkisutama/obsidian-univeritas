// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Dictionary } from "../domain/Model";
import { renderRow } from "./List";
import { PAGE_TITLES, type PageContext, type Route } from "./routes";

const SHORTCUTS = [
	{ page: "create", description: "Start a note from an object." },
	{ page: "quality", description: "Check your notes against the dictionary." },
	{ page: "packages", description: "Export or import a dictionary." },
	{ page: "docs", description: "Generate Markdown reference notes." },
] as const;

function undescribed(entries: Dictionary["properties"] | Dictionary["objects"]): number {
	return entries.filter((entry) => !entry.description?.trim() && !entry.guidance?.trim()).length;
}

export function renderOverviewPage(container: HTMLElement, context: PageContext): void {
	const { properties, objects, base } = context.snapshot().payload;
	const [next, route]: [string, Route] = !properties.length
		? ["Add a property", { page: "properties" }]
		: !objects.length
			? ["Add an object", { page: "objects" }]
			: ["Create note", { page: "create" }];
	context.action(next, () => context.go(route));
	if (!properties.length)
		container.createEl("p", { text: "Start by adding a property.", cls: "unitie-hint" });

	const stats = container.createEl("ul", { cls: "unitie-rows unitie-grid" });
	function stat(title: string, description: string, count: number, target: Route): void {
		renderRow(stats, {
			title,
			description,
			onOpen: () => context.go(target),
			mark: (button) => button.createSpan({ text: String(count), cls: "unitie-stat-number" }),
		});
	}
	const missingProperties = undescribed(properties);
	stat(PAGE_TITLES.properties, "Meanings and allowed values.", properties.length, {
		page: "properties",
	});
	stat(PAGE_TITLES.standard, "Properties every note gets.", base.length, { page: "standard" });
	stat(PAGE_TITLES.objects, "Note types and their properties.", objects.length, {
		page: "objects",
	});
	stat(
		"Missing description",
		"No description or guidance.",
		missingProperties + undescribed(objects),
		missingProperties ? { page: "properties", filter: "undescribed" } : { page: "objects" },
	);

	container.createEl("h3", { text: "Tools" });
	const tools = container.createEl("ul", { cls: "unitie-rows unitie-grid" });
	for (const { page, description } of SHORTCUTS) {
		renderRow(tools, { title: PAGE_TITLES[page], description, onOpen: () => context.go({ page }) });
	}
}
