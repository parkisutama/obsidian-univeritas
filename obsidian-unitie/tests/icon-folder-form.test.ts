// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import type { IconReport } from "../src/platform/IconFolder";
import { renderIconFolderForm, validateIconFolder } from "../src/ui/IconFolderForm";
import { fakeContext } from "./helpers/context";
import { AbstractInputSuggest, TFolder } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const REPORT: IconReport = {
	icons: Array.from({ length: 12 }, (_, index) => `unitie-${index + 1}`),
	skipped: [{ path: "Icons/Bad.svg", reason: "The SVG has nothing to draw." }],
};

const folder = (path: string) => Object.assign(new TFolder(), { path });
const app = {
	vault: {
		getAllLoadedFiles: () => [
			folder("/"),
			folder("Icons"),
			folder("Icons/Sub"),
			folder("Icons/.hidden"),
			{ path: "Icons/a.svg" },
		],
	},
};

function render(payload: Dictionary = emptyDictionary(), report: IconReport = REPORT) {
	const icons = vi.fn(() => report);
	const page = fakeContext(payload, {}, icons, { app: app as never });
	renderIconFolderForm(page.element, page.context);
	const form = () => page.root.all().find((element) => element.tag === "form")!;
	return { ...page, icons, form };
}

describe("icon folder form", () => {
	it("validates a vault-relative folder and accepts an empty value", () => {
		expect(validateIconFolder("")).toBeUndefined();
		expect(validateIconFolder("   ")).toBeUndefined();
		expect(validateIconFolder(" Icons ")).toBe("Icons");
		expect(validateIconFolder("Icons/")).toBe("Icons");
		expect(validateIconFolder("Icons/Sub")).toBe("Icons/Sub");
		for (const invalid of [
			"/Icons",
			"\\Icons",
			"C:\\Icons",
			"../Icons",
			"Icons/../Other",
			"Icons/./Other",
			".trash",
			"Icons/.hidden",
			"Icons//Sub",
		]) {
			expect(() => validateIconFolder(invalid)).toThrow(
				"Enter a relative folder inside the vault, without .. or dot folders.",
			);
		}
	});

	it("shows the saved folder, suggests vault folders, and lists the latest report", () => {
		const page = render({ ...emptyDictionary(), iconFolder: "Icons" });
		expect(page.root.all().find((element) => element.tag === "h3")?.text).toBe("Custom icons");
		const input = page.root.field("Icon folder");
		expect(input.value).toBe("Icons");
		const suggest = AbstractInputSuggest.last as AbstractInputSuggest & {
			getSuggestions(query: string): string[];
		};
		expect(suggest.input).toBe(input);
		expect(suggest.getSuggestions("")).toEqual(["Icons", "Icons/Sub"]);
		expect(page.root.texts()).toContain("12 icons added. 1 file skipped.");
		expect(page.root.texts()).toContain("Icons/Bad.svg: The SVG has nothing to draw.");
		page.leave();
		expect(suggest.closed).toBe(true);
	});

	it("saves a valid folder and shows the new report", async () => {
		let report: IconReport = { icons: [], skipped: [] };
		const icons = vi.fn(() => report);
		const page = fakeContext(emptyDictionary(), {}, icons, { app: app as never });
		renderIconFolderForm(page.element, page.context);
		page.root.field("Icon folder").value = "Icons/New";
		report = REPORT;
		page.root
			.all()
			.find((element) => element.tag === "form")!
			.fire("submit");
		await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
		expect(page.save).toHaveBeenCalledOnce();
		expect(page.payload().iconFolder).toBe("Icons/New");
		expect(page.root.texts()).toContain("12 icons added. 1 file skipped.");
		expect(page.root.texts()).toContain("Icons/Bad.svg: The SVG has nothing to draw.");
	});

	it("rejects an unsafe folder and keeps what was typed", async () => {
		const page = render();
		page.root.field("Icon folder").value = "../Icons";
		page.form().fire("submit");
		await vi.waitFor(() =>
			expect(page.root.texts()).toContain(
				"Enter a relative folder inside the vault, without .. or dot folders.",
			),
		);
		expect(page.save).not.toHaveBeenCalled();
		expect(page.root.field("Icon folder").value).toBe("../Icons");
	});

	it("accepts an empty folder and removes the stored path", async () => {
		const page = render({ ...emptyDictionary(), iconFolder: "Icons" });
		page.root.field("Icon folder").value = "";
		page.form().fire("submit");
		await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
		expect(page.save).toHaveBeenCalledOnce();
		expect("iconFolder" in page.payload()).toBe(false);
	});
});
