// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { parseYaml, setIcon } from "obsidian";
import { isUsed, propertyUsage, removeProperty, valueMatches } from "../domain/Delete";
import type {
	BasesValueStyle,
	BasesViewType,
	Dictionary,
	PropertyDefinition,
	ValueOption,
} from "../domain/Model";
import { summarizeNoteValues } from "../domain/NoteValues";
import { moveOption, updateProperty } from "../domain/Options";
import type { MetadataEntry } from "../platform/MetadataIndex";
import {
	assignedWidget,
	canSetPropertyType,
	normalizedKey,
	readPropertyTypes,
	scanVault,
	setPropertyType,
	type VaultScan,
	widgetForStorage,
} from "../platform/VaultProperties";
import { renderColorDot } from "./ColorPicker";
import { confirmDelete } from "./Confirm";
import { type DraftValues, keepForm, renderDraft, saveOnEnter } from "./Draft";
import { renderIcon, renderIconPicker } from "./IconPicker";
import { renderRow } from "./List";
import { renderNoteValues } from "./NoteValues";
import type { PageContext, Route } from "./routes";
import { PATHS_SHOWN, scanEvery } from "./scanEvery";
import { renderUsedBy } from "./UsedBy";

const STORAGE_TYPES = ["text", "list", "tags", "number", "date", "datetime", "checkbox"];
const EDITORS = [...STORAGE_TYPES, "select", "multi-select", "relation", "progress", "icon"];
const TEXT_FIELDS = ["description", "guidance", "icon"] as const;
const DATE_FORMATS = ["native", "short", "medium", "long", "iso"] as const;
const VISIBILITIES = ["always", "hide-empty", "hidden"] as const;
const BASES_VIEWS = [
	["table", "Table"],
	["cards", "Cards"],
	["list", "List"],
] as const;
const BASES_STYLES = [
	["badge", "Badge"],
	["dot", "Dot and icon"],
] as const;

const notesCount = (count: number): string => `${count} ${count === 1 ? "note" : "notes"}`;

function usedMessage({ notes, objects, unreadable }: ReturnType<typeof propertyUsage>): string {
	const more = notes.length - PATHS_SHOWN;
	return [
		"Not deleted: this property is in use.",
		notes.length
			? `Notes: ${notes.slice(0, PATHS_SHOWN).join(", ")}${more > 0 ? ` and ${more} more` : ""}.`
			: "",
		objects.length ? `Objects: ${objects.join(", ")}.` : "",
		unreadable.length
			? `The template of ${unreadable.join(", ")} cannot be read, so it may use this property.`
			: "",
	]
		.filter(Boolean)
		.join(" ");
}

