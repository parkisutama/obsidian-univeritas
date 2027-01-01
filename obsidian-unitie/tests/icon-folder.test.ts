// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Parkis Utama

// @vitest-environment happy-dom

import type { App } from "obsidian";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createIconFolder, MAX_ICONS } from "../src/platform/IconFolder";
import { addIcon, registeredIcons } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const SVG =
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/></svg>';

interface FakeFile {
	path: string;
	extension: string;
	basename: string;
	content: string;
	stat: { size: number };
}

type Listener = (file: { path: string }, oldPath?: string) => void;

class FakeVault {
	private readonly files = new Map<string, FakeFile>();
	private readonly listeners = new Map<string, Set<Listener>>();
	readonly reads: string[] = [];
	nextDelay?: Promise<void>;

	add(path: string, content = SVG, size = Buffer.byteLength(content)): FakeFile {
		const name = path.split("/").pop() ?? path;
		const dot = name.lastIndexOf(".");
		const file: FakeFile = {
			path,
			extension: dot === -1 ? "" : name.slice(dot + 1),
			basename: dot === -1 ? name : name.slice(0, dot),
			content,
			stat: { size },
		};
		this.files.set(path, file);
		return file;
	}

	remove(path: string): void {
		this.files.delete(path);
	}

	getFiles(): FakeFile[] {
		return [...this.files.values()];
	}

	async read(file: FakeFile): Promise<string> {
		this.reads.push(file.path);
		const delay = this.nextDelay;
		if (delay) {
			this.nextDelay = undefined;
			await delay;
		}
		return file.content;
	}

	on(event: string, listener: Listener): { event: string; listener: Listener } {
		const set = this.listeners.get(event) ?? new Set<Listener>();
		set.add(listener);
		this.listeners.set(event, set);
		return { event, listener };
	}

	offref(ref: { event: string; listener: Listener }): void {
		this.listeners.get(ref.event)?.delete(ref.listener);
	}

	emit(event: string, path: string, oldPath?: string): void {
		const file = this.files.get(path) ?? { path };
		for (const listener of this.listeners.get(event) ?? []) listener(file, oldPath);
	}
}

function setup() {
	const vault = new FakeVault();
	const changed = vi.fn();
	const registry = createIconFolder({ vault } as unknown as App, changed);
	return { vault, changed, registry };
}

afterEach(() => {
	vi.useRealTimers();
	registeredIcons.clear();
});

