// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { ObjectDefinition } from "../domain/Model";
import { keepForm } from "./Draft";
import type { PageMemory } from "./routes";

/** Render a create/edit form for an object definition. Returns the name field, so a caller can focus it. */
export function renderObjectForm(
	container: HTMLElement,
	existing: ObjectDefinition | undefined,
	objects: readonly ObjectDefinition[],
	save: (object: ObjectDefinition) => Promise<void>,
	/** Called after Cancel has reset the form, so the page can close it. */
	onCancel?: () => void,
	/** Where typing is kept until the form is saved or cancelled. */
	draft?: { memory: PageMemory; name: string },
): HTMLElement {
	const form = container.createEl("form");
	const initial = existing;

	const fields = form.createDiv({ cls: "unitie-grid" });
	function field(
		labelText: string,
		name: string,
		value: string,
		hint?: string,
		cls?: string,
	): HTMLInputElement {
		const label = fields.createEl("label", { text: labelText, cls });
		const input = label.createEl("input", {
			attr: { type: "text", name, required: "", autocomplete: "off" },
		});
		input.value = value;
		if (hint) label.createEl("small", { text: hint });
		return input;
	}

	const name = field("Object name", "name", initial?.name ?? "", undefined, "unitie-wide");
	const guidanceLabel = fields.createEl("label", { text: "Guidance", cls: "unitie-wide" });
	const guidance = guidanceLabel.createEl("textarea", { attr: { name: "guidance", rows: "3" } });
	guidance.value = initial?.guidance ?? "";
	guidanceLabel.createEl("small", {
		text: "Optional instructions shown when this object is used.",
	});
	const markerKey = field(
		"Type marker key",
		"marker-key",
		initial?.marker.key ?? "type",
		"The frontmatter property that identifies this object.",
	);
	const markerValue = field("Type marker value", "marker-value", initial?.marker.value ?? "");

	const actions = form.createDiv({ cls: "unitie-buttons" });
	const submit = actions.createEl("button", {
		text: initial ? "Save object" : "Create object",
		attr: { type: "submit" },
	});
	const cancel = actions.createEl("button", { text: "Cancel", attr: { type: "button" } });
	const status = form.createDiv({ attr: { role: "status", "aria-live": "polite" } });
	const kept =
		draft && keepForm(draft.memory, draft.name, { name, guidance, markerKey, markerValue }, form);

	cancel.addEventListener("click", () => {
		if (submit.disabled) return;
		form.reset();
		// Inputs are populated through value so reset to the captured starting state explicitly.
		name.value = initial?.name ?? "";
		guidance.value = initial?.guidance ?? "";
		markerKey.value = initial?.marker.key ?? "type";
		markerValue.value = initial?.marker.value ?? "";
		status.setText("");
		kept?.clear();
		onCancel?.();
	});

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (submit.disabled) return;

			const cleanName = name.value.trim();
			const cleanGuidance = guidance.value.trim();
			const cleanKey = markerKey.value.trim();
			const cleanValue = markerValue.value.trim();
			if (!cleanName || !cleanKey || !cleanValue) {
				status.setText("Name and type marker key and value are required.");
				return;
			}
			const duplicate = objects.some(
				(object) =>
					object.id !== initial?.id &&
					object.marker.key.normalize("NFC").toLocaleLowerCase() ===
						cleanKey.normalize("NFC").toLocaleLowerCase() &&
					object.marker.value.normalize("NFC").toLocaleLowerCase() ===
						cleanValue.normalize("NFC").toLocaleLowerCase(),
			);
			if (duplicate) {
				status.setText("An object already uses this type marker.");
				return;
			}

			const candidate: ObjectDefinition = {
				id: initial?.id ?? crypto.randomUUID(),
				name: cleanName,
				...(initial?.description ? { description: initial.description } : {}),
				...(cleanGuidance ? { guidance: cleanGuidance } : {}),
				marker: { key: cleanKey, value: cleanValue },
				properties: initial?.properties ?? [],
			};
			submit.disabled = true;
			const submitted = kept?.read();
			try {
				await save(candidate);
				if (submitted) kept?.saved(submitted);
				status.setText(initial ? "Object saved." : "Object created.");
			} catch (error) {
				status.setText(error instanceof Error ? error.message : String(error));
			} finally {
				submit.disabled = false;
			}
		})();
	});
	return name;
}
