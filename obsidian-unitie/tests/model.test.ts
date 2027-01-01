// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { exportPackage } from "../src/domain/Export";
import { parsePackage } from "../src/domain/Import";
import { parseDictionary } from "../src/domain/Model";
import { invalid } from "./fixtures/invalid";
import { work } from "./fixtures/work";
import { at } from "./helpers/must";

describe("Unitie snapshot payload", () => {
	it("preserves the configured dictionary across a JSON round trip", () => {
		expect(parseDictionary(JSON.parse(JSON.stringify(work)))).toEqual(work);
	});

	it("accepts an icon editor", () => {
		const dictionary = {
			...work,
			properties: [
				{ id: "icon", key: "icon", label: "Icon", storage: "text", editor: "icon", options: [] },
				...work.properties,
			],
		};
		expect(at(parseDictionary(dictionary).properties, 0).editor).toBe("icon");
	});

	it("rejects a broken property reference", () => {
		expect(() => parseDictionary(invalid)).toThrow("Invalid Unitie property reference");
	});

	it("preserves the local icon folder and rejects a non-string value", () => {
		const configured = { ...work, iconFolder: "Icons" };
		expect(parseDictionary(JSON.parse(JSON.stringify(configured)))).toEqual(configured);
		expect(() => parseDictionary({ ...work, iconFolder: 42 })).toThrow(
			"Invalid Unitie icon folder.",
		);
	});

	it("preserves optional presentation settings and rejects unknown formats", () => {
		const configured = {
			...work,
			properties: work.properties.map((property, index) =>
				index === 0
					? { ...property, presentation: { dateFormat: "iso", visibility: "hide-empty" } }
					: property,
			),
		};
		expect(parseDictionary(JSON.parse(JSON.stringify(configured)))).toEqual(configured);
		expect(() =>
			parseDictionary({
				...configured,
				properties: [
					{ ...configured.properties[0], presentation: { dateFormat: "made-up" } },
					...configured.properties.slice(1),
				],
			}),
		).toThrow("Invalid Unitie property presentation");
	});

	it("accepts Bases display settings and rejects unknown styles and views", () => {
		const withBases = (bases: unknown) => ({
			...work,
			properties: work.properties.map((property, index) =>
				index === 0 ? { ...property, presentation: { bases } } : property,
			),
		});
		const valid = withBases({ style: "dot", hiddenIn: ["cards", "list"] });
		expect(parseDictionary(JSON.parse(JSON.stringify(valid)))).toEqual(valid);
		for (const bases of [
			{ style: "neon" },
			{ hiddenIn: ["kanban"] },
			{ hiddenIn: "table" },
			null,
		]) {
			expect(() => parseDictionary(withBases(bases))).toThrow(
				"Invalid Unitie property presentation",
			);
		}
	});

	it("round-trips presentation settings through Unitie packages", () => {
		const configured = {
			...work,
			properties: work.properties.map((property, index) =>
				index === 0
					? {
							...property,
							presentation: { dateFormat: "iso" as const, visibility: "hidden" as const },
						}
					: property,
			),
		};
		expect(at(parsePackage(exportPackage(configured)).properties, 0).presentation).toEqual(
			at(configured.properties, 0).presentation,
		);
	});
});
