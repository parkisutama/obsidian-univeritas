import { usedBy } from "../domain/Dictionary";
import type { ValueOption } from "../domain/Model";
import { updateProperty } from "../domain/Options";
import type { PageContext, Route } from "./routes";

const TEXT_FIELDS = ["guidance", "label", "description", "color", "icon"] as const;

export function renderValuePage(
  container: HTMLElement,
  context: PageContext,
  route: Extract<Route, { page: "value" }>,
): void {
  const find = () => {
    const property = context.snapshot().payload.properties.find((entry) => entry.id === route.propertyId);
    const option = property?.options.find((entry) => entry.id === route.optionId);
    return property && option ? { property, option } : undefined;
  };
  const found = find();
  if (!found) {
    container.createEl("p", { text: "This value was not found." });
    return;
  }
  const { property, option } = found;

  const status = container.createDiv({ attr: { role: "status" } });
  const fields = container.createDiv({ cls: "unitie-fields" });
  function field(title: string, tag: "input" | "textarea", value: string | undefined) {
    const element = fields.createEl("label", { text: title }).createEl(tag);
    element.value = value ?? "";
    return element;
  }
  const guidance = field("When to use this value", "textarea", option.guidance);
  const stored = field("Stored value", "input", option.value) as HTMLInputElement;
  stored.readOnly = true;
  const label = field("Label", "input", option.label);
  const description = field("Description", "textarea", option.description);
  const color = field("Color", "input", option.color);
  const icon = field("Icon", "input", option.icon);
  const archived = fields.createEl("label", { text: "Archived" }).createEl("input", { attr: { type: "checkbox" } });
  archived.checked = option.archived ?? false;

  const preview = container.createEl("p").createSpan({ cls: "unitie-option-preview" });
  function renderPreview(): void {
    preview.setText(label.value || option.value || "Preview");
    // An unknown color is ignored by the browser, so clear the previous one first.
    preview.style.borderColor = "";
    preview.style.borderColor = color.value;
  }
  label.addEventListener("input", renderPreview);
  color.addEventListener("input", renderPreview);
  renderPreview();

  const users = usedBy(context.snapshot().payload, property.id);
  container.createEl("p", { text: users.length ? `Used by: ${users.join(", ")}` : "No objects use this property.", cls: "unitie-hint" });

  let busy = false;
  context.action("Save", async () => {
    if (busy) {
      status.setText("A change is already being saved.");
      return;
    }
    busy = true;
    status.setText("");
    try {
      const current = find()!;
      const updated: { -readonly [K in keyof ValueOption]: ValueOption[K] } = { ...current.option };
      const typed: Record<(typeof TEXT_FIELDS)[number], string> = {
        guidance: guidance.value, label: label.value.trim(), description: description.value.trim(),
        color: color.value.trim(), icon: icon.value.trim(),
      };
      // An empty field is left out rather than stored as "".
      for (const key of TEXT_FIELDS) {
        if (typed[key]) updated[key] = typed[key];
        else delete updated[key];
      }
      if (archived.checked || current.option.archived !== undefined) {
        updated.archived = archived.checked;
      }
      await context.save(updateProperty(context.snapshot().payload, {
        ...current.property,
        options: current.property.options.map((entry) => entry.id === updated.id ? updated : entry),
      }));
      status.setText("Saved.");
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      busy = false;
    }
  });
}
