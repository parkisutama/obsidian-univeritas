// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { exportPackage } from "../src/domain/Export";
import { mergePackage, parsePackage } from "../src/domain/Import";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderExchange } from "../src/ui/Exchange";
import { ElementStub } from "./helpers/dom";
import { at } from "./helpers/must";

const local: Dictionary = {
	...emptyDictionary(),
	properties: [
		{ id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
	],
};
const incoming: Dictionary = {
	...local,
	properties: [{ ...at(local.properties, 0), label: "State" }],
};

function render() {
	const root = new ElementStub();
	const commit = vi.fn(
		async (_base: unknown, payload: Dictionary) => ({ revision: "2", payload }) as never,
	);
	renderExchange(
		root as unknown as HTMLElement,
		{ revision: "1", payload: local } as never,
		commit,
	);
	const section = (title: string) =>
		root.all().find((element) => element.tag === "section" && element.children[0]?.text === title)!;
	const review = (text: string) => {
		section("Import").field("Unitie package JSON").value = text;
		section("Import").button("Review import").fire("click");
	};
	return { root, commit, section, review };
}

describe("package page", () => {
	it("has an Export and an Import section, with each control under its own", () => {
		const { root, section } = render();
		expect(
			root
				.all()
				.filter((element) => element.tag === "h3")
				.map((element) => element.text),
		).toEqual(["Export", "Import"]);
		const exported = section("Export").all();
		expect(
			exported.filter((element) => element.tag === "button").map((element) => element.text),
		).toEqual(["Export package", "Copy"]);
		expect(exported.some((element) => element.tag === "select")).toBe(true);
		expect(section("Import").field("Unitie package JSON").rows).toBe(8);
		expect(
			root
				.all()
				.find((element) => element.classes.includes("unitie-inline-form"))!
				.button("Export package"),
		).toBeDefined();
		expect(section("Import").button("Review import")).toBeDefined();
		expect(root.all().some((element) => element.classes.includes("mod-cta"))).toBe(false);
	});

	const exported = (section: ReturnType<typeof render>["section"]) =>
		section("Export").field("Exported package");

	it("writes the export to its own read-only box, leaving the import box alone", () => {
		const { section } = render();
		section("Import").field("Unitie package JSON").value = "pasted";
		section("Export").button("Export package").fire("click");
		expect(exported(section).value).toBe(exportPackage(local));
		expect(exported(section).readOnly).toBe(true);
		expect(section("Import").field("Unitie package JSON").value).toBe("pasted");
	});

	it("copies the exported package and says so", async () => {
		const writeText = vi.fn(async () => {});
		vi.stubGlobal("navigator", { clipboard: { writeText } });
		const { root, section } = render();
		section("Export").button("Export package").fire("click");
		section("Export").button("Copy").fire("click");
		await vi.waitFor(() => expect(root.texts()).toContain("Copied."));
		expect(writeText).toHaveBeenCalledWith(exportPackage(local));
		writeText.mockRejectedValueOnce(new Error("Denied."));
		section("Export").button("Copy").fire("click");
		await vi.waitFor(() => expect(root.texts()).toContain("Denied."));
		vi.unstubAllGlobals();
	});

	it("clears messages and the stale export when the input changes", () => {
		const { root, section, review } = render();
		section("Export").button("Export package").fire("click");
		section("Export")
			.all()
			.find((element) => element.tag === "select")!
			.fire("change");
		expect(exported(section).parentElement!.parentElement!.hidden).toBe(true);
		review("not json");
		const messages = () =>
			root.all().filter((element) => element.attrs.role === "status" && element.text);
		expect(messages()).toHaveLength(1);
		section("Import").field("Unitie package JSON").fire("input");
		expect(messages()).toHaveLength(0);
	});

	it("puts Apply and Cancel above the previews, applying the chosen definition", async () => {
		const { root, commit, section, review } = render();
		review(exportPackage(incoming));
		const order = section("Import")
			.all()
			.map((element) => element.text);
		expect(order.indexOf("Apply package")).toBeGreaterThan(-1);
		expect(order.indexOf("Cancel import")).toBeLessThan(order.indexOf("Current dictionary"));
		const choice = section("Import").field("Property status");
		choice.value = "incoming";
		choice.fire("change");
		section("Import").button("Apply package").fire("click");
		await vi.waitFor(() => expect(root.texts()).toContain("Import complete."));
		expect(at(at(commit.mock.calls, 0)[1].properties, 0).label).toBe("State");
	});

	it("puts Apply package and Cancel import in one button row, Apply first and prominent", () => {
		const { section, review } = render();
		review(exportPackage(incoming));
		const row = section("Import").button("Apply package").parentElement!;
		expect(row.classes).toContain("unitie-buttons");
		expect(row.children.map((child) => child.text)).toEqual(["Apply package", "Cancel import"]);
		expect(at(row.children, 0).classes).toContain("mod-cta");
	});

	it("drops the review on Cancel import", () => {
		const { root, section, review } = render();
		review(exportPackage(incoming));
		section("Import").button("Cancel import").fire("click");
		expect(root.texts()).not.toContain("Apply package");
	});
});

describe("export after an import", () => {
	it("is cleared, since it no longer matches the dictionary", async () => {
		const { root, section, review } = render();
		section("Export").button("Export package").fire("click");
		const box = section("Export").field("Exported package");
		review(exportPackage(incoming));
		section("Import").button("Apply package").fire("click");
		await vi.waitFor(() => expect(root.texts()).toContain("Import complete."));
		expect(box.value).toBe("");
		expect(box.parentElement!.parentElement!.hidden).toBe(true);
	});
});

describe("icon folder in packages", () => {
	const localWithIcons: Dictionary = { ...local, iconFolder: "Icons" };

	it("never exports the local icon folder", () => {
		const text = exportPackage(localWithIcons);
		expect(JSON.parse(text)).not.toHaveProperty("iconFolder");
		expect(text).not.toContain("iconFolder");
	});

	it("drops an imported icon folder and keeps the receiver's own path", () => {
		const text = JSON.stringify({
			schemaVersion: 1,
			dictionary: { ...incoming, iconFolder: "Incoming" },
		});
		const parsed = parsePackage(text);
		expect(parsed).not.toHaveProperty("iconFolder");
		const { candidate } = mergePackage(localWithIcons, parsed, () => "incoming");
		expect(candidate.iconFolder).toBe("Icons");
	});
});
