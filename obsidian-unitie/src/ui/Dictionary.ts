import { addProperty, searchByName, usedBy } from "../domain/Dictionary";
import type { Dictionary, PropertyDefinition } from "../domain/Model";
import { buildVaultProperties, normalizedKey, readPropertyTypes, scanVault, type VaultProperty }
  from "../platform/VaultProperties";
import { keepForm } from "./Draft";
import { renderIcon } from "./IconPicker";
import { renderRow } from "./List";
import type { PageContext, Route } from "./routes";

const FILTERS = {
  all: { label: "All", keeps: (_: VaultProperty, __: boolean) => true },
  managed: { label: "Managed", keeps: (entry: VaultProperty) => !!entry.definition },
  unmanaged: { label: "Unmanaged", keeps: (entry: VaultProperty) => !entry.definition },
  // Only a finished scan can show that no note has a key.
  unused: { label: "Unused", keeps: (entry: VaultProperty, scanned: boolean) => scanned && !!entry.definition && !entry.noteCount },
};
type Filter = keyof typeof FILTERS;

const count = (number: number, one: string, many = `${one}s`): string => `${number} ${number === 1 ? one : many}`;

function meaning(dictionary: Dictionary, property: PropertyDefinition): string[] {
  const values = property.options.filter((option) => !option.archived).map((option) => option.label || option.value);
  const users = usedBy(dictionary, property.id);
  return [
    property.description || property.guidance || "No description yet.",
    ...(values.length ? [`Values: ${values.slice(0, 3).join(", ")}${values.length > 3 ? ", …" : ""}`] : []),
    users.length ? `Used by: ${users.join(", ")}` : "No objects use this property.",
  ];
}

function statusOf({ definition }: VaultProperty): string {
  if (!definition) return "unmanaged";
  return definition.description || definition.guidance ? "documented" : "no description";
}

