// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";

vi.mock("../src/platform/WriteDocs", () => ({
	writeDocumentation: vi.fn(async () => ({ written: ["a.md"], conflicts: [] })),
}));

vi.mock("obsidian", () => import("./helpers/obsidian"));

import { emptyDictionary } from "../src/domain/Model";
import { writeDocumentation } from "../src/platform/WriteDocs";
import { renderGenerator } from "../src/ui/Generate";
import { fakeContext } from "./helpers/context";

describe("documentation page", () => {
	it("generates from the header action, once at a time", async () => {
		const { root, element, context, actions, run } = fakeContext(emptyDictionary());
		renderGenerator(element, { vault: {} } as never, "plugins/unitie", emptyDictionary(), context);
		expect([...actions.keys()]).toEqual(["Generate"]);
		expect(root.all().some((child) => child.tag === "button")).toBe(false);
		run("Generate");
		run("Generate");
		await vi.waitFor(() => expect(root.texts()).toContain("Wrote 1 pages."));
		expect(writeDocumentation).toHaveBeenCalledOnce();
	});
});
