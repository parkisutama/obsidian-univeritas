// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { PropertyDefinition, PropertyVisibility } from "../domain/Model";
import { presentValue } from "../domain/Presentation";

export function isPresentationEmpty(value: unknown): boolean {
	return (
		value === null ||
		value === undefined ||
		value === "" ||
		(Array.isArray(value) && value.length === 0)
	);
}

export function presentationVisibility(property: PropertyDefinition): PropertyVisibility {
	return property.presentation?.visibility ?? "always";
}

/** Reads the value without changing or wrapping Obsidian's native editor. */
export function readNativeValue(row: HTMLElement): unknown {
	const value = row.querySelector<HTMLElement>(".metadata-property-value");
	if (!value) return undefined;
	const checkbox = value.querySelector<HTMLInputElement>('input[type="checkbox"]');
	if (checkbox) return checkbox.checked;
	const input = value.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
	if (input) return input.value;
	const select = value.querySelector<HTMLSelectElement>("select");
	if (select) return select.value;
	const pills = [...value.querySelectorAll<HTMLElement>(".multi-select-pill-content")].map(
		(pill) => pill.textContent ?? "",
	);
	if (pills.length) return pills;
	return value.textContent?.trim() ?? "";
}

const PRESENTATION = "unitie-property-presentation";

export function clearPresentation(row: HTMLElement): void {
	row.querySelectorAll(`.${PRESENTATION}`).forEach((element) => {
		element.remove();
	});
	row.removeClass("unitie-property-hidden", "unitie-property-empty-hidden");
}

export function renderPropertyPresentation(
	row: HTMLElement,
	property: PropertyDefinition,
	value: unknown,
	revealHidden: boolean,
): void {
	clearPresentation(row);
	const visibility = presentationVisibility(property);
	if (visibility === "hidden" && !revealHidden) {
		row.addClass("unitie-property-hidden");
		return;
	}
	if (visibility === "hide-empty" && isPresentationEmpty(value)) {
		row.addClass("unitie-property-empty-hidden");
		return;
	}

	const presented = presentValue(property, value);
	if (presented?.kind === "progress") {
		const { result } = presented;
		const host = row.createDiv({ cls: PRESENTATION });
		if (result.kind === "valid") {
			renderProgress(host, property, result.value);
		} else if (result.kind === "out-of-range") {
			host.setText(`Outside 0–100: ${result.value}`);
			host.setAttribute("role", "status");
		} else if (result.kind === "invalid") {
			host.setText(`Invalid number: ${result.raw}`);
			host.setAttribute("role", "status");
		}
	} else if (presented?.kind === "date") {
		row.createSpan({
			cls: PRESENTATION,
			text: presented.text,
			attr: { "aria-label": `${property.label}: ${presented.text}` },
		});
	}
}

export function renderProgress(
	host: HTMLElement,
	property: PropertyDefinition,
	value: number,
): void {
	host
		.createEl("progress", {
			attr: {
				max: "100",
				value: String(value),
				role: "progressbar",
				"aria-label": `${property.label}: ${value} of 100`,
				"aria-valuemin": "0",
				"aria-valuemax": "100",
				"aria-valuenow": String(value),
			},
		})
		.setText(`${value}%`);
}
