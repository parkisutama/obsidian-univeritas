// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { setIcon } from "obsidian";
import { addProperty, searchByName } from "../domain/Dictionary";
import {
	buildVaultProperties,
	normalizedKey,
	readPropertyTypes,
	scanVault,
	storageForWidget,
	type VaultProperty,
} from "../platform/VaultProperties";
import { keepForm } from "./Draft";
import { renderIconFolderForm } from "./IconFolderForm";
import { renderIcon } from "./IconPicker";
import { renderRow } from "./List";
import type { PageContext, Route } from "./routes";

const described = ({ definition }: VaultProperty): boolean =>
	!!(definition?.description?.trim() || definition?.guidance?.trim());

const FILTERS = {
	all: { label: "All", needsScan: true, keeps: (_: VaultProperty, __: boolean) => true },
	managed: {
		label: "Managed",
		needsScan: false,
		keeps: (entry: VaultProperty) => !!entry.definition,
	},
	unmanaged: {
		label: "Unmanaged",
		needsScan: true,
		keeps: (entry: VaultProperty) => !entry.definition,
	},
	// Only a finished scan can show that no note has a key.
	unused: {
		label: "Unused",
		needsScan: true,
		keeps: (entry: VaultProperty, scanned: boolean) =>
			scanned && !!entry.definition && !entry.noteCount,
	},
	undescribed: {
		label: "No description",
		needsScan: false,
		keeps: (entry: VaultProperty) => !!entry.definition && !described(entry),
	},
};
type Filter = keyof typeof FILTERS;

const count = (number: number, one: string, many = `${one}s`): string =>
	`${number} ${number === 1 ? one : many}`;

const TYPE_ICONS: Record<string, string> = {
	text: "lucide-text",
	list: "lucide-list",
	tags: "lucide-tags",
	number: "lucide-hash",
	date: "lucide-calendar",
	datetime: "lucide-clock",
	checkbox: "lucide-check-square",
};

/** The Obsidian type, else what the dictionary stores. */
function typeOf({ obsidianType, definition }: VaultProperty): string | undefined {
	return storageForWidget(obsidianType) ?? obsidianType ?? definition?.storage;
}

