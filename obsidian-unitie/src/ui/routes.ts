// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { App } from "obsidian";
import type { Dictionary } from "../domain/Model";
import type { IconReport } from "../platform/IconFolder";
import type { Snapshot } from "../platform/Store";

export type Route =
	| { page: "overview" }
	| { page: "objects" }
	| { page: "object"; id: string; from?: Route }
	| { page: "standard"; from?: Route } // the properties every note gets, dictionary.base
	/** filter presets the list's filter on arrival; it is not part of routeKey. */
	| { page: "properties"; filter?: string }
	| { page: "property"; id: string; from?: Route }
	| { page: "vaultProperty"; key: string } // a key the dictionary does not manage
	| { page: "value"; propertyId: string; optionId: string; from?: Route }
	| { page: "quality" }
	| { page: "create" }
	| { page: "packages" }
	| { page: "docs" };

export interface Crumb {
	readonly label: string;
	readonly route: Route;
}

export interface PageMemory {
	query?: string;
	filter?: string;
	focus?: string;
	scroll?: number;
	/** Unsaved field values (see Draft.ts). */
	draft?: Record<string, string>;
	draftOwner?: symbol;
	/** The stored values the draft was typed over, for the same fields. */
	draftBase?: Record<string, string>;
	/** What was typed into the page's forms, by form name, and the values it was typed over. */
	forms?: Record<string, Record<string, string>>;
	formBases?: Record<string, Record<string, string>>;
}

export interface PageContext {
	readonly app: App;
	closeSettings?(): void;
	snapshot(): Snapshot<Dictionary>;
	icons(): IconReport;
	/** Reloads the configured icon folder after a dictionary write, when available. */
	syncIcons?(): Promise<void>;
	/** Commits the candidate; snapshot() returns the result afterwards. */
	save(candidate: Dictionary): Promise<void>;
	/**
	 * Reads the stored dictionary again and commits change(latest). Returns false, writing nothing,
	 * when change gives undefined.
	 */
	update(change: (latest: Dictionary) => Dictionary | undefined): Promise<boolean>;
	/** Drops what is kept for this page, drafts included. */
	forget(): void;
	/** Aborted once this page is left. */
	readonly signal: AbortSignal;
	go(route: Route): void;
	/** Kept per route, so returning to a page can restore it. */
	memory(): PageMemory;
	/** The single primary button in the page header. Returns it, unless the page has been left. */
	secondaryAction?(text: string, run: () => unknown): HTMLButtonElement | undefined;
	action(text: string, run: () => unknown): HTMLElement | undefined;
}

export const PAGE_TITLES = {
	overview: "Overview",
	properties: "Properties",
	standard: "Note standard",
	objects: "Objects",
	create: "Create note",
	quality: "Data quality",
	packages: "Packages",
	docs: "Docs",
} as const;

const NOT_FOUND = "Not found";

/** The sidebar item to mark for a route: that of the section it was opened from, if any. */
export function sectionOf(route: Route): Route["page"] {
	if ("from" in route && route.from) return sectionOf(route.from);
	if (route.page === "object") return "objects";
	return route.page === "property" || route.page === "value" || route.page === "vaultProperty"
		? "properties"
		: route.page;
}

function objectName(id: string, dictionary: Dictionary): string | undefined {
	return dictionary.objects.find((object) => object.id === id)?.name;
}

/** A route's title; ids the dictionary no longer has give "Not found". */
export function titleOf(route: Route, dictionary: Dictionary): string {
	switch (route.page) {
		case "object":
			return objectName(route.id, dictionary) ?? NOT_FOUND;
		case "property":
			return dictionary.properties.find((property) => property.id === route.id)?.label ?? NOT_FOUND;
		case "value": {
			const option = dictionary.properties
				.find((property) => property.id === route.propertyId)
				?.options.find((entry) => entry.id === route.optionId);
			return option ? option.label || option.value || "New value" : NOT_FOUND;
		}
		case "vaultProperty":
			return route.key;
		default:
			return PAGE_TITLES[route.page];
	}
}

/** The ancestors of a route, root first. */
export function crumbsOf(route: Route, dictionary: Dictionary): Crumb[] {
	const crumb = (target: Route): Crumb => ({ label: titleOf(target, dictionary), route: target });
	// The page a route was opened from, after its own ancestors; one that is gone is left out.
	const through = (from: Route): Crumb[] =>
		titleOf(from, dictionary) === NOT_FOUND
			? crumbsOf(from, dictionary)
			: [...crumbsOf(from, dictionary), crumb(from)];
	switch (route.page) {
		case "object":
			return route.from ? through(route.from) : [crumb({ page: "objects" })];
		case "standard":
			return route.from ? through(route.from) : [];
		case "vaultProperty":
			return [crumb({ page: "properties" })];
		case "property":
			return route.from ? through(route.from) : [crumb({ page: "properties" })];
		case "value":
			return through({ page: "property", id: route.propertyId, from: route.from });
		default:
			return [];
	}
}

/** Where a link on one page leads: back to the target if it is in the trail, else onward from here. */
export function linkTo(from: Route, target: Route, dictionary: Dictionary): Route {
	const passed = crumbsOf(from, dictionary).find(
		(crumb) => routeKey(crumb.route) === routeKey(target),
	);
	return passed?.route ?? ({ ...target, from } as Route);
}

/** A stable key for a page, whatever it was opened from. */
export function routeKey(route: Route): string {
	switch (route.page) {
		case "object":
		case "property":
			return JSON.stringify([route.page, route.id]);
		case "value":
			return JSON.stringify([route.page, route.propertyId, route.optionId]);
		case "vaultProperty":
			return JSON.stringify([route.page, route.key.normalize("NFC").toLocaleLowerCase()]);
		default:
			return JSON.stringify([route.page]);
	}
}
