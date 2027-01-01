// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { iconValue, renderIconPicker } from "../src/ui/IconPicker";
import { ElementStub } from "./helpers/dom";
import { must } from "./helpers/must";
import { FuzzySuggestModal } from "./helpers/obsidian";

const { getIcon } = vi.hoisted(() => ({ getIcon: vi.fn() }));
vi.mock("obsidian", async () => {
	const obsidian = await import("./helpers/obsidian");
	return { ...obsidian, getIcon: getIcon.mockImplementation(obsidian.getIcon) };
});

const app = {} as App;

function render(current = "") {
	const root = new ElementStub();
	const change = vi.fn();
	const picker = renderIconPicker(root as unknown as HTMLElement, app, current, change);
	const buttons = () => root.all().filter((element) => element.tag === "button");
	const choose = () => buttons()[0];
	const remove = () => root.button("Remove icon");
	const drawn = () =>
		must(choose())
			.all()
			.find((element) => element.dataset.icon)?.dataset.icon;
	return { root, change, picker, choose, remove, drawn };
}

describe("icon picker", () => {
	it("stores Obsidian icons without their prefix", () => {
		expect(iconValue("lucide-clock")).toBe("clock");
		expect(iconValue("custom-mark")).toBe("custom-mark");
	});

	it("keeps a prefix that is needed", () => {
		getIcon.mockReturnValueOnce(null);
		expect(iconValue("lucide-clock")).toBe("lucide-clock");
	});

	it("asks to choose when there is no icon", () => {
		const { choose, remove, picker } = render();
		expect(must(choose()).texts()).toEqual(["Choose icon"]);
		expect(remove().hidden).toBe(true);
		expect(picker.value).toBe("");
	});

	it("draws the chosen icon beside its id", () => {
		const { choose, drawn, remove } = render("lucide-flag");
		expect(must(choose()).texts()).toEqual(["flag"]);
		expect(drawn()).toBe("lucide-flag");
		expect(remove().hidden).toBe(false);
	});

	it("searches every icon and stores the chosen id as Obsidian names it", () => {
		const { choose, change, picker, drawn } = render();
		must(choose()).fire("click");
		const modal = FuzzySuggestModal.last!;
		expect(modal.app).toBe(app);
		expect(modal.getItems()).toEqual(["lucide-flag", "lucide-clock", "custom-mark"]);
		expect(modal.getItemText("lucide-flag")).toBe("flag");
		expect(modal.getItemText("custom-mark")).toBe("custom-mark");
		const suggestion = new ElementStub();
		modal.renderSuggestion({ item: "lucide-clock" }, suggestion);
		expect(suggestion.classes).toContain("unitie-icon-suggestion");
		expect(suggestion.all().some((element) => element.dataset.icon === "lucide-clock")).toBe(true);
		expect(suggestion.texts()).toContain("clock");
		modal.onChooseItem("lucide-clock");
		expect(picker.value).toBe("lucide-clock");
		expect(change).toHaveBeenCalledWith("lucide-clock");
		expect(drawn()).toBe("lucide-clock");
		expect(must(choose()).focused).toBe(true);
	});

	it("removes the icon and keeps focus on the picker", () => {
		const { remove, change, picker, choose } = render("flag");
		remove().fire("click");
		expect(picker.value).toBe("");
		expect(change).toHaveBeenCalledWith("");
		expect(must(choose()).texts()).toEqual(["Choose icon"]);
		expect(must(choose()).focused).toBe(true);
	});

	it("keeps an unknown id and shows it as text", () => {
		const { choose, picker } = render("no-such-icon");
		expect(must(choose()).texts()).toEqual(["no-such-icon"]);
		expect(picker.value).toBe("no-such-icon");
	});
});
