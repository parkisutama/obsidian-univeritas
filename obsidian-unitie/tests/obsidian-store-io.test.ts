// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { Plugin } from "obsidian";
import { describe, expect, it, vi } from "vitest";
import { createObsidianStoreIO } from "../src/platform/ObsidianStoreIO";
import { type Snapshot, Store } from "../src/platform/Store";

const DIRECTORY = ".obsidian/plugins/unitie";
const DATA = `${DIRECTORY}/data.json`;
const BACKUPS = `${DIRECTORY}/backups`;

const snapshot: Snapshot<number> = {
	formatVersion: 1,
	revisionId: "rev-1",
	parentRevisionId: null,
	payload: 7,
};

/** A plugin whose data file and vault adapter live in memory. */
function fakePlugin(files: Record<string, string> = {}, folders: string[] = []) {
	const disk = new Map(Object.entries(files));
	const directories = new Set(folders);
	const adapter = {
		exists: vi.fn(async (path: string) => disk.has(path) || directories.has(path)),
		read: vi.fn(async (path: string) => {
			const content = disk.get(path);
			if (content === undefined) throw new Error(`ENOENT: ${path}`);
			return content;
		}),
		write: vi.fn(async (path: string, content: string) => {
			if (!directories.has(path.slice(0, path.lastIndexOf("/"))))
				throw new Error(`ENOENT: ${path}`);
			disk.set(path, content);
		}),
		mkdir: vi.fn(async (path: string) => {
			directories.add(path);
		}),
	};
	let data: unknown = null;
	const plugin = {
		manifest: { dir: DIRECTORY },
		app: { vault: { adapter } },
		loadData: vi.fn(async () => structuredClone(data)),
		saveData: vi.fn(async (value: unknown) => {
			data = structuredClone(value);
		}),
	};
	return { plugin, adapter, disk, directories };
}

function ioFor(fake: ReturnType<typeof fakePlugin>) {
	return createObsidianStoreIO<number>(fake.plugin as unknown as Plugin);
}

