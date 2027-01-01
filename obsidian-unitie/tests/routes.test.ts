// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { crumbsOf, linkTo, type Route, routeKey, sectionOf, titleOf } from "../src/ui/routes";

const d: Dictionary = {
	...emptyDictionary(),
	properties: [
		{
			id: "s",
			key: "status",
			label: "Status",
			storage: "text",
			editor: "select",
			options: [
				{ id: "h", value: "hold", label: "On hold" },
				{ id: "n", value: "next" },
			],
		},
	],
	objects: [
		{
			id: "p",
			name: "Project",
			marker: { key: "type", value: "project" },
			properties: [{ ref: "s" }],
		},
	],
};
const object: Route = { page: "object", id: "p" };
const value: Route = { page: "value", propertyId: "s", optionId: "h", from: object };
const labels = (route: Route) => crumbsOf(route, d).map((crumb) => crumb.label);

describe("routes", () => {
	it("lead back through the object a value was opened from", () => {
		expect(labels(value)).toEqual(["Objects", "Project", "Status"]);
		expect(crumbsOf(value, d).map((crumb) => crumb.route)).toEqual([
			{ page: "objects" },
			object,
			{ page: "property", id: "s", from: object },
		]);
		expect(titleOf(value, d)).toBe("On hold");
		expect(sectionOf(value)).toBe("objects");
	});

	it("lead back through Properties otherwise", () => {
		const direct: Route = { page: "value", propertyId: "s", optionId: "n" };
		expect(labels(direct)).toEqual(["Properties", "Status"]);
		expect(titleOf(direct, d)).toBe("next");
		expect(sectionOf(direct)).toBe("properties");
		expect(labels({ page: "property", id: "s" })).toEqual(["Properties"]);
		expect(labels(object)).toEqual(["Objects"]);
		expect(labels({ page: "objects" })).toEqual([]);
	});

	it("name unknown ids Not found and keep a way back", () => {
		expect(titleOf({ page: "property", id: "gone" }, d)).toBe("Not found");
		expect(labels({ page: "property", id: "gone" })).toEqual(["Properties"]);
		expect(titleOf({ page: "object", id: "gone" }, d)).toBe("Not found");
		expect(titleOf({ page: "value", propertyId: "s", optionId: "gone" }, d)).toBe("Not found");
		expect(labels({ page: "value", propertyId: "gone", optionId: "h" })).toEqual(["Properties"]);
		expect(labels({ page: "property", id: "s", from: { page: "object", id: "gone" } })).toEqual([
			"Objects",
		]);
	});

	it("title the Note standard and the fixed pages", () => {
		expect(titleOf({ page: "standard" }, d)).toBe("Note standard");
		expect(labels({ page: "standard" })).toEqual([]);
		expect(sectionOf({ page: "standard" })).toBe("standard");
		const property: Route = { page: "property", id: "s", from: { page: "standard" } };
		expect(labels(property)).toEqual(["Note standard"]);
		expect(sectionOf(property)).toBe("standard");
		const deeper: Route = {
			page: "value",
			propertyId: "s",
			optionId: "h",
			from: { page: "standard" },
		};
		expect(labels(deeper)).toEqual(["Note standard", "Status"]);
		expect(sectionOf(deeper)).toBe("standard");
		expect(titleOf({ page: "quality" }, d)).toBe("Data quality");
		expect(titleOf({ page: "docs" }, d)).toBe("Docs");
	});

	it("lead back through the property an object was opened from by Used by", () => {
		const property: Route = { page: "property", id: "s" };
		const opened: Route = { page: "object", id: "p", from: property };
		expect(labels(opened)).toEqual(["Properties", "Status"]);
		expect(sectionOf(opened)).toBe("properties");
		expect(labels({ page: "standard", from: value })).toEqual([
			"Objects",
			"Project",
			"Status",
			"On hold",
		]);
		expect(routeKey(opened)).toBe(routeKey(object));
	});

	it("go back to a page already in the trail instead of stacking it again", () => {
		const property: Route = { page: "property", id: "s", from: object };
		expect(linkTo(property, { page: "object", id: "p" }, d)).toBe(object);
		expect(linkTo(property, { page: "standard" }, d)).toEqual({ page: "standard", from: property });
	});

	it("title an unmanaged property by its key, under Properties", () => {
		const route: Route = { page: "vaultProperty", key: "Rating" };
		expect(titleOf(route, d)).toBe("Rating");
		expect(labels(route)).toEqual(["Properties"]);
		expect(sectionOf(route)).toBe("properties");
		expect(routeKey(route)).toBe(routeKey({ page: "vaultProperty", key: "rating" }));
		expect(routeKey(route)).not.toBe(routeKey({ page: "vaultProperty", key: "mood" }));
	});

	it("key a page the same whatever it was opened from", () => {
		expect(routeKey(value)).toBe(routeKey({ page: "value", propertyId: "s", optionId: "h" }));
		expect(routeKey(value)).not.toBe(routeKey({ page: "property", id: "s" }));
		expect(routeKey({ page: "object", id: "p" })).not.toBe(routeKey({ page: "standard" }));
	});
});
