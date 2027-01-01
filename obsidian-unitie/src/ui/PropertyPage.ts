import type { Dictionary, PropertyDefinition, ValueOption } from "../domain/Model";
import { renderValuePage } from "./ValuePage";
import { moveOption, updateProperty } from "../domain/Options";
import { usedBy } from "../domain/Dictionary";

export function renderPropertyPage(
  container: HTMLElement,
  dictionary: Dictionary,
  property: PropertyDefinition,
  commit: (candidate: Dictionary) => Promise<void>,
  back: () => void,
  requestedOptionId?: string,
  backLabel = "Back to properties",
): void {
  const backButton = container.createEl("button", { text: backLabel });
  backButton.addEventListener("click", back);
  backButton.focus();
  container.createEl("h2", { text: property.key });
  const users = usedBy(dictionary, property.id);
  container.createEl("p", { text: users.length ? `Affects ${users.join(", ")}.` : "No objects use this property." });
  const form = container.createEl("form");
  const label = form.createEl("label", { text: "Display label" }).createEl("input", { attr: { required: "" } });
  label.value = property.label;
  const description = form.createEl("label", { text: "Description" }).createEl("textarea");
  description.value = property.description ?? "";
  const guidance = form.createEl("label", { text: "Guidance" }).createEl("textarea");
  guidance.value = property.guidance ?? "";
  const icon = form.createEl("label", { text: "Icon" }).createEl("input");
  icon.value = property.icon ?? "";
  const storage = form.createEl("label", { text: "Storage type" }).createEl("select");
  for (const type of ["text", "list", "tags", "number", "date", "datetime", "checkbox"]) {
    storage.createEl("option", { value: type, text: type });
  }
  storage.value = property.storage;
  const editor = form.createEl("label", { text: "Editor" }).createEl("select");
  for (const type of ["text", "list", "tags", "number", "date", "datetime", "checkbox", "select", "multi-select", "relation", "progress"]) {
    editor.createEl("option", { value: type, text: type });
  }
  editor.value = property.editor;
  let options = [...property.options];
  const rows = form.createDiv();
  const valuePage = container.createDiv();
  function renderRows(focusId?: string, direction?: -1 | 1): void {
    rows.empty();
    for (const [index, option] of options.entries()) {
      const row = rows.createEl("fieldset");
      row.createEl("legend", { text: option.label ?? option.value ?? "New option" });
      function field(title: string, key: "value" | "label" | "description" | "color" | "icon"): HTMLInputElement {
        const input = row.createEl("label", { text: title }).createEl("input");
        input.value = option[key] ?? "";
        input.addEventListener("input", () => {
          options = options.map((current) => current.id === option.id ? { ...current, [key]: input.value } : current);
        });
        return input;
      }
      field("Stored value", "value").readOnly = property.options.some((entry) => entry.id === option.id);
      field("Label", "label");
      field("Description", "description");
      const color = field("Color", "color");
      const preview = row.createEl("span", { text: option.label || option.value || "Preview", cls: "unitie-option-preview" });
      function previewColor(): void {
        preview.style.borderColor = CSS.supports("color", color.value) ? color.value : "";
      }
      color.addEventListener("input", previewColor);
      previewColor();
      field("Icon", "icon");
      row.createEl("button", { text: "Value guidance", attr: { type: "button", "data-option-id": option.id } }).addEventListener("click", (event) => {
        const control = event.currentTarget as HTMLButtonElement;
        const current = options.find((entry) => entry.id === option.id);
        if (!current) return;
        form.hidden = true;
        function close(): void {
          valuePage.empty();
          form.hidden = false;
          control.focus();
        }
        renderValuePage(valuePage, current, (updated) => {
          options = options.map((entry) => entry.id === updated.id ? updated : entry);
          close();
        }, close);
        valuePage.querySelector("textarea")?.focus();
      });
      const archived = row.createEl("label", { text: "Archived" }).createEl("input", { attr: { type: "checkbox" } });
      archived.checked = option.archived ?? false;
      archived.addEventListener("change", () => {
        options = options.map((current) => current.id === option.id ? { ...current, archived: archived.checked } : current);
      });
      for (const step of [-1, 1] as const) {
        const button = row.createEl("button", { text: step === -1 ? "Move up" : "Move down", attr: { type: "button" } });
        button.disabled = index + step < 0 || index + step >= options.length;
        button.addEventListener("click", () => {
          options = [...moveOption({ ...property, options }, option.id, step).options];
          renderRows(option.id, step);
        });
        if (focusId === option.id && direction === step) {
          queueMicrotask(() => (button.disabled ? row.querySelector("input") : button)?.focus());
        }
      }
    }
  }
  renderRows();
  if (requestedOptionId) {
    Array.from(rows.querySelectorAll("button")).find((button) => button.dataset.optionId === requestedOptionId)?.click();
  }
  form.createEl("button", { text: "Add option", attr: { type: "button" } }).addEventListener("click", () => {
    const option: ValueOption = { id: crypto.randomUUID(), value: "" };
    options = [...options, option];
    renderRows();
    Array.from(rows.querySelectorAll("fieldset")).at(-1)?.querySelector("input")?.focus();
  });
  const submit = form.createEl("button", { text: "Save property", attr: { type: "submit" } });
  const status = form.createDiv({ attr: { role: "status" } });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const candidate = updateProperty(dictionary, {
        ...property, label: label.value.trim(), description: description.value.trim(), guidance: guidance.value, icon: icon.value.trim(),
        storage: storage.value as PropertyDefinition["storage"], editor: editor.value as PropertyDefinition["editor"], options,
      });
      await commit(candidate);
      back();
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      submit.disabled = false;
    }
  });
}
