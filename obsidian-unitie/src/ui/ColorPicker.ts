// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

const NAMES = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

/** The swatch names follow the theme's palette; anything else is used as stored. */
export function cssColor(color: string): string {
	return NAMES.includes(color) ? `var(--color-${color})` : color;
}

export function renderColorDot(container: HTMLElement, color: string): void {
	const dot = container.createSpan({ cls: "unitie-dot", attr: { "aria-hidden": "true" } });
	dot.style.backgroundColor = cssColor(color);
}

export function colorBorder(element: HTMLElement, color: string): void {
	// An unknown colour is ignored by the browser, so clear the previous one first.
	element.style.borderColor = "";
	element.style.borderColor = cssColor(color);
}

/** Values stay CSS colour strings; "" is no colour. */
export function renderColorPicker(
	container: HTMLElement,
	current: string,
	onChange: (color: string) => void,
): { readonly value: string } {
	let value = current;
	const group = container.createEl("fieldset", { cls: "unitie-picker" });
	group.createEl("legend", { text: "Color" });
	const swatches = NAMES.map((name) => {
		const button = group.createEl("button", {
			cls: "unitie-swatch",
			attr: { type: "button", title: name },
		});
		button.style.backgroundColor = cssColor(name);
		button.addEventListener("click", () => pick(name));
		return { name, button };
	});
	const none = group.createEl("button", { text: "No color", attr: { type: "button" } });
	none.addEventListener("click", () => pick(""));
	const custom = group
		.createEl("label", { text: "Custom color" })
		.createEl("input", { attr: { type: "color" } });
	for (const type of ["input", "change"]) custom.addEventListener(type, () => pick(custom.value));
	const other = group.createSpan({ cls: "unitie-hint" });

	function show(): void {
		// The native input only holds #rrggbb, and choosing the value it already has reports nothing,
		// so it rests on grey rather than its default black.
		custom.value = /^#[0-9a-f]{6}$/i.test(value) ? value : "#808080";
		for (const { name, button } of swatches)
			button.setAttribute("aria-pressed", String(name === value));
		none.setAttribute("aria-pressed", String(value === ""));
		other.setText(value && !NAMES.includes(value) ? `Current color: ${value}` : "");
	}

	function pick(color: string): void {
		value = color;
		show();
		onChange(color);
	}

	show();
	return {
		get value() {
			return value;
		},
	};
}
