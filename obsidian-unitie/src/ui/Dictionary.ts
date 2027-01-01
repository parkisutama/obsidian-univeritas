import { addProperty, searchProperties, usedBy } from "../domain/Dictionary";
import type { Dictionary, PropertyDefinition } from "../domain/Model";
import { keepForm } from "./Draft";
import { renderIcon } from "./IconPicker";
import { renderRow } from "./List";
import type { PageContext } from "./routes";

function details(dictionary: Dictionary, property: PropertyDefinition): string[] {
  const values = property.options.filter((option) => !option.archived).map((option) => option.label || option.value);
  const users = usedBy(dictionary, property.id);
  return [
    property.description || property.guidance || "No description yet.",
    ...(values.length ? [`Values: ${values.slice(0, 3).join(", ")}${values.length > 3 ? ", …" : ""}`] : []),
    users.length ? `Used by: ${users.join(", ")}` : "No objects use this property.",
  ];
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
  const empty = container.createEl("p", { cls: "unitie-hint" });
  const list = container.createEl("ul", { cls: "unitie-rows" });

  // Only the first render restores focus; typing in the filter must keep it.
  let restore = memory.focus;
  memory.focus = undefined;

  function open(id: string): void {
    context.memory().focus = id;
    context.go({ page: "property", id });
  }

  function renderResults(): void {
    list.empty();
    const dictionary = context.snapshot().payload;
    const found = searchProperties(dictionary, search.value);
    empty.hidden = found.length > 0;
    empty.setText(dictionary.properties.length ? "No properties match." : "No properties yet.");
    for (const property of found) {
      const row = renderRow(list, {
        title: `${property.label} (${property.key})`, description: details(dictionary, property),
        id: property.id, onOpen: () => open(property.id),
        mark: (button) => { if (property.icon) renderIcon(button, property.icon); },
      });
      if (restore === property.id) row.focus({ preventScroll: true });
    }
  }
  renderResults();
  restore = undefined;
  search.addEventListener("input", () => {
    memory.query = search.value;
    renderResults();
  });

  const key = form.createEl("label", { text: "Property key" }).createEl("input", {
    attr: { required: "", autocomplete: "off" },
  });
  const label = form.createEl("label", { text: "Display label" }).createEl("input", { attr: { required: "" } });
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
      // The filter could hide the new property.
      memory.query = undefined;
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
