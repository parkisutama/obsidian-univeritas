// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({ TFile: class TFile {} }));

import { type App, TFile } from "obsidian";
import { scanMetadata } from "../src/platform/MetadataIndex";

function makeFile(path: string): TFile {
	const file = Object.create(TFile.prototype) as TFile;
	Object.assign(file, { path, extension: "md" });
	return file;
}

function makeApp(files: TFile[], metadata: Map<TFile, Record<string, unknown>>) {
	const getByPath = vi.fn((path: string) => files.find((file) => file.path === path) ?? null);
	const getFileCache = vi.fn((file: TFile) => {
		const frontmatter = metadata.get(file);
		return frontmatter ? { frontmatter } : null;
	});
	const app = {
		vault: { getMarkdownFiles: () => files, getAbstractFileByPath: getByPath },
		metadataCache: { getFileCache },
	} as unknown as App;
	return { app, getByPath, getFileCache };
}

describe("scanMetadata", () => {
	it("indexes only cached frontmatter and reports progress for every initial note", async () => {
		const first = makeFile("a.md");
		const second = makeFile("folder/b.md");
		const noMetadata = makeFile("c.md");
		const { app, getFileCache } = makeApp(
			[first, second, noMetadata],
			new Map([
				[first, { title: "A", nested: { ok: true } }],
				[second, { tags: ["unitie"] }],
			]),
		);
		const progress: Array<[number, number]> = [];

		await expect(
			scanMetadata(
				app,
				(done, total) => progress.push([done, total]),
				new AbortController().signal,
			),
		).resolves.toEqual([
			{ path: "a.md", frontmatter: { title: "A", nested: { ok: true } } },
			{ path: "folder/b.md", frontmatter: { tags: ["unitie"] } },
		]);
		expect(getFileCache).toHaveBeenCalledTimes(3);
		expect(progress).toEqual([
			[1, 3],
			[2, 3],
			[3, 3],
		]);
	});

	it("skips notes deleted or renamed while scanning", async () => {
		const deleted = makeFile("deleted.md");
		const renamed = makeFile("before.md");
		const files = [deleted, renamed];
		const metadata = new Map<TFile, Record<string, unknown>>([
			[deleted, { title: "gone" }],
			[renamed, { title: "moved" }],
		]);
		const { app } = makeApp(files, metadata);
		let progressCalls = 0;

		// Mutate the vault after its initial file list has been captured.
		vi.spyOn(app.metadataCache, "getFileCache").mockImplementation((file) => {
			if (file === deleted) files.splice(files.indexOf(deleted), 1);
			if (file === renamed) renamed.path = "after.md";
			const frontmatter = metadata.get(file);
			return frontmatter ? { frontmatter } : null;
		});
		const results = await scanMetadata(
			app,
			() => {
				progressCalls++;
			},
			new AbortController().signal,
		);
		expect(results).toEqual([]);
		expect(progressCalls).toBe(2);
	});

	it("aborts before scanning and between files", async () => {
		const first = makeFile("a.md");
		const second = makeFile("b.md");
		const { app, getFileCache } = makeApp([first, second], new Map());
		const controller = new AbortController();
		const error = new Error("cancelled");
		let progressCalls = 0;
		const result = scanMetadata(
			app,
			() => {
				progressCalls++;
				controller.abort(error);
			},
			controller.signal,
		);

		await expect(result).rejects.toBe(error);
		expect(getFileCache).toHaveBeenCalledTimes(1);
		expect(progressCalls).toBe(1);

		const alreadyAborted = new AbortController();
		alreadyAborted.abort(error);
		await expect(scanMetadata(app, () => {}, alreadyAborted.signal)).rejects.toBe(error);
	});
});

describe("scanMetadata with unreadable properties", () => {
	async function scan(cache: unknown, content: string) {
		const file = makeFile("a.md");
		const app = {
			vault: {
				getMarkdownFiles: () => [file],
				getAbstractFileByPath: () => file,
				cachedRead: async () => content,
			},
			metadataCache: { getFileCache: () => cache },
		} as unknown as App;
		const missed: [string, boolean][] = [];
		await scanMetadata(
			app,
			() => {},
			new AbortController().signal,
			(path, invalid) => missed.push([path, invalid]),
		);
		return missed;
	}
	const yaml = { sections: [{ type: "yaml" }] };

	it("reports a properties block Obsidian could not parse", async () => {
		expect(await scan(yaml, "---\nstatus: [planned\n---\nBody")).toEqual([["a.md", true]]);
	});

	it("accepts an empty block and a note without one", async () => {
		expect(await scan(yaml, "---\n---\nBody")).toEqual([]);
		expect(await scan(yaml, "---\r\n\r\n# note\r\n---\r\n")).toEqual([]);
		expect(await scan({ sections: [{ type: "paragraph" }] }, "Body")).toEqual([]);
	});

	it("rejects a long run of CRLF comment lines quickly", async () => {
		const started = performance.now();
		expect(await scan(yaml, `---\r\n${"# note\r\n".repeat(24)}status: [\r\n---\r\n`)).toEqual([
			["a.md", true],
		]);
		expect(performance.now() - started).toBeLessThan(100);
	});

	it("reports a note that is not indexed", async () => {
		expect(await scan(null, "")).toEqual([["a.md", false]]);
	});
});
