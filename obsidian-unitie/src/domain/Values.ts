import type { PropertyDefinition, ValueOption } from "./Model";

const fold = (key: string): string => key.normalize("NFC").toLowerCase();

export function propertyForKey(properties: readonly PropertyDefinition[], key: string): PropertyDefinition | undefined {
  return properties.find((property) => property.options.length > 0 && fold(property.key) === fold(key));
}

/** The note's own spelling of the key, if it already has the property. */
function ownKey(frontmatter: Record<string, unknown>, property: PropertyDefinition): string | undefined {
  return Object.keys(frontmatter).find((key) => fold(key) === fold(property.key));
}

/** Obsidian writes tags with or without #. */
function comparable(property: PropertyDefinition, value: unknown): string {
  return property.storage === "tags" ? String(value).replace(/^#/, "") : String(value);
}

export function optionFor(property: PropertyDefinition, value: string): ValueOption | undefined {
  return property.options.find((option) => comparable(property, option.value) === comparable(property, value));
}

function entries(property: PropertyDefinition, current: unknown): unknown[] {
  if (Array.isArray(current)) return current;
  if (current === undefined || current === null || current === "") return [];
  return property.storage === "tags" && typeof current === "string" ? current.split(/[,\s]+/).filter(Boolean) : [current];
}

/** A value already stored as a list stays a list, so nothing in it is lost. */
export function holdsMany(property: PropertyDefinition, frontmatter: Record<string, unknown>): boolean {
  const key = ownKey(frontmatter, property);
  return property.storage === "list" || property.storage === "tags" || property.editor === "multi-select"
    || (key !== undefined && Array.isArray(frontmatter[key]));
}

export function selectedValues(frontmatter: Record<string, unknown>, property: PropertyDefinition): string[] {
  const key = ownKey(frontmatter, property);
  return key === undefined ? [] : entries(property, frontmatter[key]).map(String);
}

/** Set or clear (null) a single value; for lists, toggle membership. */
export function chooseValue(frontmatter: Record<string, unknown>, property: PropertyDefinition, value: string | null): void {
  const key = ownKey(frontmatter, property) ?? property.key;
  if (!holdsMany(property, frontmatter)) {
    frontmatter[key] = value;
    return;
  }
  if (value === null) return;
  const current = entries(property, frontmatter[key]);
  const others = current.filter((entry) => comparable(property, entry) !== comparable(property, value));
  frontmatter[key] = others.length < current.length ? others : [...current, value];
}
