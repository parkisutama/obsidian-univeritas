import type { Dictionary, PropertyDefinition, ValueOption } from "./Model";

function normalized(value: string): string {
  return value.normalize("NFC").toLocaleLowerCase();
}

/** Add a property (text by default) while preserving its entered key and label. */
export function addProperty(
  dictionary: Dictionary,
  key: string,
  label: string,
  newId: () => string = () => crypto.randomUUID(),
  storage: PropertyDefinition["storage"] = "text",
): Dictionary {
  const cleanKey = key.trim();
  const cleanLabel = label.trim();
  if (!cleanKey || !cleanLabel) throw new Error("Property key and label are required.");
  if (dictionary.properties.some((property) => normalized(property.key) === normalized(cleanKey))) {
    throw new Error("A property with this key already exists.");
  }

  const property: PropertyDefinition = {
    id: newId(),
    key: cleanKey,
    label: cleanLabel,
    storage,
    editor: storage,
    options: [],
  };
  if (!property.id.trim()) throw new Error("Property ID is required.");
  if (dictionary.properties.some((existing) => existing.id === property.id)) {
    throw new Error("A property with this ID already exists.");
  }
  return { ...dictionary, properties: [...dictionary.properties, property] };
}

/** Find properties by key or label substring, else suggest ones sharing a word (`status_task` → `status`). */
export function searchProperties(dictionary: Dictionary, query: string): readonly PropertyDefinition[] {
  const needle = normalized(query.trim());
  if (!needle) return dictionary.properties;
  const matching = (terms: readonly string[]) => dictionary.properties.filter((property) =>
    terms.some((term) => normalized(property.key).includes(term) || normalized(property.label).includes(term)));
  const direct = matching([needle]);
  return direct.length ? direct : matching(needle.split(/[\s_-]+/).filter((word) => word.length >= 3));
}

/** Names of the objects whose schema, including the base schema, contains the property. */
export function usedBy(dictionary: Dictionary, propertyId: string): readonly string[] {
  return dictionary.objects.filter((object) => [...dictionary.base, ...object.properties]
    .some((usage) => usage.ref === propertyId)).map((object) => object.name);
}

/** Look up a property by its NFC-normalized, case-insensitive key. */
export function findProperty(dictionary: Dictionary, key: string): PropertyDefinition | undefined {
  const wanted = normalized(key.trim());
  return dictionary.properties.find((property) => normalized(property.key) === wanted);
}

/** Find an option by the exact property key and exact stored option value. */
export function findOption(dictionary: Dictionary, key: string, value: string): ValueOption | undefined {
  return findProperty(dictionary, key)?.options.find((option) => option.value === value);
}
