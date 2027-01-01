// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import type { PropertyDefinition } from "../src/domain/Model";
import { presentValue, shownInBases } from "../src/domain/Presentation";

type Option = PropertyDefinition["options"][number];

function prop(
	key: string,
	storage: PropertyDefinition["storage"],
	editor: PropertyDefinition["editor"],
	options: PropertyDefinition["options"] = [],
	presentation?: PropertyDefinition["presentation"],
): PropertyDefinition {
	return {
		id: key,
		key,
		label: key,
		storage,
		editor,
		options,
		...(presentation ? { presentation } : {}),
	};
}

function opt(value: string, color: string, archived?: boolean): Option {
	return { id: value, value, color, ...(archived ? { archived: true } : {}) };
}

function dateText(property: PropertyDefinition, value: unknown): string | undefined {
	const presented = presentValue(property, value);
	return presented?.kind === "date" ? presented.text : undefined;
}

describe("presentValue", () => {
	it("uses each property's own option for the same stored value", () => {
		const first = prop("first", "text", "select", [opt("shared", "#f00")]);
		const second = prop("second", "text", "select", [opt("shared", "#00f")]);
		expect(presentValue(first, "shared")).toEqual({
			kind: "options",
			options: [opt("shared", "#f00")],
		});
		expect(presentValue(second, "shared")).toEqual({
			kind: "options",
			options: [opt("shared", "#00f")],
		});
	});

	it("maps text, list, and tag values to options in stored order", () => {
		const text = prop("text", "text", "select", [opt("one", "#1"), opt("two", "#2")]);
		const list = prop("list", "list", "multi-select", [opt("one", "#1"), opt("two", "#2")]);
		const tags = prop("tags", "tags", "multi-select", [
			opt("alpha", "#a"),
			opt("#Beta", "#b"),
			opt("gamma", "#c"),
		]);
		expect(presentValue(text, "one")).toEqual({ kind: "options", options: [opt("one", "#1")] });
		expect(presentValue(list, ["two", "missing", "one"])).toEqual({
			kind: "options",
			options: [opt("two", "#2"), undefined, opt("one", "#1")],
		});
		expect(presentValue(tags, ["beta", "#ALPHA", "missing", "gamma"])).toEqual({
			kind: "options",
			options: [opt("#Beta", "#b"), opt("alpha", "#a"), undefined, opt("gamma", "#c")],
		});
		expect(presentValue(tags, "alpha, missing BETA")).toEqual({
			kind: "options",
			options: [opt("alpha", "#a"), undefined, opt("#Beta", "#b")],
		});
	});

	it("returns no options for empty or null values", () => {
		const text = prop("text", "text", "select", [opt("one", "#1")]);
		const tags = prop("tags", "tags", "multi-select", [opt("one", "#1")]);
		expect(presentValue(text, "")).toEqual({ kind: "options", options: [] });
		expect(presentValue(text, [])).toEqual({ kind: "options", options: [] });
		expect(presentValue(tags, null)).toEqual({ kind: "options", options: [] });
	});

	it("matches archived options", () => {
		const status = prop("status", "text", "select", [opt("old", "#888", true)]);
		expect(presentValue(status, "old")).toEqual({
			kind: "options",
			options: [opt("old", "#888", true)],
		});
	});

	it("leaves boolean and object entries undefined and accepts text arrays", () => {
		const text = prop("text", "text", "select", [opt("a", "#a"), opt("b", "#b")]);
		expect(presentValue(text, [true, { nested: "a" }, "b", "a"])).toEqual({
			kind: "options",
			options: [undefined, undefined, opt("b", "#b"), opt("a", "#a")],
		});
	});

	it("classifies progress values", () => {
		const progress = prop("progress", "number", "progress");
		expect(presentValue(progress, 0)).toEqual({
			kind: "progress",
			result: { kind: "valid", value: 0 },
		});
		expect(presentValue(progress, 50)).toEqual({
			kind: "progress",
			result: { kind: "valid", value: 50 },
		});
		expect(presentValue(progress, 100)).toEqual({
			kind: "progress",
			result: { kind: "valid", value: 100 },
		});
		expect(presentValue(progress, 120)).toEqual({
			kind: "progress",
			result: { kind: "out-of-range", value: 120 },
		});
		expect(presentValue(progress, "x")).toEqual({
			kind: "progress",
			result: { kind: "invalid", raw: "x" },
		});
		expect(presentValue(progress, null)).toEqual({ kind: "progress", result: { kind: "empty" } });
	});

	it("formats long dates on the same day and rejects invalid or native dates", () => {
		const long = prop("due", "date", "date", [], { dateFormat: "long" });
		const text = dateText(long, "2026-01-01");
		expect(text).toContain("2026");
		expect(text).toMatch(/(^|\D)0?1(\D|$)/);
		expect(dateText(long, "2026-02-30")).toBeUndefined();
		const native = prop("due", "date", "date", [], { dateFormat: "native" });
		expect(dateText(native, "2026-01-01")).toBeUndefined();
	});

	it("returns undefined for checkbox, plain number, and optionless properties", () => {
		const checkbox = prop("flag", "checkbox", "checkbox", [opt("true", "#0f0")]);
		const number = prop("count", "number", "number", [opt("1", "#00f")]);
		const optionless = prop("plain", "text", "select");
		expect(presentValue(checkbox, true)).toBeUndefined();
		expect(presentValue(number, 1)).toBeUndefined();
		expect(presentValue(optionless, "anything")).toBeUndefined();
	});
});

describe("shownInBases", () => {
	it("defaults to true in every view", () => {
		const plain = prop("plain", "text", "select");
		for (const view of ["table", "cards", "list"] as const)
			expect(shownInBases(plain, view)).toBe(true);
	});

	it("hides a property only in views named by hiddenIn", () => {
		const hidden = prop("hidden", "text", "select", [], { bases: { hiddenIn: ["cards"] } });
		expect(shownInBases(hidden, "table")).toBe(true);
		expect(shownInBases(hidden, "cards")).toBe(false);
		expect(shownInBases(hidden, "list")).toBe(true);
	});
});