export function renderDictionary(container: HTMLElement, context: PageContext): void {
  const memory = context.memory();
  const form = container.createEl("form");
  // Typing kept from before the page was left reopens the form.
  form.hidden = !memory.forms?.["new-property"];
  const search = container.createEl("input", { attr: {
    type: "search", placeholder: "Search properties", "aria-label": "Search properties",
  } });
  search.value = memory.query ?? "";
  const filters = container.createDiv({ cls: "unitie-filters" });
  const progress = container.createDiv({ cls: "unitie-hint unitie-scan-status", attr: { role: "status" } });
  const empty = container.createEl("p", { cls: "unitie-hint" });
  const list = container.createEl("ul", { cls: "unitie-rows" });

  // Restored once, when the row exists; typing or filtering gives it up.
  let restore = memory.focus;
  memory.focus = undefined;
  let filter: Filter = memory.filter && memory.filter in FILTERS ? memory.filter as Filter : "all";
  let scanned = false;
  let entries: readonly VaultProperty[] = [];
  const drawn = new Set<HTMLElement>();

  /** The dictionary alone, until the vault has been read. */
  function managedOnly(): VaultProperty[] {
    return buildVaultProperties(context.snapshot().payload, [], readPropertyTypes(context.app))
      .filter((entry) => entry.definition);
  }

  function open(id: string, route: Route = { page: "property", id }): void {
    context.memory().focus = id;
    context.go(route);
  }

  function renderResults(late = false): void {
    // Redrawing removes the focused row, so put focus back on it.
    const focused = list.ownerDocument?.activeElement as HTMLElement | null | undefined;
    const active = focused && drawn.has(focused) ? focused.dataset.rowId : undefined;
    drawn.clear();
    list.empty();
    const dictionary = context.snapshot().payload;
    const found = searchByName(entries.filter((entry) => FILTERS[filter].keeps(entry, scanned))
      .map((entry) => ({ entry, key: entry.key, label: entry.definition?.label ?? entry.key })), search.value);
    empty.hidden = found.length > 0;
    empty.setText(filter === "unused" && !scanned ? "Unused properties are known once the vault is scanned."
      : entries.length ? "No properties match." : "No properties yet.");
    for (const { entry } of found) {
      const property = entry.definition;
      const id = property?.id ?? `vault:${normalizedKey(entry.key)}`;
      const facts = [
        entry.obsidianType ? `Type: ${entry.obsidianType}` : "",
        scanned ? count(entry.noteCount, "note") : "",
      ].filter(Boolean).join(" · ");
      const row = renderRow(list, {
        title: property ? `${property.label} (${property.key})` : entry.key,
        description: [facts, ...(property ? meaning(dictionary, property) : [])],
        badge: statusOf(entry), id,
        onOpen: property ? () => open(id) : () => open(id, { page: "vaultProperty", key: entry.key }),
        mark: (button) => { if (property?.icon) renderIcon(button, property.icon); },
      });
      drawn.add(row);
      if (restore === id) {
        // A row that arrives late is below the restored scroll position, so scroll to it.
        row.focus({ preventScroll: !late });
        restore = undefined;
      } else if (active === id) row.focus({ preventScroll: true });
    }
  }

  const buttons = (Object.keys(FILTERS) as Filter[]).map((name) => {
    const button = filters.createEl("button", { text: FILTERS[name].label, attr: { type: "button" } });
    button.addEventListener("click", () => {
      memory.filter = filter = name;
      restore = undefined;
      press();
      renderResults();
    });
    return { name, button };
  });
  function press(): void {
    for (const { name, button } of buttons) button.setAttribute("aria-pressed", String(name === filter));
  }
  press();

  entries = managedOnly();
  renderResults();
  search.addEventListener("input", () => {
    memory.query = search.value;
    restore = undefined;
    renderResults();
  });

  async function scan(): Promise<void> {
    try {
      const { notes, unread, total } = await scanVault(context.app,
        (done, all) => progress.setText(`Scanning ${done} of ${all} notes`), context.signal);
      if (context.signal.aborted) return;
      entries = buildVaultProperties(context.snapshot().payload, notes, readPropertyTypes(context.app));
      scanned = true;
      progress.setText([
        `${count(entries.length, "property", "properties")} in ${count(total, "note")}.`,
        unread ? `${count(unread, "note")} could not be read, so counts may be low.` : "",
      ].filter(Boolean).join(" "));
      renderResults(true);
    } catch (error) {
      if (context.signal.aborted) return;
      const message = error instanceof Error ? error.message : String(error);
      progress.setText(`Could not scan the vault: ${message} Only the dictionary is shown.`);
    }
  }
  void scan();

  const key = form.createEl("label", { text: "Property key" }).createEl("input", {
    attr: { type: "text", required: "", autocomplete: "off" },
  });
  const label = form.createEl("label", { text: "Display label" }).createEl("input", { attr: { type: "text", required: "" } });
  const submit = form.createEl("button", { text: "Add property", attr: { type: "submit" } });
  const cancel = form.createEl("button", { text: "Cancel", attr: { type: "button" } });
  const status = form.createDiv({ attr: { role: "status" } });
  const kept = keepForm(memory, "new-property", { key, label }, form);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    const submitted = kept.read();
    try {
      const candidate = addProperty(context.snapshot().payload, key.value, label.value);
      await context.save(candidate);
      kept.saved(submitted);
      // The search or filter could hide the new property.
      memory.query = memory.filter = undefined;
      open(candidate.properties[candidate.properties.length - 1].id);
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      submit.disabled = false;
    }
  });

  const trigger = context.action("New property", () => {
    form.hidden = false;
    key.focus();
  });
  cancel.addEventListener("click", () => {
    if (submit.disabled) return;
    form.hidden = true;
    key.value = "";
    label.value = "";
    status.setText("");
    kept.clear();
    trigger?.focus();
  });
}
