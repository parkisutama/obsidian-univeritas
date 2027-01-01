import type { App } from "obsidian";
import type { Dictionary } from "../domain/Model";
import type { Snapshot } from "../platform/Store";

export type Route =
  | { page: "overview" } | { page: "objects" } | { page: "object"; id: string }
  | { page: "standard" } // the properties every note gets, dictionary.base
  | { page: "properties" } | { page: "property"; id: string; from?: Route }
  | { page: "vaultProperty"; key: string } // a key the dictionary does not manage
  | { page: "value"; propertyId: string; optionId: string; from?: Route }
  | { page: "quality" } | { page: "create" } | { page: "packages" } | { page: "docs" };

export interface Crumb { readonly label: string; readonly route: Route }

export interface PageMemory {
  query?: string; filter?: string; focus?: string; scroll?: number;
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
  snapshot(): Snapshot<Dictionary>;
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
  docs: "Documentation",
} as const;

const NOT_FOUND = "Not found";

/** The sidebar item to mark for a route. */
export function sectionOf(route: Route): Route["page"] {
  if (route.page === "object") return "objects";
  if (route.page === "property" || route.page === "value") {
    return route.from ? sectionOf(route.from) : "properties";
  }
  return route.page === "vaultProperty" ? "properties" : route.page;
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
      const option = dictionary.properties.find((property) => property.id === route.propertyId)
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
  switch (route.page) {
    case "object":
      return [crumb({ page: "objects" })];
    case "vaultProperty":
      return [crumb({ page: "properties" })];
    case "property": {
      const from = route.from;
      if (from?.page === "standard") return [crumb(from)];
      if (from?.page !== "object") return [crumb({ page: "properties" })];
      const root = crumb({ page: "objects" });
      return objectName(from.id, dictionary) === undefined ? [root] : [root, crumb(from)];
    }
    case "value": {
      const property: Route = { page: "property", id: route.propertyId, from: route.from };
      const ancestors = crumbsOf(property, dictionary);
      return dictionary.properties.some((entry) => entry.id === route.propertyId)
        ? [...ancestors, crumb(property)]
        : ancestors;
    }
    default:
      return [];
  }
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
