// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import { type Dictionary, emptyDictionary } from "../src/domain/Model";
import { renderCreateDialog } from "../src/ui/CreateDialog";
import { renderGenerator } from "../src/ui/Generate";
import { fakeContext } from "./helpers/context";
import { AbstractInputSuggest, TFolder } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const folder = (path: string) => Object.assign(new TFolder(), { path });
const app = {
	vault: {
		getAllLoadedFiles: () => [
			folder("/"),
			folder("Work/Plans"),
			folder("Archive"),
			folder(".trash"),
			folder("Work/.hidden"),
			{ path: "Work/a.md" },
		],
	},
};
const dictionary: Dictionary = {
	...emptyDictionary(),
	objects: [{ id: "p", name: "Project", marker: { key: "type", value: "p" }, properties: [] }],
};

type Suggest = AbstractInputSuggest & {
	getSuggestions(query: string): string[];
	selectSuggestion(value: string): void;
};
const last = () => AbstractInputSuggest.last as Suggest;

describe("folder suggester", () => {
	const pages = [
		[
			"Create note",
			"Folder",
			(page: ReturnType<typeof fakeContext>) =>
				renderCreateDialog(page.element, app as never, dictionary, page.context),
		],
		[
			"Documentation",
			"Documentation folder",
			(page: ReturnType<typeof fakeContext>) =>
				renderGenerator(page.element, app as never, "plugins/unitie", dictionary, page.context),
		],
	] as const;

	it.each(pages)(
		"suggests vault folders on %s, without dot folders, and closes on leaving",
		(_, label, render) => {
			const page = fakeContext(dictionary);
			render(page);
			const input = page.root.field(label);
			expect(last().input).toBe(input);
			expect(last().getSuggestions("")).toEqual(["/", "Archive", "Work/Plans"]);
			expect(last().getSuggestions("plan")).toEqual(["Work/Plans"]);
			const typed = vi.fn();
			input.addEventListener("input", typed);
			last().selectSuggestion("Archive");
			expect(input.value).toBe("Archive");
			expect(typed).toHaveBeenCalled();
			expect(last().closed).toBe(true);
			last().closed = false;
			page.leave();
			expect(last().closed).toBe(true);
		},
	);
});
