// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import {
	type App,
	type FuzzyMatch,
	FuzzySuggestModal,
	getIcon,
	getIconIds,
	setIcon,
} from "obsidian";

const nameOf = (icon: string): string => icon.replace(/^lucide-/, "");

export function iconValue(id: string): string {
	const name = nameOf(id);
	return name !== id && getIcon(name) ? name : id;
}

export function renderIcon(container: HTMLElement, icon: string): void {
	setIcon(container.createSpan({ cls: "unitie-icon", attr: { "aria-hidden": "true" } }), icon);
}

class IconSuggestModal extends FuzzySuggestModal<string> {
	constructor(
		app: App,
		private readonly choose: (icon: string) => void,
		private readonly clearable: boolean,
	) {
		super(app);
		this.setPlaceholder("Search icons");
	}

	getItems(): string[] {
		const icons = getIconIds();
		return this.clearable ? ["", ...icons] : icons;
	}

	getItemText(icon: string): string {
		return icon === "" ? "Clear value" : nameOf(icon);
	}

	override renderSuggestion(match: FuzzyMatch<string>, element: HTMLElement): void {
		// The modal is outside .unitie-view, so it needs its own class.
		element.addClass("unitie-icon-suggestion");
		if (match.item) renderIcon(element, match.item);
		super.renderSuggestion(match, element.createSpan());
	}

	override selectSuggestion(match: FuzzyMatch<string>, event: MouseEvent | KeyboardEvent): void {
		// A note picker must let native edits blur before it writes the selected value.
		if (this.clearable)
			(this as unknown as { shouldRestoreSelection: boolean }).shouldRestoreSelection = false;
		super.selectSuggestion(match, event);
	}

	onChooseItem(icon: string): void {
		this.choose(icon);
	}
}

export function openIconSearch(
	app: App,
	choose: (icon: string) => void,
	clearable = false,
): FuzzySuggestModal<string> {
	const modal = new IconSuggestModal(app, choose, clearable);
	modal.open();
	return modal;
}

/** Values stay icon ids as Obsidian names them; "" is no icon. An unknown id is kept and shown as text. */
export function renderIconPicker(
	container: HTMLElement,
	app: App,
	current: string,
	onChange: (icon: string) => void,
): { readonly value: string } {
	let value = current;
	const group = container.createEl("fieldset", { cls: "unitie-picker" });
	group.createEl("legend", { text: "Icon" });
	const choose = group.createEl("button", { cls: "unitie-icon-button", attr: { type: "button" } });
	const remove = group.createEl("button", { text: "Remove icon", attr: { type: "button" } });

	function show(): void {
		choose.empty();
		if (value) renderIcon(choose, value);
		choose.createSpan({ text: value ? nameOf(value) : "Choose icon" });
		remove.hidden = !value;
	}

	function pick(icon: string): void {
		value = icon;
		show();
		// The modal or the hidden Remove button would otherwise drop focus.
		choose.focus();
		onChange(icon);
	}

	choose.addEventListener("click", () => openIconSearch(app, pick));
	remove.addEventListener("click", () => pick(""));
	show();
	return {
		get value() {
			return value;
		},
	};
}
