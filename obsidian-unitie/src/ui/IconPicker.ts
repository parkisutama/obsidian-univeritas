// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type App, type FuzzyMatch, FuzzySuggestModal, getIconIds, setIcon } from "obsidian";

const nameOf = (icon: string): string => icon.replace(/^lucide-/, "");

export function renderIcon(container: HTMLElement, icon: string): void {
	setIcon(container.createSpan({ cls: "unitie-icon", attr: { "aria-hidden": "true" } }), icon);
}

class IconSuggestModal extends FuzzySuggestModal<string> {
	constructor(
		app: App,
		private readonly choose: (icon: string) => void,
	) {
		super(app);
		this.setPlaceholder("Search icons");
	}

	getItems(): string[] {
		return getIconIds();
	}

	getItemText(icon: string): string {
		return nameOf(icon);
	}

	override renderSuggestion(match: FuzzyMatch<string>, element: HTMLElement): void {
		// The modal is outside .unitie-view, so it needs its own class.
		element.addClass("unitie-icon-suggestion");
		renderIcon(element, match.item);
		super.renderSuggestion(match, element.createSpan());
	}

	onChooseItem(icon: string): void {
		this.choose(icon);
	}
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

	choose.addEventListener("click", () => new IconSuggestModal(app, pick).open());
	remove.addEventListener("click", () => pick(""));
	show();
	return {
		get value() {
			return value;
		},
	};
}
