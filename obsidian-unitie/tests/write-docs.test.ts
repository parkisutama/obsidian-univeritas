// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Vault } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import type { DocumentationPage } from "../src/domain/Markdown";
import { writeDocumentation } from "../src/platform/WriteDocs";
import { TFile } from "./helpers/obsidian";

const PLUGIN = ".obsidian/plugins/unitie";
const MANIFEST = `${PLUGIN}/documentation.json`;

const page = (filename: string, markdown: string): DocumentationPage => ({ filename, markdown });
const index = page("Index.md", "# Index\n");
const status = page("Status.md", "# Status\n");

/** A vault in memory. Like Obsidian, it will not create a file without its parent folder. */
function fakeDocsVault() {
	const disk = new Map<string, string>();
	const folders = new Set<string>([PLUGIN]);
	const files = new Map<string, TFile>();
	const parentExists = (path: string) =>
		!path.includes("/") || folders.has(path.slice(0, path.lastIndexOf("/")));
	const adapter = {
		exists: vi.fn(async (path: string) => disk.has(path) || folders.has(path)),
		read: vi.fn(async (path: string) => disk.get(path) ?? ""),
		write: vi.fn(async (path: string, content: string) => {
			disk.set(path, content);
		}),
	};
	const add = (path: string, content: string) => {
		disk.set(path, content);
		files.set(path, Object.assign(new TFile(), { path, extension: "md" }));
	};
	const vault = {
		adapter,
		createFolder: vi.fn(async (path: string) => {
			folders.add(path);
		}),
		getAbstractFileByPath: (path: string) => files.get(path) ?? null,
		read: vi.fn(async (file: TFile) => disk.get(file.path) ?? ""),
		create: vi.fn(async (path: string, content: string) => {
			if (disk.has(path)) throw new Error("File already exists.");
			if (!parentExists(path)) throw new Error(`ENOENT: ${path}`);
			add(path, content);
		}),
		process: vi.fn(async (file: TFile, change: (current: string) => string) => {
			disk.set(file.path, change(disk.get(file.path) ?? ""));
		}),
	};
	const write = (pages: readonly DocumentationPage[], { folder = "Docs", copy = false } = {}) =>
		writeDocumentation(vault as unknown as Vault, PLUGIN, folder, pages, copy);
	return { vault, adapter, disk, folders, add, write };
}

const owned = (disk: Map<string, string>): string[] =>
	(JSON.parse(disk.get(MANIFEST) ?? "[]") as [string, string][]).map(([path]) => path);

