// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { formatDateValue, progressValue } from "../src/domain/Presentation";
import {
	isPresentationEmpty,
	readNativeValue,
	renderPropertyPresentation,
} from "../src/ui/PropertyPresentation";
import { ElementStub } from "./helpers/dom";

describe("property presentation", () => {
	it("recognizes valid, empty, invalid and out-of-range progress without changing values", () => {
		expect([progressValue(0), progressValue(50), progressValue(100)]).toEqual([
			{ kind: "valid", value: 0 },
			{ kind: "valid", value: 50 },
			{ kind: "valid", value: 100 },
		]);
		expect(progressValue("")).toEqual({ kind: "empty" });
		expect(progressValue("nope")).toEqual({ kind: "invalid", raw: "nope" });
		expect(progressValue(120)).toEqual({ kind: "out-of-range", value: 120 });
	});

	it("formats date-only values in UTC and keeps native values for invalid input", () => {
		expect(formatDateValue("2025-01-01", "long", false, "en-US", "Pacific/Honolulu")).toContain(
			"January 1, 2025",
		);
		expect(formatDateValue("2025-02-30", "long", false)).toBeUndefined();
		expect(formatDateValue("2025-01-01T12:30:00Z", "iso", true)).toBe("2025-01-01T12:30:00Z");
		expect(formatDateValue("bad", "medium", true)).toBeUndefined();
	});

	it("treats zero and false as filled and reads native checkbox state", () => {
		expect(isPresentationEmpty(0)).toBe(false);
		expect(isPresentationEmpty(false)).toBe(false);
		expect(isPresentationEmpty([])).toBe(true);
		const row = new ElementStub("div") as unknown as HTMLElement;
		const value = (row as unknown as ElementStub).createDiv({ cls: "metadata-property-value" });
		value.createEl("input", { attr: { type: "checkbox" } }).checked = false;
		expect(readNativeValue(row)).toBe(false);
	});

	it("hides only empty values when hide-empty is selected", () => {
		const property = {
			id: "enabled",
			key: "enabled",
			label: "Enabled",
			storage: "checkbox" as const,
			editor: "checkbox" as const,
			options: [],
			presentation: { visibility: "hide-empty" as const },
		};
		const row = new ElementStub();
		renderPropertyPresentation(row as unknown as HTMLElement, property, false, false);
		expect(row.classes).not.toContain("unitie-property-empty-hidden");
		renderPropertyPresentation(row as unknown as HTMLElement, property, "", false);
		expect(row.classes).toContain("unitie-property-empty-hidden");
	});

	it("renders accessible progress and reveals hidden properties without touching editor children", () => {
		const row = new ElementStub("div", "");
		const value = row.createDiv({ cls: "metadata-property-value" });
		const input = value.createEl("input", { attr: { type: "number" }, value: "50" });
		const property = {
			id: "progress",
			key: "Progress",
			label: "Progress",
			storage: "number" as const,
			editor: "progress" as const,
			options: [],
			presentation: { visibility: "hidden" as const },
		};
		renderPropertyPresentation(
			row as unknown as HTMLElement,
			property,
			readNativeValue(row as unknown as HTMLElement),
			false,
		);
		expect(row.classes).toContain("unitie-property-hidden");
		renderPropertyPresentation(row as unknown as HTMLElement, property, 50, true);
		const progress = row.all().find((element) => element.tag === "progress");
		expect(progress?.attrs["aria-label"]).toBe("Progress: 50 of 100");
		expect(progress?.attrs.value).toBe("50");
		expect(value.children).toEqual([input]);
	});
});