export function renderDictionary(container: HTMLElement, context: PageContext): void {
	const memory = context.memory();
	const form = container.createEl("form");
	// Typing kept from before the page was left reopens the form.
	form.hidden = !memory.forms?.["new-property"];
	const search = container.createEl("input", {
		attr: {
			type: "search",
			placeholder: "Search properties",
			"aria-label": "Search properties",
		},
	});
	search.value = memory.query ?? "";
	const filters = container.createDiv({ cls: "unitie-filters" });
	const progress = container.createDiv({
		cls: "unitie-hint unitie-scan-status",
		attr: { role: "status" },
	});
	const empty = container.createEl("p", { cls: "unitie-empty" });
	const list = container.createEl("ul", { cls: "unitie-rows" });

	// Restored once, when the row exists; typing or filtering gives it up.
	let restore = memory.focus;
	memory.focus = undefined;
	let filter: Filter =
		memory.filter && memory.filter in FILTERS ? (memory.filter as Filter) : "all";
	let scanned = false;
	let entries: readonly VaultProperty[] = [];
	const drawn = new Set<HTMLElement>();

	/** The dictionary alone, until the vault has been read. */
	function managedOnly(): VaultProperty[] {
		return buildVaultProperties(
			context.snapshot().payload,
			[],
			readPropertyTypes(context.app),
		).filter((entry) => entry.definition);
	}

	function open(id: string, route: Route = { page: "property", id }): void {
		context.memory().focus = id;
		context.go(route);
	}

	/** Counts cover every property, whatever is searched for. */
	function showCounts(): void {
		for (const { name, button } of buttons) {
			const { label, needsScan, keeps } = FILTERS[name];
			button.setText(label);
			if (needsScan && !scanned) continue;
			button.createSpan({
				text: ` ${entries.filter((entry) => keeps(entry, scanned)).length}`,
				cls: "unitie-filter-count",
			});
		}
	}

	function renderResults(late = false): void {
		showCounts();
		// Redrawing removes the focused row, so put focus back on it.
		const focused = list.ownerDocument?.activeElement as HTMLElement | null | undefined;
		const active = focused && drawn.has(focused) ? focused.dataset.rowId : undefined;
		drawn.clear();
		list.empty();
		const found = searchByName(
			entries
				.filter((entry) => FILTERS[filter].keeps(entry, scanned))
				.map((entry) => ({ entry, key: entry.key, label: entry.definition?.label ?? entry.key })),
			search.value,
		);
		empty.hidden = found.length > 0;
		empty.setText(
			filter === "unused" && !scanned
				? "Unused properties are known once the vault is scanned."
				: entries.length
					? "No properties match."
					: "No properties yet.",
		);
		for (const { entry } of found) {
			const property = entry.definition;
			const id = property?.id ?? `vault:${normalizedKey(entry.key)}`;
			const type = typeOf(entry);
			const row = renderRow(list, {
				title: property?.label ?? entry.key,
				key:
					property && property.key.toLocaleLowerCase() !== property.label.toLocaleLowerCase()
						? property.key
						: undefined,
				description: property?.description?.trim() || property?.guidance?.trim(),
				meta: [type, scanned ? count(entry.noteCount, "note") : ""].filter(Boolean).join(" · "),
				badge: !property ? "Unmanaged" : described(entry) ? undefined : "No description",
				id,
				onOpen: property
					? () => open(id)
					: () => open(id, { page: "vaultProperty", key: entry.key }),
				mark: (button) => {
					if (property?.icon) renderIcon(button, property.icon);
					else
						setIcon(
							button.createSpan({
								cls: "unitie-icon unitie-type-icon",
								attr: { "aria-hidden": "true" },
							}),
							TYPE_ICONS[type ?? ""] ?? "lucide-help-circle",
						);
				},
			});
			drawn.add(row);
			if (restore === id) {
				// A row that arrives late is below the restored scroll position, so scroll to it.
				row.focus({ preventScroll: !late });
				restore = undefined;
			} else if (active === id) row.focus({ preventScroll: true });
		}
	}

	const buttons = (Object.keys(FILTERS) as Filter[]).map((name) => {
		const button = filters.createEl("button", {
			text: FILTERS[name].label,
			attr: { type: "button" },
		});
		button.addEventListener("click", () => {
			memory.filter = filter = name;
			restore = undefined;
			press();
			renderResults();
		});
		return { name, button };
	});
	function press(): void {
		for (const { name, button } of buttons)
			button.setAttribute("aria-pressed", String(name === filter));
	}
	press();

	entries = managedOnly();
	renderResults();
	search.addEventListener("input", () => {
		memory.query = search.value;
		restore = undefined;
		renderResults();
	});

	async function scan(): Promise<void> {
		try {
			const { notes, unread, total } = await scanVault(
				context.app,
				(done, all) => progress.setText(`Scanning ${done} of ${all} notes`),
				context.signal,
			);
			if (context.signal.aborted) return;
			entries = buildVaultProperties(
				context.snapshot().payload,
				notes,
				readPropertyTypes(context.app),
			);
			scanned = true;
			progress.setText(
				[
					`${count(entries.length, "property", "properties")} in ${count(total, "note")}.`,
					unread ? `${count(unread, "note")} could not be read, so counts may be low.` : "",
				]
					.filter(Boolean)
					.join(" "),
			);
			renderResults(true);
		} catch (error) {
			if (context.signal.aborted) return;
			const message = error instanceof Error ? error.message : String(error);
			progress.setText(`Could not scan the vault: ${message} Only the dictionary is shown.`);
		}
	}
	void scan();

	const fields = form.createDiv({ cls: "unitie-grid" });
	const key = fields.createEl("label", { text: "Property key" }).createEl("input", {
		attr: { type: "text", required: "", autocomplete: "off" },
	});
	const label = fields
		.createEl("label", { text: "Display label" })
		.createEl("input", { attr: { type: "text", required: "" } });
	const buttonRow = form.createDiv({ cls: "unitie-buttons" });
	const submit = buttonRow.createEl("button", { text: "Add property", attr: { type: "submit" } });
	const cancel = buttonRow.createEl("button", { text: "Cancel", attr: { type: "button" } });
	const status = form.createDiv({ attr: { role: "status" } });
	const kept = keepForm(memory, "new-property", { key, label }, form);
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (submit.disabled) return;
			submit.disabled = true;
			const submitted = kept.read();
			try {
				const candidate = addProperty(context.snapshot().payload, key.value, label.value);
				await context.save(candidate);
				kept.saved(submitted);
				// The search or filter could hide the new property.
				memory.query = memory.filter = undefined;
				const added = candidate.properties.at(-1);
				if (added) open(added.id);
			} catch (error) {
				status.setText(error instanceof Error ? error.message : String(error));
			} finally {
				submit.disabled = false;
			}
		})();
	});

	const trigger = context.action("New property", () => {
		form.hidden = false;
		key.focus();
	});
	cancel.addEventListener("click", () => {
		if (submit.disabled) return;
		form.hidden = true;
		key.value = "";
		label.value = "";
		status.setText("");
		kept.clear();
		trigger?.focus();
	});

	renderIconFolderForm(container, context);
}