describe("Obsidian store IO", () => {
	it("refuses to start without a plugin directory", () => {
		const plugin = { manifest: {}, app: { vault: { adapter: {} } } };
		expect(() => createObsidianStoreIO(plugin as unknown as Plugin)).toThrow(
			"Unitie plugin directory is unavailable.",
		);
	});

	it("loads and saves through the plugin data file", async () => {
		const fake = fakePlugin();
		const io = ioFor(fake);
		expect(await io.load()).toBeNull();
		await io.save(snapshot);
		expect(fake.plugin.saveData).toHaveBeenCalledWith(snapshot);
		expect(await io.load()).toEqual(snapshot);
	});

	it("passes on data file failures", async () => {
		const fake = fakePlugin();
		const io = ioFor(fake);
		fake.plugin.loadData.mockRejectedValueOnce(new Error("unreadable"));
		fake.plugin.saveData.mockRejectedValueOnce(new Error("disk full"));
		await expect(io.load()).rejects.toThrow("unreadable");
		await expect(io.save(snapshot)).rejects.toThrow("disk full");
	});

	it.each([
		["neither data nor backups", {}, [], true],
		["a data file", { [DATA]: "{}" }, [], false],
		["only a backup folder", {}, [BACKUPS], false],
		["data and backups", { [DATA]: "{}" }, [BACKUPS], false],
	])("reports a new installation for %s: %#", async (_name, files, folders, expected) => {
		const io = ioFor(fakePlugin(files as Record<string, string>, folders));
		expect(await io.isNewInstallation()).toBe(expected);
	});

	it("does not call a vault new when it cannot be inspected", async () => {
		const fake = fakePlugin();
		fake.adapter.exists.mockRejectedValueOnce(new Error("no access"));
		await expect(ioFor(fake).isNewInstallation()).rejects.toThrow("no access");
	});

	it("reads a backup by revision and returns null when there is none", async () => {
		const fake = fakePlugin({ [`${BACKUPS}/rev-1.json`]: JSON.stringify(snapshot) }, [BACKUPS]);
		const io = ioFor(fake);
		expect(await io.readBackup("rev-1")).toEqual(snapshot);
		expect(await io.readBackup("rev-2")).toBeNull();
		expect(fake.adapter.read).toHaveBeenCalledTimes(1);
	});

	it("rejects a damaged or unreadable backup instead of treating it as missing", async () => {
		const fake = fakePlugin({ [`${BACKUPS}/rev-1.json`]: "{broken" }, [BACKUPS]);
		const io = ioFor(fake);
		await expect(io.readBackup("rev-1")).rejects.toThrow(SyntaxError);
		fake.adapter.read.mockRejectedValueOnce(new Error("read failed"));
		await expect(io.readBackup("rev-1")).rejects.toThrow("read failed");
	});

	it.each(["", "../data", "a/b", "a\\b", "rev.json", "rev 1"])(
		"never builds a backup path from %j",
		async (revisionId) => {
			const fake = fakePlugin({ [DATA]: "{}" }, [BACKUPS]);
			const io = ioFor(fake);
			await expect(io.readBackup(revisionId)).rejects.toThrow("Invalid snapshot revision.");
			await expect(io.createBackup({ ...snapshot, revisionId })).rejects.toThrow(
				"Invalid snapshot revision.",
			);
			expect(fake.adapter.read).not.toHaveBeenCalled();
			expect(fake.adapter.write).not.toHaveBeenCalled();
		},
	);

	it("creates the backup folder once and writes one file per revision", async () => {
		const fake = fakePlugin();
		const io = ioFor(fake);
		await io.createBackup(snapshot);
		const next = { ...snapshot, revisionId: "rev-2", parentRevisionId: "rev-1", payload: 8 };
		await io.createBackup(next);
		expect(fake.adapter.mkdir).toHaveBeenCalledExactlyOnceWith(BACKUPS);
		expect([...fake.disk.keys()]).toEqual([`${BACKUPS}/rev-1.json`, `${BACKUPS}/rev-2.json`]);
		expect(await io.readBackup("rev-1")).toEqual(snapshot);
		expect(await io.readBackup("rev-2")).toEqual(next);
	});

	it("never overwrites an existing backup", async () => {
		const fake = fakePlugin();
		const io = ioFor(fake);
		await io.createBackup(snapshot);
		await expect(io.createBackup({ ...snapshot, payload: 99 })).rejects.toThrow(
			"The backup revision already exists.",
		);
		expect(await io.readBackup("rev-1")).toEqual(snapshot);
	});

	it("passes on a failed folder creation without writing", async () => {
		const fake = fakePlugin();
		fake.adapter.mkdir.mockRejectedValueOnce(new Error("mkdir failed"));
		await expect(ioFor(fake).createBackup(snapshot)).rejects.toThrow("mkdir failed");
		expect(fake.adapter.write).not.toHaveBeenCalled();
	});

	it("passes on a failed backup write", async () => {
		const fake = fakePlugin();
		fake.adapter.write.mockRejectedValueOnce(new Error("disk full"));
		await expect(ioFor(fake).createBackup(snapshot)).rejects.toThrow("disk full");
		expect(fake.disk.size).toBe(0);
	});

	it("keeps the previous revision as a backup when the store commits over it", async () => {
		const fake = fakePlugin();
		const ids = ["first", "second"];
		const store = new Store(
			ioFor(fake),
			(raw) => raw as number,
			() => ids.shift() ?? "spare",
		);
		const base = await store.load(1);
		await store.commit(base, 2);
		expect(JSON.parse(fake.disk.get(`${BACKUPS}/first.json`) ?? "null")).toEqual(base);
		expect(await fake.plugin.loadData()).toMatchObject({ revisionId: "second", payload: 2 });
	});

	it("leaves the data file alone when the backup cannot be written", async () => {
		const fake = fakePlugin();
		const store = new Store(ioFor(fake), (raw) => raw as number);
		const base = await store.load(1);
		fake.adapter.write.mockRejectedValueOnce(new Error("disk full"));
		await expect(store.commit(base, 2)).rejects.toMatchObject({ code: "backup" });
		expect(await fake.plugin.loadData()).toEqual(base);
	});
});