describe("icon folder", () => {
	it("registers direct SVG children under a prefixed slug", async () => {
		const { vault, registry } = setup();
		vault.add("Icons/Kopi Susu.svg");
		vault.add("Icons/Notes.txt");
		vault.add("Icons/Sub/Nested.svg");
		vault.add("Other/Outside.svg");
		const report = await registry.load("Icons");
		expect(report).toEqual({ icons: ["unitie-kopi-susu"], skipped: [] });
		expect([...registeredIcons.keys()]).toEqual(["unitie-kopi-susu"]);
		expect(registeredIcons.get("unitie-kopi-susu")).toContain('viewBox="0 0 100 100"');
		expect(vault.reads).toEqual(["Icons/Kopi Susu.svg"]);
		registry.destroy();
	});

	it("reports skipped files and still registers the rest in path order", async () => {
		const { vault, registry } = setup();
		vault.add("Icons/Kopi Susu.svg");
		vault.add("Icons/kopi-susu.svg");
		vault.add(
			"Icons/Bad.svg",
			'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><script>alert(1)</script></svg>',
		);
		vault.add("Icons/日本語.svg");
		vault.add("Icons/Good.svg");
		const report = await registry.load("Icons");
		expect(report.icons).toEqual(["unitie-good", "unitie-kopi-susu"]);
		expect(report.skipped).toEqual([
			{
				path: "Icons/Bad.svg",
				reason: "The SVG has an unsupported element: script.",
			},
			{
				path: "Icons/kopi-susu.svg",
				reason: "Another file already uses this icon name.",
			},
			{
				path: "Icons/日本語.svg",
				reason: "The name needs ASCII letters or digits.",
			},
		]);
		expect(vault.reads).toEqual(["Icons/Bad.svg", "Icons/Good.svg", "Icons/Kopi Susu.svg"]);
		registry.destroy();
	});

	it("stops at the icon limit and reports the rest", async () => {
		const { vault, registry } = setup();
		for (let index = 0; index <= MAX_ICONS; index += 1)
			vault.add(`Icons/A${String(index).padStart(3, "0")}.svg`);
		const report = await registry.load("Icons");
		expect(report.icons).toHaveLength(MAX_ICONS);
		expect(report.skipped).toEqual([
			{
				path: "Icons/A500.svg",
				reason: "Only 500 icons can be registered.",
			},
		]);
		expect(vault.reads).toHaveLength(MAX_ICONS);
		registry.destroy();
	});

	it("refreshes once after a burst of vault events in the folder", async () => {
		vi.useFakeTimers();
		const { vault, changed, registry } = setup();
		vault.add("Icons/Kopi Susu.svg");
		await registry.load("Icons");
		changed.mockClear();
		vault.reads.length = 0;
		vault.add("Icons/New.svg");
		vault.emit("create", "Icons/New.svg");
		vault.emit("modify", "Icons/Kopi Susu.svg");
		vault.emit("delete", "Icons/Old.svg");
		await vi.advanceTimersByTimeAsync(299);
		expect(vault.reads).toEqual([]);
		await vi.advanceTimersByTimeAsync(1);
		expect(vault.reads).toEqual(["Icons/Kopi Susu.svg", "Icons/New.svg"]);
		expect(changed).toHaveBeenCalledTimes(1);
		const report = registry.report();
		expect(report.icons).toEqual(["unitie-kopi-susu", "unitie-new"]);

		vault.reads.length = 0;
		changed.mockClear();
		vault.add("Other/Outside.svg");
		vault.emit("modify", "Other/Outside.svg");
		await vi.advanceTimersByTimeAsync(300);
		expect(vault.reads).toEqual([]);
		expect(changed).not.toHaveBeenCalled();
		registry.destroy();
	});

	it("follows a missing folder and registers its icons again when it returns", async () => {
		vi.useFakeTimers();
		const { vault, registry } = setup();
		vault.add("Icons/Kopi Susu.svg");
		await registry.load("Icons");
		expect(registry.report().icons).toEqual(["unitie-kopi-susu"]);

		vault.remove("Icons/Kopi Susu.svg");
		vault.emit("delete", "Icons");
		await vi.advanceTimersByTimeAsync(300);
		expect(registry.report()).toEqual({ icons: [], skipped: [] });
		expect(registeredIcons.has("unitie-kopi-susu")).toBe(false);

		vault.add("Icons/Kopi Susu.svg");
		vault.emit("create", "Icons");
		await vi.advanceTimersByTimeAsync(300);
		expect(registry.report().icons).toEqual(["unitie-kopi-susu"]);
		expect(registeredIcons.has("unitie-kopi-susu")).toBe(true);
		registry.destroy();
	});

	it("ignores a slow earlier read that finishes after a newer one", async () => {
		const { vault, changed, registry } = setup();
		vault.add("Icons/A.svg");
		vault.add("Icons/B.svg");
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		vault.nextDelay = gate;
		const first = registry.load("Icons");
		expect(vault.reads).toEqual(["Icons/A.svg"]);
		const second = await registry.load("Icons");
		expect(second.icons).toEqual(["unitie-a", "unitie-b"]);
		release();
		await first;
		expect(registry.report().icons).toEqual(["unitie-a", "unitie-b"]);
		expect([...registeredIcons.keys()].sort()).toEqual(["unitie-a", "unitie-b"]);
		expect(changed).toHaveBeenCalledTimes(1);
		registry.destroy();
	});

	it("removes only its own icons and stops listening on destroy", async () => {
		vi.useFakeTimers();
		const { vault, registry } = setup();
		addIcon("other-plugin-icon", "<svg/>");
		vault.add("Icons/A.svg");
		await registry.load("Icons");
		registry.destroy();
		expect(registeredIcons.has("unitie-a")).toBe(false);
		expect(registeredIcons.has("other-plugin-icon")).toBe(true);
		vault.reads.length = 0;
		vault.emit("modify", "Icons/A.svg");
		await vi.advanceTimersByTimeAsync(300);
		expect(vault.reads).toEqual([]);
		registry.destroy();
	});
});
