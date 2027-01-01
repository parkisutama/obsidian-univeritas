// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { matchesType } from "./Audit";
import type { StorageType } from "./Model";

export interface ValueCount {
	readonly value: string;
	/** How many notes hold it. */
	readonly notes: number;
}

type Summary =
	| { readonly kind: "values"; readonly values: readonly ValueCount[] }
	| {
			readonly kind: "number";
			readonly smallest?: number;
			readonly largest?: number;
			readonly distinct: number;
			readonly notes: number;
	  }
	| {
			readonly kind: "dates";
			readonly earliest?: string;
			readonly latest?: string;
			readonly years: readonly { readonly year: string; readonly notes: number }[];
	  }
	| { readonly kind: "checkbox"; readonly checked: number; readonly unchecked: number };

export type NoteValues = Summary & {
	/** Notes that have the key. */
	readonly noteCount: number;
	/** Of those, notes where it holds nothing. */
	readonly empty: number;
	/** Values left out of the summary; most used first. */
	readonly mismatched: readonly ValueCount[];
};

const fold = (key: string): string => key.normalize("NFC").toLocaleLowerCase();

function blank(value: unknown): boolean {
	return (
		value === undefined ||
		value === null ||
		(typeof value === "string" && !value.trim()) ||
		(Array.isArray(value) && value.every(blank))
	);
}

/** Date.parse alone turns 30 February into March, so the day must survive the round trip. */
function isDate(text: string, time: boolean): boolean {
	const parts = (time ? /^(\d{4})-(\d\d)-(\d\d)[T ]\d\d:\d\d/ : /^(\d{4})-(\d\d)-(\d\d)$/).exec(
		text,
	);
	if (!parts || Number.isNaN(Date.parse(text))) return false;
	const day = `${parts[1]}-${parts[2]}-${parts[3]}`;
	const parsed = new Date(`${day}T00:00:00Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(day);
}

function matches(storage: StorageType, value: unknown): boolean {
	if (storage === "list" || storage === "tags") return matchesType({ storage }, [value]);
	if (!matchesType({ storage }, value)) return false;
	// Any string passes as a date in the audit, but a range needs a real one.
	return (
		(storage !== "date" && storage !== "datetime") ||
		isDate(value as string, storage === "datetime")
	);
}

function display(value: unknown): string {
	if (Array.isArray(value)) return value.map(display).join(", ");
	return typeof value === "object" && value !== null
		? JSON.stringify(value)
		: String(value).normalize("NFC");
}

function counted(notes: readonly (readonly string[])[]): ValueCount[] {
	const counts = new Map<string, number>();
	for (const values of notes) {
		for (const value of new Set(values)) counts.set(value, (counts.get(value) ?? 0) + 1);
	}
	return [...counts]
		.map(([value, total]) => ({ value, notes: total }))
		.sort((a, b) => b.notes - a.notes || a.value.localeCompare(b.value));
}

function summary(storage: StorageType, notes: readonly (readonly unknown[])[]): Summary {
	const values = notes.flat();
	switch (storage) {
		case "number": {
			const numbers = values as number[];
			// Not Math.min(...numbers): a large vault would overflow the argument list.
			const sorted = [...numbers].sort((a, b) => a - b);
			return {
				kind: "number",
				smallest: sorted[0],
				largest: sorted.at(-1),
				distinct: new Set(numbers).size,
				notes: notes.length,
			};
		}
		case "date":
		case "datetime": {
			const dates = [...(values as string[])].sort((a, b) => Date.parse(a) - Date.parse(b));
			const years = counted(notes.map((held) => held.map((value) => (value as string).slice(0, 4))))
				.map(({ value, notes: total }) => ({ year: value, notes: total }))
				.sort((a, b) => a.year.localeCompare(b.year));
			return { kind: "dates", earliest: dates[0], latest: dates.at(-1), years };
		}
		case "checkbox":
			return {
				kind: "checkbox",
				checked: values.filter((value) => value === true).length,
				unchecked: values.filter((value) => value === false).length,
			};
		default:
			return { kind: "values", values: counted(notes.map((held) => held.map(display))) };
	}
}

/** What notes hold under a key, read as the given type. */
export function summarizeNoteValues(
	storage: StorageType,
	key: string,
	frontmatters: readonly Record<string, unknown>[],
): NoteValues {
	const wanted = fold(key);
	const many = storage === "list" || storage === "tags";
	const matching: unknown[][] = [];
	const mismatched: string[][] = [];
	let noteCount = 0;
	let empty = 0;
	for (const frontmatter of frontmatters) {
		const held = Object.entries(frontmatter)
			.filter(([name]) => fold(name) === wanted)
			.map(([, value]) => value);
		if (!held.length) continue;
		noteCount++;
		if (held.every(blank)) {
			empty++;
			continue;
		}
		const items = held
			.flatMap((value) =>
				many && Array.isArray(value)
					? value.map((item) => ({ item, fits: matches(storage, item) }))
					: // A scalar where a list belongs does not match, whatever it holds.
						[{ item: value, fits: !many && matches(storage, value) }],
			)
			.filter(({ item }) => !blank(item));
		const fitting = items.filter(({ fits }) => fits).map(({ item }) => item);
		const wrong = items.filter(({ fits }) => !fits).map(({ item }) => display(item));
		if (fitting.length) matching.push(fitting);
		if (wrong.length) mismatched.push(wrong);
	}
	return { ...summary(storage, matching), noteCount, empty, mismatched: counted(mismatched) };
}
