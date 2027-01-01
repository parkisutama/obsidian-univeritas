// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { BasesViewType, PropertyDateFormat, PropertyDefinition, ValueOption } from "./Model";
import { entries, optionFor, pickable } from "./Values";

/** What the dictionary says about one stored value, whatever surface shows it. */
export type PresentedValue =
	/** One entry per stored value, in stored order; undefined where the dictionary has no option. */
	| { readonly kind: "options"; readonly options: readonly (ValueOption | undefined)[] }
	| { readonly kind: "progress"; readonly result: ProgressValue }
	| { readonly kind: "date"; readonly text: string };

/** Pure: reads the value and the definition, never the vault. */
export function presentValue(
	property: PropertyDefinition,
	value: unknown,
): PresentedValue | undefined {
	if (property.editor === "progress") return { kind: "progress", result: progressValue(value) };
	if (property.storage === "date" || property.storage === "datetime") {
		const text = formatDateValue(
			value,
			property.presentation?.dateFormat,
			property.storage === "datetime",
		);
		return text ? { kind: "date", text } : undefined;
	}
	if (!pickable(property) || !property.options.length) return undefined;
	return {
		kind: "options",
		options: entries(property, value).map((entry) =>
			typeof entry === "string" || typeof entry === "number"
				? optionFor(property, String(entry))
				: undefined,
		),
	};
}

export function shownInBases(property: PropertyDefinition, view: BasesViewType): boolean {
	return !property.presentation?.bases?.hiddenIn?.includes(view);
}

export type ProgressValue =
	| { readonly kind: "empty" }
	| { readonly kind: "invalid"; readonly raw: string }
	| { readonly kind: "out-of-range"; readonly value: number }
	| { readonly kind: "valid"; readonly value: number };

export function progressValue(value: unknown): ProgressValue {
	if (value === null || value === undefined || value === "") return { kind: "empty" };
	const number =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim()
				? Number(value)
				: Number.NaN;
	if (!Number.isFinite(number)) return { kind: "invalid", raw: String(value) };
	if (number < 0 || number > 100) return { kind: "out-of-range", value: number };
	return { kind: "valid", value: number };
}

const formatters = new Map<string, Intl.DateTimeFormat>();

/** Creating a formatter costs far more than using one, and a table asks for the same one per cell. */
function formatter(
	locale: string | undefined,
	options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
	const key = JSON.stringify([locale, options]);
	const known = formatters.get(key) ?? new Intl.DateTimeFormat(locale, options);
	formatters.set(key, known);
	return known;
}

export function formatDateValue(
	value: unknown,
	format: PropertyDateFormat | undefined,
	datetime: boolean,
	locale?: string,
	timeZone?: string,
): string | undefined {
	if (!format || format === "native" || typeof value !== "string" || !value) return undefined;
	if (format === "iso") {
		if (datetime) {
			const parsed = new Date(value);
			return Number.isNaN(parsed.getTime()) ? undefined : value;
		}
		return /^\d{4}-\d{2}-\d{2}$/.test(value) && validDateOnly(value) ? value : undefined;
	}
	const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
	if (!datetime || dateOnly) {
		if (!dateOnly || !validDateOnly(value)) return undefined;
		const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
		const date = new Date(Date.UTC(year, month - 1, day, 12));
		return formatter(locale, { dateStyle: format, timeZone: "UTC" }).format(date);
	}
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return undefined;
	return formatter(locale, {
		dateStyle: format,
		...(datetime ? { timeStyle: "short" as const } : {}),
		...(timeZone ? { timeZone } : {}),
	}).format(date);
}

function validDateOnly(value: string): boolean {
	const [year = 0, month = 0, day = 0] = value.split("-").map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
	);
}
