import type { AuditNote } from "./Audit";
import { templateFrontmatter } from "./Compose";
import type { Dictionary, PropertyValue } from "./Model";
import { updateProperty } from "./Options";

export interface ValueUsage {
  /** Paths of the notes holding the value. */
  readonly notes: readonly string[];
  /** Names of the objects (or "Base schema") whose schema, marker or template sets it. */
  readonly objects: readonly string[];
  /** Objects whose template frontmatter cannot be read, so it may set the value. */
  readonly unreadable: readonly string[];
}

function normalized(value: string): string {
  return value.normalize("NFC").toLocaleLowerCase();
}

/** Where a value is used. Anything that cannot be ruled out counts as a use. */
export function valueUsage(
  dictionary: Dictionary,
  propertyId: string,
  optionId: string,
  notes: readonly AuditNote[],
  parseYaml: (text: string) => unknown,
): ValueUsage {
  const property = dictionary.properties.find((entry) => entry.id === propertyId);
  const option = property?.options.find((entry) => entry.id === optionId);
  if (!property || !option) throw new Error("This value was not found.");
  const key = normalized(property.key);
  const wanted = option.value.normalize("NFC");
  /** Notes may hold a number or boolean where the value is text, spelled differently ("1.0" and 1). */
  const matches = (item: unknown): boolean => {
    if (typeof item === "string") return item.normalize("NFC") === wanted;
    if (typeof item === "number") return wanted.trim() !== "" && Number(wanted) === item;
    return typeof item === "boolean" && wanted.toLocaleLowerCase() === String(item);
  };
  /** A scalar or a list item. */
  const holds = (value: unknown): boolean => (Array.isArray(value) ? value : [value]).some(matches);
  const sets = (frontmatter: Record<string, unknown>): boolean => Object.entries(frontmatter)
    .some(([name, value]) => normalized(name) === key && holds(value));

  const objects = new Set<string>();
  const schemas = [{ name: "Base schema", usages: dictionary.base },
    ...dictionary.objects.map((object) => ({ name: object.name, usages: object.properties }))];
  for (const { name, usages } of schemas) {
    if (usages.some((usage) => usage.ref === propertyId && (usage.defaultOption === optionId
      || holds(usage.defaultValue as PropertyValue | undefined)))) objects.add(name);
  }
  // A marker is written into every note of its object.
  for (const object of dictionary.objects) {
    if (sets({ [object.marker.key]: object.marker.value })) objects.add(object.name);
  }
  const unreadable: string[] = [];
  for (const template of dictionary.templates) {
    const name = dictionary.objects.find((object) => object.id === template.objectId)?.name ?? template.name;
    try {
      if (sets(templateFrontmatter(template.markdown, parseYaml).frontmatter)) objects.add(name);
    } catch {
      unreadable.push(name);
    }
  }
  return { notes: notes.filter((note) => sets(note.frontmatter)).map((note) => note.path), objects: [...objects], unreadable };
}

export function isUsed(usage: ValueUsage): boolean {
  return usage.notes.length + usage.objects.length + usage.unreadable.length > 0;
}

/** Remove an object and its templates. Properties stay; the base schema is not an object. */
export function removeObject(dictionary: Dictionary, objectId: string): Dictionary {
  if (!dictionary.objects.some((object) => object.id === objectId)) throw new Error("This object was not found.");
  return {
    ...dictionary,
    objects: dictionary.objects.filter((object) => object.id !== objectId),
    templates: dictionary.templates.filter((template) => template.objectId !== objectId),
  };
}

/** Remove one value from a property. Check valueUsage first. */
export function removeOption(dictionary: Dictionary, propertyId: string, optionId: string): Dictionary {
  const property = dictionary.properties.find((entry) => entry.id === propertyId);
  if (!property?.options.some((option) => option.id === optionId)) throw new Error("This value was not found.");
  return updateProperty(dictionary, { ...property, options: property.options.filter((option) => option.id !== optionId) });
}
