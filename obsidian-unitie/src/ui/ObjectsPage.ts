// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import {
	DEFAULT_OBJECT_TRIGGER,
	type ObjectDefinition,
	validObjectTriggerSymbol,
} from "../domain/Model";
import { effectiveSchema } from "../domain/Schema";
import { renderRow } from "./List";
import { renderObjectForm } from "./ObjectForm";
import { renderPropertiesFirst } from "./PropertiesFirst";
import type { PageContext } from "./routes";

export function renderObjectsPage(container: HTMLElement, context: PageContext): void {
	const dictionary = context.snapshot().payload;
	// The remembered row takes focus once.
	const remembered = context.memory().focus;
	context.memory().focus = undefined;
	const holder = container.createDiv();
	// Typing kept from before the page was left reopens the form.
	holder.hidden = !context.memory().forms?.["new-object"];
	if (!dictionary.properties.length) renderPropertiesFirst(container, context);
	else if (!dictionary.objects.length)
		container.createEl("p", { text: "No objects yet.", cls: "unitie-empty" });
	const list = container.createEl("ul", { cls: "unitie-rows" });

	function row(id: string, title: string, description: string, count: number): void {
		const button = renderRow(list, {
			title,
			description,
			id,
			meta: `${count} ${count === 1 ? "property" : "properties"}`,
			onOpen: () => {
				context.memory().focus = id;
				context.go({ page: "object", id });
			},
		});
		if (remembered === id) button.focus({ preventScroll: true });
	}
	for (const object of dictionary.objects) {
		row(
			object.id,
			object.name,
			`${object.marker.key}: ${object.marker.value}`,
			effectiveSchema(dictionary, object).length,
		);
	}

	const name = renderObjectForm(
		holder,
		undefined,
		dictionary.objects,
		async (created: ObjectDefinition) => {
			const latest = context.snapshot().payload;
			await context.save({ ...latest, objects: [...latest.objects, created] });
			context.go({ page: "object", id: created.id });
		},
		() => {
			holder.hidden = true;
			newObject?.focus();
		},
		{ memory: context.memory(), name: "new-object" },
	);

	const newObject = context.action("New object", () => {
		holder.hidden = false;
		name.focus();
	});

	const trigger = dictionary.objectTrigger ?? DEFAULT_OBJECT_TRIGGER;
	container.createEl("h3", { text: "Editor trigger" });
	container.createEl("p", {
		text: "Type the trigger symbol in a note to pick an object and link it.",
		cls: "unitie-hint",
	});
	const form = container.createEl("form");
	const enabled = form
		.createEl("label", { text: "Enable object triggers in the editor" })
		.createEl("input", { attr: { type: "checkbox" } });
	enabled.checked = trigger.enabled;
	const line = form.createDiv({ cls: "unitie-inline-form" });
	const symbol = line
		.createEl("label", { text: "Trigger symbol", cls: "unitie-short" })
		.createEl("input", { attr: { type: "text", maxlength: "1" } });
	symbol.value = trigger.symbol;
	const save = line.createEl("button", { text: "Save object trigger", attr: { type: "submit" } });
	const status = form.createDiv({ attr: { role: "status" } });
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (save.disabled) return;
			const value = symbol.value.trim();
			if (!validObjectTriggerSymbol(value)) {
				status.setText("Choose one trigger symbol: @ # ! % & ; : ~ ^");
				return;
			}
			save.disabled = true;
			try {
				await context.save({
					...context.snapshot().payload,
					objectTrigger: { enabled: enabled.checked, symbol: value },
				});
				status.setText("Saved.");
			} catch (error) {
				status.setText(error instanceof Error ? error.message : String(error));
			} finally {
				save.disabled = false;
			}
		})();
	});
}