describe("writing documentation", () => {
	it("creates each folder level and page, and records a hash of what it wrote", async () => {
		const { vault, disk, write } = fakeDocsVault();
		const result = await write([index, status], { folder: "Reference/Unitie" });
		const paths = ["Reference/Unitie/Index.md", "Reference/Unitie/Status.md"];
		expect(result).toEqual({ written: paths, conflicts: [] });
		expect(vault.createFolder.mock.calls.flat()).toEqual(["Reference", "Reference/Unitie"]);
		expect(paths.map((path) => disk.get(path))).toEqual([index.markdown, status.markdown]);
		expect(owned(disk)).toEqual(paths);
		for (const [, hash] of JSON.parse(disk.get(MANIFEST) ?? "[]") as [string, string][]) {
			expect(hash).toMatch(/^[a-f0-9]{64}$/);
		}
	});

	it("creates the same folder it writes to when the name has outer spaces", async () => {
		const { vault, write } = fakeDocsVault();
		const result = await write([index], { folder: " Docs " });
		expect(vault.createFolder.mock.calls.flat()).toEqual(["Docs"]);
		expect(result.written).toEqual(["Docs/Index.md"]);
	});

	it("updates a page it wrote before that nobody edited", async () => {
		const { vault, disk, write } = fakeDocsVault();
		await write([status]);
		const result = await write([page("Status.md", "# Status v2\n")]);
		expect(result).toEqual({ written: ["Docs/Status.md"], conflicts: [] });
		expect(disk.get("Docs/Status.md")).toBe("# Status v2\n");
		expect(vault.process).toHaveBeenCalledOnce();
		expect(vault.create).toHaveBeenCalledOnce();
		expect(vault.createFolder).toHaveBeenCalledOnce();

		// The manifest now holds the new hash, so a third run may replace it again.
		await write([page("Status.md", "# Status v3\n")]);
		expect(disk.get("Docs/Status.md")).toBe("# Status v3\n");
	});

	it("does not touch the file when the page is unchanged", async () => {
		const { vault, write } = fakeDocsVault();
		await write([status]);
		const result = await write([status]);
		expect(result).toEqual({ written: ["Docs/Status.md"], conflicts: [] });
		expect(vault.process).not.toHaveBeenCalled();
		expect(vault.create).toHaveBeenCalledOnce();
	});

	it("recreates a page that was deleted", async () => {
		const { vault, disk, write } = fakeDocsVault();
		await write([status]);
		disk.delete("Docs/Status.md");
		vault.getAbstractFileByPath = () => null;
		expect(await write([status])).toEqual({ written: ["Docs/Status.md"], conflicts: [] });
		expect(disk.get("Docs/Status.md")).toBe(status.markdown);
	});

	it("preserves an edited page and still writes the others", async () => {
		const { disk, write } = fakeDocsVault();
		await write([index, status]);
		disk.set("Docs/Status.md", "my notes\n");
		const result = await write([status, index]);
		expect(result).toEqual({ written: ["Docs/Index.md"], conflicts: ["Docs/Status.md"] });
		expect(disk.get("Docs/Status.md")).toBe("my notes\n");
		expect(disk.has("Docs/Status-copy-1.md")).toBe(false);
	});

	it("preserves a file it never wrote, even with identical content", async () => {
		const { vault, disk, add, folders, write } = fakeDocsVault();
		folders.add("Docs");
		add("Docs/Status.md", status.markdown);
		expect(await write([status])).toEqual({ written: [], conflicts: ["Docs/Status.md"] });
		expect(vault.process).not.toHaveBeenCalled();
		expect(disk.has(MANIFEST)).toBe(false);
	});

	it("writes a copy beside an edited page, under the first free number", async () => {
		const { disk, add, folders, write } = fakeDocsVault();
		folders.add("Docs");
		add("Docs/Status.md", "mine\n");
		add("Docs/Status-copy-1.md", "also mine\n");
		const result = await write([status], { copy: true });
		expect(result).toEqual({
			written: ["Docs/Status-copy-2.md"],
			conflicts: ["Docs/Status.md"],
		});
		expect(disk.get("Docs/Status.md")).toBe("mine\n");
		expect(disk.get("Docs/Status-copy-1.md")).toBe("also mine\n");
		expect(disk.get("Docs/Status-copy-2.md")).toBe(status.markdown);
		expect(owned(disk)).toEqual(["Docs/Status-copy-2.md"]);
	});

	it.each([false, true])("leaves a non-file in a page's place alone (copies: %s)", async (copy) => {
		const { vault, folders, write } = fakeDocsVault();
		folders.add("Docs").add("Docs/Status.md");
		expect(await write([status], { copy })).toEqual({
			written: [],
			conflicts: ["Docs/Status.md"],
		});
		expect(vault.create).not.toHaveBeenCalled();
	});

	it("aborts when a page changes between inspection and replacement", async () => {
		const { vault, disk, write } = fakeDocsVault();
		await write([status]);
		const manifest = disk.get(MANIFEST);
		const original = vault.process.getMockImplementation();
		vault.process.mockImplementationOnce(async (file, change) => {
			disk.set(file.path, "typed meanwhile\n");
			await original?.(file, change);
		});
		await expect(write([page("Status.md", "# Status v2\n")])).rejects.toThrow(
			"Documentation changed during generation: Docs/Status.md",
		);
		expect(disk.get("Docs/Status.md")).toBe("typed meanwhile\n");
		expect(disk.get(MANIFEST)).toBe(manifest);
	});

	it.each([
		["an object", "{}"],
		["a non-list entry", '["Docs/Status.md"]'],
		["a non-string path", `[[1,"${"a".repeat(64)}"]]`],
		["a non-string hash", '[["Docs/Status.md",1]]'],
		["a short hash", '[["Docs/Status.md","abc"]]'],
	])("writes nothing when the manifest is %s", async (_name, manifest) => {
		const { vault, adapter, disk, write } = fakeDocsVault();
		disk.set(MANIFEST, manifest);
		await expect(write([status])).rejects.toThrow(
			"Could not validate Unitie's documentation manifest.",
		);
		expect(vault.createFolder).not.toHaveBeenCalled();
		expect(vault.create).not.toHaveBeenCalled();
		expect(adapter.write).not.toHaveBeenCalled();
	});

	it("writes nothing when the manifest is not JSON", async () => {
		const { vault, disk, write } = fakeDocsVault();
		disk.set(MANIFEST, "{broken");
		await expect(write([status])).rejects.toThrow(SyntaxError);
		expect(vault.create).not.toHaveBeenCalled();
	});

	it.each([
		["a hidden folder", ".obsidian", status],
		["a parent folder", "Docs/../..", status],
		["a filename with a path", "Docs", page("../Status.md", "x")],
	])("refuses %s before creating anything", async (_name, folder, target) => {
		const { vault, adapter, write } = fakeDocsVault();
		await expect(write([index, target], { folder })).rejects.toThrow(
			"Use a valid vault-relative documentation folder.",
		);
		expect(vault.createFolder).not.toHaveBeenCalled();
		expect(vault.create).not.toHaveBeenCalled();
		expect(adapter.write).not.toHaveBeenCalled();
	});

	it("keeps ownership of the pages written before a later one fails", async () => {
		const { vault, disk, write } = fakeDocsVault();
		const create = vault.create.getMockImplementation();
		vault.create
			.mockImplementationOnce(async (path, content) => create?.(path, content))
			.mockRejectedValueOnce(new Error("disk full"));
		await expect(write([index, status])).rejects.toThrow("disk full");
		expect(owned(disk)).toEqual(["Docs/Index.md"]);
		expect(await write([index, status])).toEqual({
			written: ["Docs/Index.md", "Docs/Status.md"],
			conflicts: [],
		});
	});

	it("passes on a failed manifest write", async () => {
		const { adapter, write } = fakeDocsVault();
		adapter.write.mockRejectedValueOnce(new Error("read only"));
		await expect(write([status])).rejects.toThrow("read only");
	});
});
