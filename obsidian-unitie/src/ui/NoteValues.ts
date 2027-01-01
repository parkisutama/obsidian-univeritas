// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { NoteValues, ValueCount } from "../domain/NoteValues";

const SHOWN = 50;

/** A hidden caption repeats the heading above the table, so only screen readers get it. */
function table(
	container: HTMLElement,
	caption: string,
	columns: readonly string[],
	hidden = false,
): HTMLElement {
	const element = container
		.createDiv({ cls: "unitie-table-scroll" })
		.createEl("table", { cls: "unitie-note-values" });
	element.createEl("caption", {
		text: caption,
		cls: hidden ? "unitie-visually-hidden" : undefined,
	});
	if (columns.length) {
		const head = element.createEl("thead").createEl("tr");
		for (const column of columns) head.createEl("th", { text: column, attr: { scope: "col" } });
	}
	return element.createEl("tbody");
}

/** The row's first cell names it. */
function row(body: HTMLElement, name: string, value?: string | number, cls?: string): HTMLElement {
	const element = body.createEl("tr");
	element.createEl("th", { text: name, cls, attr: { scope: "row" } });
	element.createEl("td", { text: String(value ?? "—") });
	return element;
}

function valueTable(
	container: HTMLElement,
	caption: string,
	values: readonly ValueCount[],
	action?: (cell: HTMLElement, value: string) => void,
	cls?: string,
	hidden?: boolean,
): void {
	const body = table(
		container,
		caption,
		action ? ["Value", "Notes", "Action"] : ["Value", "Notes"],
		hidden,
	);
	for (const { value, notes } of values.slice(0, SHOWN)) {
		const line = row(body, value, notes, cls);
		action?.(line.createEl("td"), value);
	}
	if (values.length > SHOWN) {
		container.createEl("p", {
			text: `${values.length - SHOWN} more not shown.`,
			cls: "unitie-hint",
		});
	}
}

/** The summary that suits the values' type. `action` adds a column to the table of text values. */
export function renderNoteValues(
	container: HTMLElement,
	summary: NoteValues,
	action?: (cell: HTMLElement, value: string) => void,
): void {
	if (summary.kind === "values") {
		if (summary.values.length)
			valueTable(container, "Values", summary.values, action, "unitie-unlisted-value", true);
	} else if (summary.kind === "number") {
		const body = table(container, "Summary", [], true);
		row(body, "Smallest", summary.smallest);
		row(body, "Largest", summary.largest);
		row(body, "Distinct values", summary.distinct);
		row(body, "Notes with a value", summary.notes);
	} else if (summary.kind === "checkbox") {
		const body = table(container, "Summary", [], true);
		row(body, "Checked", summary.checked);
		row(body, "Unchecked", summary.unchecked);
	} else {
		const body = table(container, "Summary", [], true);
		row(body, "Earliest", summary.earliest);
		row(body, "Latest", summary.latest);
		if (summary.years.length) {
			const years = table(container, "Notes per year", ["Year", "Notes"]);
			for (const { year, notes } of summary.years) row(years, year, notes);
		}
	}
	if (summary.mismatched.length)
		valueTable(container, "Values that do not match the type", summary.mismatched);
	container.createEl("p", {
		text: `Notes with an empty value: ${summary.empty}`,
		cls: "unitie-hint",
	});
}