export function renderPropertyPage(
	container: HTMLElement,
	context: PageContext,
	route: Extract<Route, { page: "property" }>,
): void {
	const find = (): PropertyDefinition | undefined =>
		context.snapshot().payload.properties.find((entry) => entry.id === route.id);
	const property = find();
	if (!property) {
		container.createEl("p", { text: "This property was not found." });
		return;
	}
	/** The definition again, for later reads: it may have been removed since the page was opened. */
	const required = (): PropertyDefinition => {
		const definition = find();
		if (!definition) throw new Error("This property was not found.");
		return definition;
	};

	const facts = container.createDiv({ cls: "unitie-facts" });
	facts.createSpan({ text: `Key: ${property.key}` });
	const countFact = facts.createSpan();
	countFact.hidden = true;
	const usedBy = facts.createSpan();
	const draftHolder = container.createDiv();
	const status = container.createDiv({ attr: { role: "status" } });
	const removeStatus = container.createDiv({ attr: { role: "status" } });
	const scanStatus = container.createDiv({ cls: "unitie-hint", attr: { role: "status" } });
	const typeNotice = container.createDiv();
	const applyStatus = container.createDiv({ attr: { role: "status", tabindex: "-1" } });
	container.createEl("h3", { text: "Definition" });
	const fields = container.createDiv({ cls: "unitie-fields unitie-property-fields" });
	const label = fields
		.createEl("label", { text: "Display label" })
		.createEl("input", { attr: { type: "text" } });
	label.value = property.label;
	const storage = fields
		.createEl("label", { text: "Storage type" })
		.createEl("select", { cls: "dropdown" });
	for (const type of STORAGE_TYPES) storage.createEl("option", { value: type, text: type });
	storage.value = property.storage;
	const editor = fields
		.createEl("label", { text: "Editor" })
		.createEl("select", { cls: "dropdown" });
	for (const type of EDITORS) editor.createEl("option", { value: type, text: type });
	editor.value = property.editor;
	const description = fields
		.createEl("label", { text: "Description" })
		.createEl("textarea", { attr: { rows: "2" } });
	description.value = property.description ?? "";
	const guidance = fields
		.createEl("label", { text: "Guidance" })
		.createEl("textarea", { attr: { rows: "2" } });
	guidance.value = property.guidance ?? "";
	const heading = container.createEl("h3", { text: "Values" });
	const hint = container.createEl("p", { cls: "unitie-hint unitie-values-hint" });
	const list = container.createEl("ul", { cls: "unitie-rows unitie-values" });
	const addForm = container.createEl("form", { cls: "unitie-inline-form" });
	const value = addForm
		.createEl("label", { text: "New value" })
		.createEl("input", { attr: { type: "text", autocomplete: "off" } });
	addForm.createEl("button", { text: "Add option", attr: { type: "submit" } });
	const addStatus = addForm.createDiv({ attr: { role: "status" } });
	const newValue = keepForm(context.memory(), "new-value", { value }, addForm);
	const unlistedStatus = container.createDiv({ attr: { role: "status" } });
	const unlisted = container.createDiv();
	container.createEl("h3", { text: "Appearance" });
	const appearance = container.createDiv({ cls: "unitie-fields unitie-property-fields" });
	const draft = context.memory().draft;
	const icon = renderIconPicker(appearance, context.app, draft?.icon ?? property.icon ?? "", () =>
		changes.update(),
	);
	const dateFormatField = appearance.createEl("label", { text: "Date display" });
	const dateFormat = dateFormatField.createEl("select", { cls: "dropdown" });
	for (const format of DATE_FORMATS) dateFormat.createEl("option", { value: format, text: format });
	dateFormat.value = property.presentation?.dateFormat ?? "native";
	const visibility = appearance
		.createEl("label", { text: "Visibility" })
		.createEl("select", { cls: "dropdown" });
	for (const option of VISIBILITIES)
		visibility.createEl("option", {
			value: option,
			text:
				option === "always"
					? "Always show"
					: option === "hide-empty"
						? "Hide when empty"
						: "Hidden until revealed",
		});
	visibility.value = property.presentation?.visibility ?? "always";
	const bases = appearance.createEl("fieldset", { cls: "unitie-bases-fields" });
	bases.createEl("legend", { text: "Show styling in Bases" });
	const basesViews = BASES_VIEWS.map(([view, text]) => {
		const input = bases
			.createEl("label", { text })
			.createEl("input", { attr: { type: "checkbox" } });
		input.checked = !property.presentation?.bases?.hiddenIn?.includes(view);
		return { view, input };
	});
	const basesStyleField = bases.createEl("label", { text: "Value display" });
	const basesStyle = basesStyleField.createEl("select", { cls: "dropdown" });
	for (const [style, text] of BASES_STYLES) basesStyle.createEl("option", { value: style, text });
	basesStyle.value = property.presentation?.bases?.style ?? "badge";
	const hiddenIn = (): BasesViewType[] =>
		basesViews.filter(({ input }) => !input.checked).map(({ view }) => view);
	const showForType = (): void => {
		dateFormatField.hidden = !["date", "datetime"].includes(storage.value);
		basesStyleField.hidden =
			!["text", "list", "tags"].includes(storage.value) ||
			["progress", "icon"].includes(editor.value);
	};
	const inputs = {
		label,
		description,
		guidance,
		storage,
		editor,
		dateFormat,
		visibility,
		basesStyle,
	};
	const read = (): DraftValues => ({
		label: label.value,
		description: description.value,
		guidance: guidance.value,
		icon: icon.value,
		storage: storage.value,
		editor: editor.value,
		dateFormat: dateFormat.value,
		visibility: visibility.value,
		basesStyle: basesStyle.value,
		basesHidden: hiddenIn().join(" "),
	});
	// Read back from the fields, which may normalize what was stored (line breaks).
	let savedSettings: DraftValues = { ...read(), icon: property.icon ?? "" };
	const settingsChanged = (): boolean => JSON.stringify(read()) !== JSON.stringify(savedSettings);
	const changes = renderDraft(draftHolder, context.memory(), savedSettings, read, () =>
		context.go(route),
	);
	for (const [name, input] of Object.entries(inputs)) {
		if (draft?.[name] !== undefined) input.value = draft[name];
		for (const type of ["input", "change"]) input.addEventListener(type, () => changes.update());
	}
	for (const { view, input } of basesViews) {
		if (draft?.basesHidden !== undefined)
			input.checked = !draft.basesHidden.split(" ").includes(view);
		input.addEventListener("change", () => changes.update());
	}
	for (const input of [storage, editor]) input.addEventListener("change", showForType);
	showForType();
	if (draft) changes.update();

	let busy = false;
	/** One write at a time, always on top of the stored definition, never the unsaved settings. */
	async function save(
		change: (stored: PropertyDefinition) => PropertyDefinition,
		report: HTMLElement = status,
	): Promise<boolean> {
		if (busy) {
			report.setText("A change is already being saved.");
			return false;
		}
		busy = true;
		report.setText("");
		try {
			await context.save(updateProperty(context.snapshot().payload, change(required())));
			report.setText("");
			return true;
		} catch (error) {
			report.setText(error instanceof Error ? error.message : String(error));
			return false;
		} finally {
			busy = false;
		}
	}

	function renderSummary(): void {
		usedBy.empty();
		renderUsedBy(usedBy, context, route, route.id);
	}

	function open(optionId: string): void {
		context.memory().focus = optionId;
		context.go({ page: "value", propertyId: route.id, optionId, from: route.from });
	}

	/** Set once the vault has been read. */
	let vault: VaultScan | undefined;

	function renderVaultFacts(): void {
		typeNotice.empty();
		const current = required();
		const id = normalizedKey(current.key);
		const type = readPropertyTypes(context.app).get(id)?.type;
		const noteCount = vault?.notes.filter((note) =>
			Object.keys(note.frontmatter).some((key) => normalizedKey(key) === id),
		).length;
		const counted =
			noteCount === undefined
				? undefined
				: `${vault?.unread ? "at least " : ""}${notesCount(noteCount)}`;
		countFact.setText(counted ? `Used in ${counted}` : "");
		countFact.hidden = !counted;
		const widget = widgetForStorage(current.storage);
		if (!type || type === widget) return;
		const notice = typeNotice.createDiv({ cls: "unitie-notice" });
		notice.createEl("p", { text: `Obsidian type: ${type} · Unitie type: ${current.storage}` });
		if (!counted || !canSetPropertyType(context.app, current.key)) return;
		const apply = notice.createEl("button", {
			text: "Apply type to Obsidian",
			attr: { type: "button" },
		});
		apply.addEventListener("click", () => {
			void (async () => {
				if (apply.disabled) return;
				apply.disabled = true;
				applyStatus.setText("");
				try {
					if (
						!(await confirmDelete(
							context.app,
							`Set "${current.key}" to ${widget} in Obsidian?`,
							`This changes how Obsidian shows the property in ${counted}. Note contents are not changed.${
								assignedWidget(context.app, current.key) === null
									? " The type is currently automatic and becomes fixed."
									: ""
							}`,
							context.signal,
							"Apply",
						))
					)
						return;
					await setPropertyType(context.app, current.key, widget);
					renderVaultFacts();
					applyStatus.setText(`Obsidian type set to ${widget}.`);
					// The button is gone.
					applyStatus.focus();
				} catch (error) {
					applyStatus.setText(error instanceof Error ? error.message : String(error));
				} finally {
					apply.disabled = false;
				}
			})();
		});
	}

	/** What notes hold, as the property's type reads it; text values only when they have no option. */
	function renderUnlisted(focus?: number): void {
		unlisted.empty();
		if (!vault) return;
		const current = required();
		let found = summarizeNoteValues(
			current.storage,
			current.key,
			vault.notes.map((note) => note.frontmatter),
		);
		let heading = "Values used in notes";
		if (found.kind === "values") {
			heading = "Values in notes without an option";
			found = {
				...found,
				values: found.values.filter(
					(held) => !current.options.some((option) => valueMatches(option.value, held.value)),
				),
			};
		}
		const buttons: HTMLElement[] = [];
		const listed =
			found.kind === "values"
				? found.values.length + found.mismatched.length + found.empty
				: found.noteCount;
		if (listed) {
			unlisted.createEl("h3", { text: heading });
			const choices = current.editor === "select" || current.editor === "multi-select";
			if (!choices && found.kind === "values" && found.values.length) {
				unlisted.createEl("p", {
					cls: "unitie-hint",
					text: "To add these as options, choose the select or multi-select editor in the fields above.",
				});
			}
			renderNoteValues(
				unlisted,
				found,
				choices
					? (cell, held) => {
							const add = cell.createEl("button", {
								text: "Add as option",
								attr: { type: "button", "aria-label": `Add as option: ${held}` },
							});
							const index = buttons.push(add) - 1;
							add.addEventListener("click", () => {
								void (async () => {
									const added = await save((stored) => {
										if (stored.options.some((option) => option.value === held))
											throw new Error("This value already exists.");
										return {
											...stored,
											options: [...stored.options, { id: crypto.randomUUID(), value: held }],
										};
									}, unlistedStatus);
									if (added) renderValues(undefined, index);
								})();
							});
						}
					: undefined,
			);
		}
		if (focus !== undefined) (buttons[Math.min(focus, buttons.length - 1)] ?? value).focus();
	}

	function renderValues(focus?: { id: string; step?: -1 | 1 }, unlistedFocus?: number): void {
		renderVaultFacts();
		renderUnlisted(unlistedFocus);
		list.empty();
		const current = required();
		const choices = current.editor === "select" || current.editor === "multi-select";
		// A range or a checkbox has no values to choose from; stored ones stay so they can be removed.
		const without = !current.options.length && !["text", "list", "tags"].includes(current.storage);
		heading.hidden = list.hidden = without;
		addForm.hidden = !choices || without;
		hint.hidden = without || current.options.length > 0;
		hint.setText(
			choices
				? "No values yet."
				: "Choose the select or multi-select editor in the fields above to add values.",
		);
		for (const [index, option] of current.options.entries()) {
			const name = option.label || option.value || "New value";
			const row = renderRow(list, {
				title: name,
				description: option.description || option.guidance,
				badge: option.archived ? "Archived" : undefined,
				id: option.id,
				onOpen: () => open(option.id),
				mark: (button) => {
					if (option.color) renderColorDot(button, option.color);
					if (option.icon) renderIcon(button, option.icon);
				},
			});
			const item = row.parentElement;
			if (!item) continue;
			const moveButton = (step: -1 | 1): HTMLButtonElement => {
				const text = step === -1 ? "Move up" : "Move down";
				const button = item.createEl("button", {
					cls: "clickable-icon unitie-icon-action",
					attr: { type: "button", "aria-label": `${text}: ${name}` },
				});
				setIcon(button, step === -1 ? "lucide-arrow-up" : "lucide-arrow-down");
				button.disabled = index + step < 0 || index + step >= current.options.length;
				button.addEventListener("click", () => {
					void (async () => {
						if (await save((stored) => moveOption(stored, option.id, step)))
							renderValues({ id: option.id, step });
					})();
				});
				return button;
			};
			const up = moveButton(-1);
			const down = moveButton(1);
			if (focus?.id !== option.id) continue;
			if (!focus.step) row.focus({ preventScroll: true });
			else {
				const [pressed, other] = focus.step === -1 ? [up, down] : [down, up];
				(pressed.disabled ? other : pressed).focus();
			}
		}
	}

	addForm.addEventListener("submit", (event) => {
		event.preventDefault();
		void (async () => {
			const submitted = newValue.read();
			const entered = value.value.trim();
			const option: ValueOption = { id: crypto.randomUUID(), value: entered };
			const saved = await save((stored) => {
				// Adding leaves the page, which would drop them.
				if (settingsChanged())
					throw new Error("Save or discard your settings changes before adding a value.");
				if (!entered) throw new Error("Enter a value.");
				if (stored.options.some((entry) => entry.value === entered))
					throw new Error("This value already exists.");
				return { ...stored, options: [...stored.options, option] };
			}, addStatus);
			if (!saved) return;
			newValue.saved(submitted);
			open(option.id);
		})();
	});

	const saveButton = context.action("Save", async () => {
		const submitted = read();
		const saved = await save((stored) => {
			if (!label.value.trim()) throw new Error("Display label is required.");
			const updated = {
				...stored,
				label: label.value.trim(),
				storage: storage.value as PropertyDefinition["storage"],
				editor: editor.value as PropertyDefinition["editor"],
			};
			const hidden = hiddenIn();
			const basesDisplay = {
				...(basesStyle.value === "badge" ? {} : { style: basesStyle.value as BasesValueStyle }),
				...(hidden.length ? { hiddenIn: hidden } : {}),
			};
			const presentation = {
				...(dateFormat.value === "native"
					? {}
					: {
							dateFormat: dateFormat.value as NonNullable<
								PropertyDefinition["presentation"]
							>["dateFormat"],
						}),
				...(visibility.value === "always"
					? {}
					: {
							visibility: visibility.value as NonNullable<
								PropertyDefinition["presentation"]
							>["visibility"],
						}),
				...(Object.keys(basesDisplay).length ? { bases: basesDisplay } : {}),
			};
			if (Object.keys(presentation).length) updated.presentation = presentation;
			else delete updated.presentation;
			const typed = {
				description: description.value.trim(),
				guidance: guidance.value,
				icon: icon.value,
			};
			// An empty field is left out rather than stored as "".
			for (const key of TEXT_FIELDS) {
				if (typed[key]) updated[key] = typed[key];
				else delete updated[key];
			}
			return updated;
		});
		if (!saved) return;
		savedSettings = submitted;
		changes.saved(submitted);
		renderSummary();
		renderValues();
		status.setText(
			!addForm.hidden && value.value.trim()
				? "Saved. The new value was not added: press Add option."
				: "Saved.",
		);
	});

	/** Reports a use and answers true. */
	function blocked(dictionary: Dictionary, notes: readonly MetadataEntry[]): boolean {
		const usage = propertyUsage(dictionary, route.id, notes, parseYaml);
		const used = isUsed(usage);
		if (used) removeStatus.setText(usedMessage(usage));
		return used;
	}

	const deleteProperty = async (): Promise<void> => {
		if (!remove || remove.disabled) return;
		if (busy) {
			removeStatus.setText("A change is already being saved.");
			return;
		}
		busy = true;
		remove.disabled = true;
		try {
			if (
				blocked(
					context.snapshot().payload,
					await scanEvery(context.app, removeStatus, context.signal),
				)
			)
				return;
			removeStatus.setText("");
			if (
				!(await confirmDelete(
					context.app,
					`Delete property "${required().label}"?`,
					"No note or schema uses it. It and its values are removed from the dictionary.",
					context.signal,
				))
			)
				return;
			// Notes and the dictionary may have changed while the question was open.
			const notes = await scanEvery(context.app, removeStatus, context.signal);
			removeStatus.setText("");
			const deleted = await context.update((latest) =>
				blocked(latest, notes) ? undefined : removeProperty(latest, route.id),
			);
			if (!deleted) return;
			context.forget();
			context.go(route.from ?? { page: "properties" });
		} catch (error) {
			if (!context.signal.aborted)
				removeStatus.setText(error instanceof Error ? error.message : String(error));
		} finally {
			busy = false;
			remove.disabled = false;
			if (!context.signal.aborted) remove.focus();
		}
	};

	let remove = context.secondaryAction?.("Delete property", deleteProperty);
	if (!remove) {
		remove = container.createEl("button", {
			text: "Delete property",
			cls: "mod-warning",
			attr: { type: "button" },
		});
		remove.addEventListener("click", () => {
			void deleteProperty();
		});
	}

	saveOnEnter(label, saveButton);
	renderSummary();
	const remembered = context.memory().focus;
	context.memory().focus = undefined;
	renderValues(remembered ? { id: remembered } : undefined);

	void (async () => {
		try {
			const found = await scanVault(
				context.app,
				(done, total) => scanStatus.setText(`Scanning ${done} of ${total} notes`),
				context.signal,
			);
			if (context.signal.aborted) return;
			vault = found;
			scanStatus.setText(
				found.unread ? `${notesCount(found.unread)} could not be read, so counts may be low.` : "",
			);
			renderVaultFacts();
			renderUnlisted();
		} catch (error) {
			if (context.signal.aborted) return;
			scanStatus.setText(
				`Could not scan the vault: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	})();
}
