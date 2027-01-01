// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import { renderDictionary } from "../src/ui/Dictionary";
import { renderObjectsPage } from "../src/ui/ObjectsPage";
import type { PageContext, PageMemory } from "../src/ui/routes";
import { fakeContext } from "./helpers/context";
import type { ElementStub } from "./helpers/dom";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const cases = [
	{
		name: "New property",
		render: renderDictionary as (c: HTMLElement, p: PageContext) => void,
		field: "Property key",
		submit: "Add property",
	},
	{ name: "New object", render: renderObjectsPage, field: "Object name", submit: "Create object" },
];

describe.each(cases)("$name form", ({ name, render, field, submit }) => {
	function open(memory: PageMemory = {}) {
		const page = fakeContext(emptyDictionary(), memory);
		render(page.element, page.context);
		const form = (): ElementStub =>
			page.root
				.all()
				.find((element) => element.tag === "form" && element.texts().includes(submit))!;
		const holder = (): ElementStub => (name === "New object" ? form().parentElement! : form());
		const type = (value: string) => {
			page.root.field(field).value = value;
			page.root.field(field).fire("input");
		};
		return { ...page, form, holder, type };
	}

	it("closes on Cancel, empties and refocuses the header button", () => {
		const memory: PageMemory = {};
		const page = open(memory);
		page.run(name);
		page.type("draft");
		page.form().button("Cancel").fire("click");
		expect(page.holder().hidden).toBe(true);
		expect(page.header.button(name).focused).toBe(true);
		expect(page.root.field(field).value).toBe("");
		expect(open(memory).holder().hidden).toBe(true);
	});

	it("reopens with what was typed after leaving, writing nothing", () => {
		const memory: PageMemory = {};
		const first = open(memory);
		first.run(name);
		first.type("draft");
		const back = open(memory);
		expect(back.holder().hidden).toBe(false);
		expect(back.root.field(field).value).toBe("draft");
		expect(back.save).not.toHaveBeenCalled();
	});
});
