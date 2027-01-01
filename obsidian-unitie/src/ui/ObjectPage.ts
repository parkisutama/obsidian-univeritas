// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { setIcon, TFolder } from "obsidian";
import { removeObject } from "../domain/Delete";
import {
	type Dictionary,
	type ObjectDefinition,
	type PropertyDefinition,
	type PropertyUsage,
	withoutTemplaterFile,
} from "../domain/Model";
import { effectiveSchema } from "../domain/Schema";
import { confirmDelete } from "./Confirm";
import { keepForm, renderDraft } from "./Draft";
import { suggestFolders } from "./FolderSuggest";
import { renderRow } from "./List";
import { renderObjectForm } from "./ObjectForm";
import { renderPropertiesFirst } from "./PropertiesFirst";
import { linkTo, type PageContext, type Route } from "./routes";
import { renderTemplaterFile } from "./TemplaterFile";
import { renderUsageForm, usageFormName } from "./UsageForm";

const message = (error: unknown): string =>
	error instanceof Error ? error.message : String(error);

/**
 * One object's schema, or the Note standard (dictionary.base). Each part re-renders on its own, so text typed
 * into another part (the template above all) stays in its field.
 */
export function renderObjectPage(
	container: HTMLElement,
	context: PageContext,
	route: Extract<Route, { page: "object" | "standard" }>,
): void {
	const isStandard = route.page === "standard";
	const id = route.page === "object" ? route.id : "";
	const find = (): ObjectDefinition | undefined =>
		context.snapshot().payload.objects.find((entry) => entry.id === id);
	if (!isStandard && !find()) {
		container.createEl("p", { text: "This object was not found." });
		return;
	}
	/** The object again, for later reads: it may have been removed since the page was opened. */
	const current = (): ObjectDefinition => {
		const object = find();
		if (!object) throw new Error("This object was not found.");
		return object;
	};

	let busy = false;
	/** One write at a time, always on top of the stored dictionary. */
	async function save(change: (dictionary: Dictionary) => Dictionary): Promise<void> {
		if (busy) throw new Error("A change is already being saved.");
		busy = true;
		try {
			await context.save(change(context.snapshot().payload));
		} finally {
			busy = false;
		}
	}

	const localUsages = (dictionary: Dictionary): readonly PropertyUsage[] =>
		isStandard ? dictionary.base : current().properties;
	const effective = (): PropertyUsage[] => {
		const dictionary = context.snapshot().payload;
		return isStandard ? [...dictionary.base] : effectiveSchema(dictionary, current());
	};
	const saveUsages = (
		change: (local: readonly PropertyUsage[]) => readonly PropertyUsage[],
	): Promise<void> =>
		save((dictionary) => {
			const next = change(localUsages(dictionary));
			return isStandard
				? { ...dictionary, base: next }
				: {
						...dictionary,
						objects: dictionary.objects.map((entry) =>
							entry.id === id ? { ...entry, properties: next } : entry,
						),
					};
		});

	const summary = container.createDiv(isStandard ? {} : { cls: "unitie-facts" });
	const guidance = container.createEl("p");
	guidance.hidden = true;
	const editHolder = container.createDiv();
	const removeStatus = container.createDiv({ attr: { role: "status" } });
	container.createEl("h3", { text: "Properties" });
	if (isStandard) {
		container.createEl("p", {
			text: "These properties go into every note created with Unitie, on top of each object's own.",
			cls: "unitie-hint",
		});
		const names = context.snapshot().payload.objects.map((entry) => entry.name);
		container.createEl("p", {
			text: names.length ? `Affects ${names.join(", ")}.` : "Applies to future objects.",
			cls: "unitie-hint",
		});
	}
	/** The refs an object inherits; none on the Note standard's own page. */
	const inherited = new Set(
		isStandard ? [] : context.snapshot().payload.base.map((usage) => usage.ref),
	);
	if (inherited.size) {
		const note = container.createEl("p", {
			text: "Properties marked Note standard go into every note.",
			cls: "unitie-hint unitie-standard-note",
		});
		note
			.createEl("button", {
				text: "Open Note standard",
				cls: "unitie-link",
				attr: { type: "button" },
			})
			.addEventListener("click", () => context.go({ page: "standard" }));
	}
	const hasProperties = context.snapshot().payload.properties.length > 0;
	if (isStandard && !hasProperties) renderPropertiesFirst(container, context);
	const status = container.createDiv({ attr: { role: "status" } });
	const addForm = container.createEl("form");
	addForm.hidden = true;
	const hint = container.createEl("p", { text: "No properties yet.", cls: "unitie-hint" });
	const list = container.createEl("ul", { cls: "unitie-rows unitie-properties" });

	/** Open usage forms; they move with their row, so a re-render keeps what was typed. */
	const drafts = new Map<string, HTMLElement>();

	function openUsage(
		parent: HTMLElement,
		definition: PropertyDefinition,
		usage: PropertyUsage,
	): HTMLElement {
		const holder = parent.createDiv({ cls: "unitie-usage-draft" });
		drafts.set(usage.ref, holder);
		renderUsageForm(
			holder,
			definition,
			usage,
			async (updated) => {
				await saveUsages((local) =>
					local.some((entry) => entry.ref === updated.ref)
						? local.map((entry) =>
								entry.ref === updated.ref
									? {
											...updated,
											...(entry.position === undefined ? {} : { position: entry.position }),
										}
									: entry,
							)
						: [...local, updated],
				);
			},
			context.memory(),
			() => {
				drafts.delete(usage.ref);
				renderProperties({ ref: usage.ref, control: "edit" });
			},
			() => {
				drafts.delete(usage.ref);
				status.setText("");
				renderProperties({ ref: usage.ref });
			},
		);
		return holder;
	}

	function renderProperties(focus?: { ref: string; step?: -1 | 1; control?: "edit" }): void {
		list.empty();
		const dictionary = context.snapshot().payload;
		const usages = effective();
		hint.hidden = usages.length > 0 || (isStandard && !hasProperties);
		for (const [index, usage] of usages.entries()) {
			const definition = dictionary.properties.find((entry) => entry.id === usage.ref);
			if (!definition) continue;
			const row = renderRow(list, {
				title: definition.label,
				...(definition.key.toLowerCase() === definition.label.toLowerCase()
					? {}
					: { key: definition.key }),
				description: definition.description || definition.guidance,
				id: definition.id,
				...(inherited.has(usage.ref) ? { badge: "Note standard" } : {}),
				onOpen: () => {
					context.memory().focus = definition.id;
					context.go(
						linkTo(route, { page: "property", id: definition.id }, context.snapshot().payload),
					);
				},
			});
			const item = row.parentElement;
			if (!item) continue;
			const actions = item.createDiv({ cls: "unitie-row-actions" });
			const control = (text: string, icon: string): HTMLButtonElement => {
				const button = actions.createEl("button", {
					cls: "clickable-icon unitie-icon-action",
					attr: { type: "button", "aria-label": `${text}: ${definition.label}` },
				});
				setIcon(button, icon);
				return button;
			};
			const moveButton = (step: -1 | 1): HTMLButtonElement => {
				const button =
					step === -1
						? control("Move up", "lucide-arrow-up")
						: control("Move down", "lucide-arrow-down");
				button.disabled = index + step < 0 || index + step >= usages.length;
				button.addEventListener("click", () => void move(usage.ref, step));
				return button;
			};
			const up = moveButton(-1);
			const down = moveButton(1);
			const edit = control("Edit usage", "lucide-pencil");
			let draft = drafts.get(usage.ref);
			// Typing kept from before the page was left reopens its form.
			if (draft) item.appendChild(draft);
			else if (context.memory().forms?.[usageFormName(definition)])
				draft = openUsage(item, definition, usage);
			edit.disabled = !!draft;
			edit.addEventListener("click", () => {
				edit.disabled = true;
				openUsage(item, definition, usage);
			});
			if (focus?.ref !== usage.ref) continue;
			if (focus.control === "edit") edit.focus();
			else if (!focus.step) row.focus({ preventScroll: true });
			else {
				const [pressed, other] = focus.step === -1 ? [up, down] : [down, up];
				(pressed.disabled ? other : pressed).focus();
			}
		}
	}

	async function move(ref: string, step: -1 | 1): Promise<void> {
		const ordered = effective();
		const index = ordered.findIndex((entry) => entry.ref === ref);
		const moved = ordered[index];
		const displaced = ordered[index + step];
		if (!moved || !displaced) return;
		ordered[index] = displaced;
		ordered[index + step] = moved;
		try {
			await saveUsages((local) =>
				ordered.map((entry, position) => ({
					...(local.find((own) => own.ref === entry.ref) ?? { ref: entry.ref }),
					position,
				})),
			);
			status.setText("");
			renderProperties({ ref, step });
		} catch (error) {
			status.setText(message(error));
		}
	}

	let first: HTMLElement;
	let picker: HTMLSelectElement | undefined;
	let submit: HTMLButtonElement | undefined;
	if (hasProperties) {
		picker = addForm
			.createEl("label", { text: "Property to add" })
			.createEl("select", { cls: "dropdown" });
		picker.createEl("option", { text: "Choose a property", value: "" });
		for (const definition of context.snapshot().payload.properties) {
			picker.createEl("option", {
				text: `${definition.label} (${definition.key})`,
				value: definition.id,
			});
		}
		submit = addForm.createEl("button", { text: "Add to schema", attr: { type: "submit" } });
		first = picker;
	} else {
		addForm.createEl("p", { text: "No properties are defined yet." });
		const link = addForm.createEl("button", { text: "Go to Properties", attr: { type: "button" } });
		link.addEventListener("click", () => context.go({ page: "properties" }));
		first = link;
	}
	const cancel = addForm.createEl("button", { text: "Cancel", attr: { type: "button" } });
	addForm.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (!picker || !submit) return;
			const ref = picker.value;
			if (!ref) return;
			if (effective().some((entry) => entry.ref === ref)) {
				status.setText("This property is already in the effective schema.");
				return;
			}
			submit.disabled = true;
			try {
				await saveUsages((local) => [...local, { ref }]);
				status.setText("");
				picker.value = "";
				addForm.hidden = true;
				renderProperties({ ref });
			} catch (error) {
				status.setText(message(error));
			} finally {
				submit.disabled = false;
			}
		})();
	});

	// With nothing to add, the Note standard only points to Properties.
	const addProperty =
		isStandard && !hasProperties
			? undefined
			: context.action("Add property", () => {
					addForm.hidden = false;
					first.focus();
				});
	cancel.addEventListener("click", () => {
		if (submit?.disabled) return;
		addForm.hidden = true;
		if (picker) picker.value = "";
		status.setText("");
		addProperty?.focus();
	});

	const remembered = context.memory().focus;
	context.memory().focus = undefined;
	renderProperties(remembered ? { ref: remembered } : undefined);
	if (isStandard) return;

	function renderSummary(): HTMLButtonElement {
		const object = current();
		summary.empty();
		summary.createSpan({ text: `${object.marker.key}: ${object.marker.value}` });
		guidance.setText(object.guidance ?? "");
		guidance.hidden = !object.guidance;
		const edit = summary.createEl("button", { text: "Edit object", attr: { type: "button" } });
		edit.addEventListener("click", () => openEdit(edit).focus());
		return edit;
	}
	/** Returns the name field. */
	function openEdit(edit: HTMLButtonElement): HTMLElement {
		edit.disabled = true;
		return renderObjectForm(
			editHolder,
			find(),
			context.snapshot().payload.objects,
			async (updated) => {
				// The form's copy of the properties may be older than a reorder made while it was open.
				await save((dictionary) => ({
					...dictionary,
					objects: dictionary.objects.map((entry) =>
						entry.id === updated.id
							? {
									...updated,
									properties: entry.properties,
									...(entry.templaterFile ? { templaterFile: entry.templaterFile } : {}),
									...(entry.outputFolder ? { outputFolder: entry.outputFolder } : {}),
								}
							: entry,
					),
				}));
				editHolder.empty();
				renderSummary().focus();
			},
			() => {
				editHolder.empty();
				edit.disabled = false;
				edit.focus();
			},
			{ memory: context.memory(), name: "edit-object" },
		);
	}
	const edit = renderSummary();
	if (context.memory().forms?.["edit-object"]) openEdit(edit);

	container.createEl("h3", { text: "New notes" });
	const folderForm = container.createEl("form", { cls: "unitie-inline-form" });
	const outputFolder = folderForm
		.createEl("label", { text: "Default folder for new notes" })
		.createEl("input", { attr: { type: "text", placeholder: "Obsidian default" } });
	outputFolder.value = find()?.outputFolder ?? "";
	const saveFolder = folderForm.createEl("button", {
		text: "Save",
		attr: { type: "submit", "aria-label": "Save default folder" },
	});
	const folderStatus = folderForm.createDiv({ attr: { role: "status" } });
	const folderDraft = keepForm(context.memory(), "object-folder", { outputFolder }, folderForm);
	suggestFolders(context.app, outputFolder, context.signal);
	folderForm.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (saveFolder.disabled) return;
			const submitted = folderDraft.read();
			const folder = outputFolder.value.trim();
			if (folder && !(context.app.vault.getAbstractFileByPath(folder) instanceof TFolder)) {
				folderStatus.setText("Choose an existing vault folder.");
				return;
			}
			saveFolder.disabled = true;
			try {
				await save((dictionary) => ({
					...dictionary,
					objects: dictionary.objects.map(({ outputFolder: previous, ...entry }) => {
						const path = entry.id === id ? folder : previous;
						return path ? { ...entry, outputFolder: path } : entry;
					}),
				}));
				folderDraft.saved(submitted);
				folderStatus.setText("Saved.");
			} catch (error) {
				folderStatus.setText(message(error));
			} finally {
				saveFolder.disabled = false;
			}
		})();
	});

	renderTemplaterFile(container, context.app, current().templaterFile, async (templaterFile) => {
		await save((dictionary) => ({
			...dictionary,
			objects: dictionary.objects.map((entry) =>
				entry.id !== id
					? entry
					: { ...withoutTemplaterFile(entry), ...(templaterFile ? { templaterFile } : {}) },
			),
		}));
	});
	const currentTemplate = () =>
		context.snapshot().payload.templates.find((entry) => entry.objectId === id);
	const templateForm = container.createEl("form");
	const draftHolder = templateForm.createDiv();
	const body = templateForm
		.createEl("label", { text: "Markdown template" })
		.createEl("textarea", { attr: { rows: "8" } });
	body.value = currentTemplate()?.markdown ?? "";
	const storedTemplate = body.value;
	const draft = context.memory().draft?.template;
	const read = () => ({ template: body.value });
	const changes = renderDraft(
		draftHolder,
		context.memory(),
		{ template: storedTemplate },
		read,
		() => {
			body.value = currentTemplate()?.markdown ?? "";
			body.focus();
		},
	);
	body.addEventListener("input", () => changes.update());
	if (draft !== undefined) {
		body.value = draft;
		changes.update();
	}
	const saveTemplate = templateForm.createEl("button", {
		text: "Save template",
		attr: { type: "submit" },
	});
	const templateStatus = templateForm.createDiv({ attr: { role: "status" } });
	templateForm.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			if (saveTemplate.disabled) return;
			saveTemplate.disabled = true;
			templateStatus.setText("");
			try {
				const template = currentTemplate();
				const updated = {
					id: template?.id ?? crypto.randomUUID(),
					objectId: id,
					name: template?.name ?? current().name,
					markdown: body.value,
				};
				await save((dictionary) => ({
					...dictionary,
					templates: template
						? dictionary.templates.map((entry) => (entry.id === template.id ? updated : entry))
						: [...dictionary.templates, updated],
				}));
				changes.saved({ template: updated.markdown });
				templateStatus.setText("Saved.");
			} catch (error) {
				templateStatus.setText(message(error));
			} finally {
				saveTemplate.disabled = false;
			}
		})();
	});

	const deleteObject = async (): Promise<void> => {
		if (!remove || remove.disabled) return;
		remove.disabled = true;
		removeStatus.setText("");
		try {
			const confirmed = await confirmDelete(
				context.app,
				`Delete object "${current().name}"?`,
				"The object and its template are removed from the dictionary. Notes and properties are not changed.",
				context.signal,
			);
			if (!confirmed) return;
			if (busy) throw new Error("A change is already being saved.");
			busy = true;
			try {
				await context.update((latest) => removeObject(latest, id));
			} finally {
				busy = false;
			}
			context.forget();
			context.go(route.from ?? { page: "objects" });
		} catch (error) {
			removeStatus.setText(message(error));
		} finally {
			remove.disabled = false;
			if (!context.signal.aborted) remove.focus();
		}
	};

	let remove = context.secondaryAction?.("Delete object", deleteObject);
	if (!remove) {
		remove = container.createEl("button", {
			text: "Delete object",
			cls: "mod-warning",
			attr: { type: "button" },
		});
		remove.addEventListener("click", () => {
			void deleteObject();
		});
	}
}
