// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { BasesViewType } from "../domain/Model";

/**
 * Everything Unitie knows about the inside of Obsidian's own Bases views, checked on 1.16.2.
 * The public API registers new views but cannot change how these render, so their fields are read
 * here and nowhere else. A shape that is not recognized yields nothing, which leaves Bases native.
 */

interface ColumnInfo {
	contentWidth?: number;
	customWidth?: number;
}

interface NativeCell {
	/** The property id in Table and Cards, and its name in List. */
	prop?: unknown;
	propertyId?: unknown;
	el?: HTMLElement;
	labelEl?: HTMLElement;
	renderer?: { el?: HTMLElement; val?: unknown };
}

interface NativeEntry {
	file?: { extension?: string };
	getRawProperty?(key: string): unknown;
}

interface NativeRow {
	entry?: NativeEntry;
	el?: HTMLElement;
	cells?: NativeCell[];
	props?: NativeCell[];
	height?: number;
	measured?: boolean;
}

export interface NativeBasesView {
	readonly type: BasesViewType;
	readonly containerEl: HTMLElement;
	readonly rows?: NativeRow[];
	readonly items?: NativeRow[];
	readonly groups?: { rows?: NativeRow[]; measured?: boolean }[];
	readonly header?: { cells?: NativeCell[] };
	readonly columnInfo?: Record<string, ColumnInfo | undefined>;
	updateVirtualDisplay?(force?: boolean): void;
}

export interface BasesCell {
	/** The frontmatter key. Formula and file columns are never reported, whatever they are named. */
	readonly key: string;
	/** Obsidian's element for the value; it empties it whenever the value changes. */
	readonly el: HTMLElement;
	/** As stored in the note, not as displayed. */
	readonly value: unknown;
}

export interface BasesHeading {
	readonly key: string;
	readonly el: HTMLElement;
}

const TYPES: readonly unknown[] = ["table", "cards", "list"];
const NOTE = "note.";

/** Every built-in view under a component, such as a leaf's view: in a tab, an embed or a code block. */
export function findBasesViews(root: unknown): NativeBasesView[] {
	const found: NativeBasesView[] = [];
	const seen = new Set<unknown>();
	const visit = (component: unknown): void => {
		if (typeof component !== "object" || component === null || seen.has(component)) return;
		seen.add(component);
		const { type, containerEl, queryController, _children } = component as Record<string, unknown>;
		if (
			queryController &&
			TYPES.includes(type) &&
			(containerEl as HTMLElement | undefined)?.isConnected
		) {
			found.push(component as NativeBasesView);
			return;
		}
		if (Array.isArray(_children)) _children.forEach(visit);
	};
	visit(root);
	return found;
}

function noteKey(id: unknown): string | undefined {
	return typeof id === "string" && id.startsWith(NOTE) && id.length > NOTE.length
		? id.slice(NOTE.length)
		: undefined;
}

function rowsOf(view: NativeBasesView): NativeRow[] {
	const rows =
		view.type === "table"
			? view.rows
			: view.type === "cards"
				? view.items
				: view.groups?.flatMap((group) => group.rows ?? []);
	return (Array.isArray(rows) ? rows : []).filter((row) => row?.el?.isConnected);
}

/** Obsidian marks the cell with the id it renders. If that disagrees, the identity is not certain. */
function agrees(view: NativeBasesView, el: HTMLElement, id: unknown): boolean {
	return (
		view.type === "list" || el.closest("[data-property]")?.getAttribute("data-property") === id
	);
}

function valueOf(
	view: NativeBasesView,
	entry: NativeEntry,
	cell: NativeCell,
	key: string,
): unknown {
	// Table keeps what its editor holds, which is newer than the entry just after an edit.
	const held = view.type === "table" ? cell.renderer?.val : undefined;
	if (typeof held === "string") return JSON.parse(held);
	return entry.getRawProperty?.(key);
}

/** The wanted note properties on screen. Rows scrolled out of view are not rendered, so not reported. */
export function readCells(view: NativeBasesView, wanted: (key: string) => boolean): BasesCell[] {
	const cells: BasesCell[] = [];
	for (const { entry, cells: own, props } of rowsOf(view)) {
		if (!entry || entry.file?.extension !== "md") continue;
		for (const cell of own ?? props ?? []) {
			const id = cell.prop ?? cell.propertyId;
			const key = noteKey(id);
			const el = cell.renderer?.el;
			if (!key || !wanted(key) || !el?.isConnected || !agrees(view, el, id)) continue;
			cells.push({ key, el, value: valueOf(view, entry, cell, key) });
		}
	}
	return cells;
}

/** Column headers in Table and field labels in Cards. List has none. */
export function readHeadings(view: NativeBasesView): BasesHeading[] {
	const cells =
		view.type === "table"
			? (view.header?.cells ?? [])
			: view.type === "cards"
				? rowsOf(view).flatMap((row) => row.props ?? [])
				: [];
	return cells.flatMap((cell) => {
		const key = noteKey(cell.prop);
		const el = view.type === "table" ? cell.el : cell.labelEl;
		return key && el?.isConnected ? [{ key, el }] : [];
	});
}

/** Content widths this module changed: the width Obsidian measured, and the one it was given. */
const widened = new WeakMap<ColumnInfo, { native: number; given: number }>();

/**
 * Table sizes a column to its widest native value, which leaves no room for an icon. This adds room
 * to that measurement, which is kept in memory only. Widths the user set are left alone, and
 * nothing here reaches the .base file.
 */
export function reserveWidth(view: NativeBasesView, extra: (key: string) => number): void {
	if (view.type !== "table" || !view.columnInfo) return;
	let changed = false;
	for (const [id, info] of Object.entries(view.columnInfo)) {
		const key = noteKey(id);
		if (!key || !info || typeof info.contentWidth !== "number") continue;
		const known = widened.get(info);
		const native = known?.given === info.contentWidth ? known.native : info.contentWidth;
		const given = native && native + extra(key);
		if (given === info.contentWidth) continue;
		info.contentWidth = given;
		if (given === native) widened.delete(info);
		else widened.set(info, { native, given });
		changed ||= !info.customWidth;
	}
	if (changed) view.updateVirtualDisplay?.();
}

/** Lists with rows that could not be measured, as they are while their tab is hidden. */
const unmeasured = new WeakSet<NativeBasesView>();

export function awaitsHeights(view: NativeBasesView): boolean {
	return unmeasured.has(view);
}

/**
 * List places rows by heights it measured before they were decorated. This corrects those heights
 * and asks it to place the rows again, which is far cheaper than having it measure each one.
 */
export function updateRowHeights(view: NativeBasesView): void {
	if (view.type !== "list") return;
	let changed = false;
	let hidden = false;
	for (const group of view.groups ?? []) {
		for (const row of group.rows ?? []) {
			if (!row.measured || !row.el?.isConnected || typeof row.height !== "number") continue;
			const { height } = row.el.getBoundingClientRect();
			// Hidden, not empty: storing it would stack the rows on one another.
			if (height === 0) hidden = true;
			if (height === 0 || Math.abs(height - row.height) < 1) continue;
			row.height = height;
			changed = true;
		}
	}
	if (hidden) unmeasured.add(view);
	else unmeasured.delete(view);
	// A long list is measured in costly batches. While that runs, its next batch places these rows.
	if (changed && view.groups?.every((group) => group.measured)) view.updateVirtualDisplay?.(true);
}
