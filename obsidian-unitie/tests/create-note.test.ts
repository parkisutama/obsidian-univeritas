// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({ normalizePath: (path: string) => path }));

import { createNote } from "../src/platform/CreateNote";

function fakeVault(existing: string[] = []) {
	const paths = new Set(existing);
	const createFolder = vi.fn(async (path: string) => {
		paths.add(path);
	});
	const create = vi.fn(async (path: string) => {
		const parent = path.slice(0, path.lastIndexOf("/"));
		if (parent && !paths.has(parent)) throw new Error("ENOENT");
		return { path };
	});
	return {
		adapter: { exists: vi.fn(async (path: string) => paths.has(path)) },
		createFolder,
		create,
	};
}

describe("createNote", () => {
	it("creates missing parent folders before the note", async () => {
		const vault = fakeVault(["Work"]);

		await createNote(vault as never, "Work/2027/Q1/Plan", "body");

		expect(vault.createFolder.mock.calls).toEqual([["Work/2027"], ["Work/2027/Q1"]]);
		expect(vault.create).toHaveBeenCalledWith("Work/2027/Q1/Plan.md", "body");
	});

	it("creates no folder when the note already exists", async () => {
		const vault = fakeVault(["Work/Plan.md"]);

		await expect(createNote(vault as never, "Work/Plan", "body")).rejects.toThrow(/already exists/);
		expect(vault.createFolder).not.toHaveBeenCalled();
	});
});
