// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { normalizePath, type Plugin } from "obsidian";
import type { Snapshot } from "./Store";

export function createObsidianStoreIO<T>(plugin: Plugin) {
	const directory = plugin.manifest.dir;
	if (!directory) throw new Error("Unitie plugin directory is unavailable.");

	const adapter = plugin.app.vault.adapter;
	const dataPath = normalizePath(`${directory}/data.json`);
	const backupDirectory = normalizePath(`${directory}/backups`);

	function backupPath(revisionId: string): string {
		if (!/^[a-zA-Z0-9_-]+$/.test(revisionId)) {
			throw new Error("Invalid snapshot revision.");
		}
		return normalizePath(`${backupDirectory}/${revisionId}.json`);
	}

	return {
		load: (): Promise<unknown> => plugin.loadData(),
		save: (snapshot: Snapshot<T>) => plugin.saveData(snapshot),
		async isNewInstallation() {
			return !(await adapter.exists(dataPath)) && !(await adapter.exists(backupDirectory));
		},
		async readBackup(revisionId: string): Promise<unknown> {
			const path = backupPath(revisionId);
			return (await adapter.exists(path)) ? JSON.parse(await adapter.read(path)) : null;
		},
		async createBackup(snapshot: Snapshot<T>) {
			if (!(await adapter.exists(backupDirectory))) await adapter.mkdir(backupDirectory);
			const path = backupPath(snapshot.revisionId);
			if (await adapter.exists(path)) throw new Error("The backup revision already exists.");
			await adapter.write(path, JSON.stringify(snapshot));
		},
	};
}
