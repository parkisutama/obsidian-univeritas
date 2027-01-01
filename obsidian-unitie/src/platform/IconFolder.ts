// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Parkis Utama

import { type App, addIcon, type EventRef, removeIcon, type TAbstractFile } from "obsidian";
import { MAX_SVG_BYTES, sanitizeSvg } from "./SvgIcon";

/** Most custom icons registered from one vault folder. */
export const MAX_ICONS = 500;

const REFRESH_MS = 300;
const PREFIX = "unitie-";

export interface SkippedIcon {
	readonly path: string;
	readonly reason: string;
}

export interface IconReport {
	readonly icons: readonly string[];
	readonly skipped: readonly SkippedIcon[];
}

export const EMPTY_ICON_REPORT: IconReport = { icons: [], skipped: [] };

function normalizeFolder(folder: string | undefined): string | undefined {
	const path = folder?.trim().replace(/\/+$/, "");
	return path ? path : undefined;
}

/** A stable ASCII icon id part from the file name, or "" when nothing is left. */
function slugOf(file: TAbstractFile): string {
	const name = file.path.slice(file.path.lastIndexOf("/") + 1).replace(/\.svg$/i, "");
	return name
		.normalize("NFKD")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

function reasonOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** Registers sanitized SVG children of one vault folder and keeps the registry in step. */
export function createIconFolder(app: App, changed: () => void) {
	let folder: string | undefined;
	let report: IconReport = EMPTY_ICON_REPORT;
	const registered = new Set<string>();
	let generation = 0;
	let timer: number | undefined;
	let destroyed = false;
	let refs: EventRef[] = [];

	function clearIcons(): void {
		for (const id of registered) removeIcon(id);
		registered.clear();
	}

	function touches(path: string | undefined): boolean {
		return (
			folder !== undefined &&
			path !== undefined &&
			(path === folder || path.startsWith(`${folder}/`))
		);
	}

	async function load(next: string | undefined): Promise<IconReport> {
		if (timer !== undefined) {
			window.clearTimeout(timer);
			timer = undefined;
		}
		folder = normalizeFolder(next);
		const run = ++generation;
		clearIcons();
		const icons: string[] = [];
		const skipped: SkippedIcon[] = [];
		const local: IconReport = { icons, skipped };
		const current = folder;
		if (current) {
			const prefix = `${current}/`;
			const files = app.vault
				.getFiles()
				.filter(
					(file) =>
						file.path.startsWith(prefix) &&
						!file.path.slice(prefix.length).includes("/") &&
						file.extension.toLowerCase() === "svg",
				)
				.sort((left, right) => (left.path < right.path ? -1 : left.path > right.path ? 1 : 0));
			const seen = new Set<string>();
			for (const file of files) {
				if (destroyed || run !== generation) return local;
				if (icons.length >= MAX_ICONS) {
					skipped.push({
						path: file.path,
						reason: `Only ${MAX_ICONS} icons can be registered.`,
					});
					continue;
				}
				const slug = slugOf(file);
				if (!slug) {
					skipped.push({ path: file.path, reason: "The name needs ASCII letters or digits." });
					continue;
				}
				const id = `${PREFIX}${slug}`;
				if (seen.has(id)) {
					skipped.push({ path: file.path, reason: "Another file already uses this icon name." });
					continue;
				}
				const size = file.stat?.size;
				if (typeof size === "number" && size > MAX_SVG_BYTES) {
					skipped.push({
						path: file.path,
						reason: `The SVG is larger than ${MAX_SVG_BYTES} bytes.`,
					});
					continue;
				}
				try {
					const source = await app.vault.read(file);
					if (destroyed || run !== generation) return local;
					const markup = sanitizeSvg(source);
					addIcon(id, markup);
					registered.add(id);
					seen.add(id);
					icons.push(id);
				} catch (error) {
					if (destroyed || run !== generation) return local;
					skipped.push({ path: file.path, reason: reasonOf(error) });
				}
			}
		}
		if (destroyed || run !== generation) return local;
		report = { icons: [...icons], skipped: [...skipped] };
		changed();
		return report;
	}

	function schedule(): void {
		if (destroyed || folder === undefined) return;
		if (timer !== undefined) window.clearTimeout(timer);
		timer = window.setTimeout(() => {
			timer = undefined;
			if (!destroyed) void load(folder);
		}, REFRESH_MS);
	}

	const touch = (file: TAbstractFile): void => {
		if (touches(file.path)) schedule();
	};
	refs.push(app.vault.on("create", touch));
	refs.push(app.vault.on("modify", touch));
	refs.push(app.vault.on("delete", touch));
	refs.push(
		app.vault.on("rename", (file, oldPath) => {
			if (touches(file.path) || touches(oldPath)) schedule();
		}),
	);

	return {
		load,
		report: (): IconReport => report,
		destroy(): void {
			if (destroyed) return;
			destroyed = true;
			generation++;
			if (timer !== undefined) {
				window.clearTimeout(timer);
				timer = undefined;
			}
			for (const ref of refs) app.vault.offref(ref);
			refs = [];
			clearIcons();
			report = EMPTY_ICON_REPORT;
			folder = undefined;
		},
	};
}
