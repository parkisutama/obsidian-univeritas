// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import type { StorageType } from "../src/domain/Model";
import { summarizeNoteValues } from "../src/domain/NoteValues";

const summarize = (storage: StorageType, ...held: unknown[]) =>
	summarizeNoteValues(
		storage,
		"Key",
		held.map((value) => ({ key: value })),
	);
const counts = (values: readonly { value: string; notes: number }[]) =>
	values.map(({ value, notes }) => [value, notes]);

describe("summarizeNoteValues", () => {
	it("counts the notes holding each text value, most used first, and the empty ones", () => {
		const result = summarize("text", "b", "a", "b", "", null, "  ", 3, ["x", "y"]);
		expect(result).toMatchObject({ noteCount: 8, empty: 3, kind: "values" });
		expect(result.kind === "values" && counts(result.values)).toEqual([
			["b", 2],
			["a", 1],
		]);
		expect(counts(result.mismatched)).toEqual([
			["3", 1],
			["x, y", 1],
		]);
	});

	it.each(["list", "tags"] as const)("counts each %s item once per note", (storage) => {
		const result = summarize(storage, ["a", "a", "b", ""], ["a", 2], [], "c", { n: 1 });
		expect(result.empty).toBe(1);
		expect(result.kind === "values" && counts(result.values)).toEqual([
			["a", 2],
			["b", 1],
		]);
		expect(counts(result.mismatched)).toEqual([
			['{"n":1}', 1],
			["2", 1],
			["c", 1],
		]);
	});

	it("gives the range of numbers, excluding what is not a number", () => {
		expect(summarize("number", 5, -1.5, 5, "7", Infinity, null)).toMatchObject({
			kind: "number",
			smallest: -1.5,
			largest: 5,
			distinct: 2,
			notes: 3,
			empty: 1,
			mismatched: [
				{ value: "7", notes: 1 },
				{ value: "Infinity", notes: 1 },
			],
		});
		expect(summarize("number", "x")).toMatchObject({
			smallest: undefined,
			largest: undefined,
			distinct: 0,
			notes: 0,
		});
	});

	it("gives the range of dates and notes per year", () => {
		const result = summarize(
			"date",
			"2027-03-01",
			"2025-12-31",
			"2027-01-01",
			"soon",
			"2027-99-99",
			"2027-01-01T10:00",
		);
		expect(result).toMatchObject({
			kind: "dates",
			earliest: "2025-12-31",
			latest: "2027-03-01",
			years: [
				{ year: "2025", notes: 1 },
				{ year: "2027", notes: 2 },
			],
		});
		expect(result.mismatched.map(({ value }) => value).sort()).toEqual([
			"2027-01-01T10:00",
			"2027-99-99",
			"soon",
		]);
	});

	it("orders date-times by the moment, not the text", () => {
		expect(
			summarize("datetime", "2027-01-01T09:00:00+07:00", "2027-01-01T03:00:00Z", "2027-01-01"),
		).toMatchObject({
			earliest: "2027-01-01T09:00:00+07:00",
			latest: "2027-01-01T03:00:00Z",
			mismatched: [{ value: "2027-01-01", notes: 1 }],
		});
	});

	it("rejects dates that do not exist", () => {
		const result = summarize("date", "2027-02-30", "2027-02-29", "2028-02-29", "2027-04-31");
		expect(result).toMatchObject({ earliest: "2028-02-29", latest: "2028-02-29" });
		expect(result.mismatched).toHaveLength(3);
		expect(summarize("datetime", "2027-02-30T10:00").mismatched).toHaveLength(1);
	});

	it("accepts a space between the date and the time", () => {
		expect(summarize("datetime", "2027-01-02 09:00", "2027-01-01 23:59:30")).toMatchObject({
			earliest: "2027-01-01 23:59:30",
			latest: "2027-01-02 09:00",
			mismatched: [],
		});
	});

	it("counts checked and unchecked notes", () => {
		expect(summarize("checkbox", true, false, true, "yes", null)).toMatchObject({
			kind: "checkbox",
			checked: 2,
			unchecked: 1,
			empty: 1,
			mismatched: [{ value: "yes", notes: 1 }],
		});
	});

	it("finds the key ignoring case and skips notes without it", () => {
		expect(summarizeNoteValues("text", "Status", [{ status: "a" }, { other: 1 }])).toMatchObject({
			noteCount: 1,
		});
	});
});
