// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { PropertyDefinition, PropertyUsage, PropertyValue } from "../domain/Model";
import { validateDefault } from "../domain/Schema";
import { keepForm } from "./Draft";
import type { PageMemory } from "./routes";

/** The editor is part of the name: a default typed for one kind of field means nothing to another. */
export const usageFormName = (property: PropertyDefinition): string =>
	`usage:${property.id}:${property.editor}`;

export function renderUsageForm(
	parent: HTMLElement,
	property: PropertyDefinition,
	usage: PropertyUsage,
	save: (usage: PropertyUsage) => Promise<void>,
	memory: PageMemory,
	onCancel: () => void,
	/** Called once the usage is written and its kept typing dropped. */
	onSaved: () => void,
): void {
	const form = parent.createEl("form");
	const recommended = form
		.createEl("label", { text: "Recommended" })
		.createEl("input", { attr: { type: "checkbox" } });
	recommended.checked = usage.recommended ?? false;
	const label = form.createEl("label", { text: "Default value" });
	let pick: HTMLSelectElement | undefined;
	let input: HTMLInputElement | undefined;
	/** Whichever of the two this property's editor uses. */
	let control: HTMLSelectElement | HTMLInputElement;
	if (property.editor === "select") {
		pick = label.createEl("select", { cls: "dropdown" });
		control = pick;
	} else {
		input = label.createEl("input", { attr: { type: "text" } });
		control = input;
	}
	if (pick) {
		pick.createEl("option", { value: "", text: "No default" });
		for (const option of property.options.filter((entry) => !entry.archived)) {
			pick.createEl("option", { value: option.id, text: option.label || option.value });
		}
		pick.value =
			usage.defaultOption ??
			property.options.find((option) => option.value === usage.defaultValue)?.id ??
			"";
	}
	if (input) {
		const value = usage.defaultValue;
		input.value = Array.isArray(value) ? value.join(", ") : String(value ?? "");
		if (property.storage === "list" || property.storage === "tags")
			input.placeholder = "Comma-separated values";
	}
	const buttons = form.createDiv({ cls: "unitie-buttons" });
	const button = buttons.createEl("button", { text: "Save usage", attr: { type: "submit" } });
	const cancel = buttons.createEl("button", { text: "Cancel", attr: { type: "button" } });
	const status = form.createDiv({ attr: { role: "status" } });
	const kept = keepForm(memory, usageFormName(property), { recommended, default: control }, form);
	cancel.addEventListener("click", () => {
		if (button.disabled) return;
		kept.clear();
		onCancel();
	});
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (button.disabled) return;
			button.disabled = true;
			const submitted = kept.read();
			try {
				const next: PropertyUsage = {
					ref: usage.ref,
					recommended: recommended.checked,
					...(pick?.value ? { defaultOption: pick.value } : {}),
					...(input?.value.trim()
						? { defaultValue: parseDefault(property.storage, input.value.trim()) }
						: {}),
				};
				validateDefault(property, next);
				await save(next);
				kept.saved(submitted);
				onSaved();
			} catch (error) {
				status.setText(error instanceof Error ? error.message : String(error));
			} finally {
				button.disabled = false;
			}
		})();
	});
}

function parseDefault(storage: PropertyDefinition["storage"], value: string): PropertyValue {
	if (storage === "list" || storage === "tags")
		return value
			.split(",")
			.map((entry) => entry.trim())
			.filter(Boolean);
	if (storage === "number") return Number(value);
	if (storage === "checkbox") {
		if (value !== "true" && value !== "false") throw new Error("Use true or false.");
		return value === "true";
	}
	return value;
}
