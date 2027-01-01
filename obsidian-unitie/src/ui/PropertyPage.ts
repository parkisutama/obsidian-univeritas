import { usedBy } from "../domain/Dictionary";
import type { PropertyDefinition, ValueOption } from "../domain/Model";
import { moveOption, updateProperty } from "../domain/Options";
import { renderColorDot } from "./ColorPicker";
import { keepForm, renderDraft, saveOnEnter, type DraftValues } from "./Draft";
import { renderIcon, renderIconPicker } from "./IconPicker";
import { renderRow } from "./List";
import type { PageContext, Route } from "./routes";

const STORAGE_TYPES = ["text", "list", "tags", "number", "date", "datetime", "checkbox"];
const EDITORS = [...STORAGE_TYPES, "select", "multi-select", "relation", "progress"];
const TEXT_FIELDS = ["description", "guidance", "icon"] as const;

export function renderPropertyPage(
  container: HTMLElement,
  context: PageContext,
  route: Extract<Route, { page: "property" }>,
): void {
  const find = (): PropertyDefinition | undefined =>
    context.snapshot().payload.properties.find((entry) => entry.id === route.id);
  const property = find();
  if (!property) {
    container.createEl("p", { text: "This property was not found." });
    return;
  }

  const status = container.createDiv({ attr: { role: "status" } });
  const draftHolder = container.createDiv();
  const summary = container.createDiv();
  container.createEl("h2", { text: "Values" });
  const hint = container.createEl("p", { cls: "unitie-hint" });
  const list = container.createEl("ul", { cls: "unitie-rows unitie-values" });
  const addForm = container.createEl("form");
  const value = addForm.createEl("label", { text: "New value" }).createEl("input", { attr: { autocomplete: "off" } });
  addForm.createEl("button", { text: "Add option", attr: { type: "submit" } });
  const addStatus = addForm.createDiv({ attr: { role: "status" } });
  const newValue = keepForm(context.memory(), "new-value", { value }, addForm);

  const settings = container.createEl("details");
  settings.createEl("summary", { text: "Settings" });
  const fields = settings.createDiv({ cls: "unitie-fields" });
  const label = fields.createEl("label", { text: "Display label" }).createEl("input");
  label.value = property.label;
  const description = fields.createEl("label", { text: "Description" }).createEl("textarea");
  description.value = property.description ?? "";
  const guidance = fields.createEl("label", { text: "Guidance" }).createEl("textarea");
  guidance.value = property.guidance ?? "";
  const draft = context.memory().draft;
  const icon = renderIconPicker(fields, context.app, draft?.icon ?? property.icon ?? "", () => changes.update());
  const storage = fields.createEl("label", { text: "Storage type" }).createEl("select");
  for (const type of STORAGE_TYPES) storage.createEl("option", { value: type, text: type });
  storage.value = property.storage;
  const editor = fields.createEl("label", { text: "Editor" }).createEl("select");
  for (const type of EDITORS) editor.createEl("option", { value: type, text: type });
  editor.value = property.editor;

  const inputs = { label, description, guidance, storage, editor };
  const read = (): DraftValues => ({
    label: label.value, description: description.value, guidance: guidance.value,
    icon: icon.value, storage: storage.value, editor: editor.value,
  });
  // Read back from the fields, which may normalize what was stored (line breaks).
  let savedSettings: DraftValues = { ...read(), icon: property.icon ?? "" };
  const settingsChanged = (): boolean => JSON.stringify(read()) !== JSON.stringify(savedSettings);
  const changes = renderDraft(draftHolder, context.memory(), savedSettings, read,
    () => context.go(route));
  for (const [name, input] of Object.entries(inputs)) {
    if (draft?.[name] !== undefined) input.value = draft[name];
    for (const type of ["input", "change"]) input.addEventListener(type, () => changes.update());
  }
  if (draft) {
    settings.open = true;
    changes.update();
  }

  let busy = false;
  /** One write at a time, always on top of the stored definition, never the unsaved settings. */
  async function save(
    change: (stored: PropertyDefinition) => PropertyDefinition,
    report: HTMLElement = status,
  ): Promise<boolean> {
    if (busy) {
      report.setText("A change is already being saved.");
      return false;
    }
    busy = true;
    report.setText("");
    try {
      await context.save(updateProperty(context.snapshot().payload, change(find()!)));
      report.setText("");
      return true;
    } catch (error) {
      report.setText(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      busy = false;
    }
  }

  function renderSummary(): void {
    summary.empty();
    const current = find()!;
    const users = usedBy(context.snapshot().payload, current.id);
    summary.createEl("p", { text: current.description || current.guidance || "No description yet." });
    summary.createEl("p", { text: `Key: ${current.key}`, cls: "unitie-hint" });
    summary.createEl("p", { text: users.length ? `Used by: ${users.join(", ")}` : "No objects use this property.", cls: "unitie-hint" });
  }

  function open(optionId: string): void {
    context.memory().focus = optionId;
    context.go({ page: "value", propertyId: route.id, optionId, from: route.from });
  }

  function renderValues(focus?: { id: string; step?: -1 | 1 }): void {
    list.empty();
    const current = find()!;
    const choices = current.editor === "select" || current.editor === "multi-select";
    addForm.hidden = !choices;
    hint.hidden = current.options.length > 0;
    hint.setText(choices ? "No values yet." : "Choose the select or multi-select editor under Settings to add values.");
    for (const [index, option] of current.options.entries()) {
      const name = option.label || option.value || "New value";
      const row = renderRow(list, {
        title: name, description: option.description || option.guidance,
        badge: option.archived ? "Archived" : undefined, id: option.id, onOpen: () => open(option.id),
        mark: (button) => {
          if (option.color) renderColorDot(button, option.color);
          if (option.icon) renderIcon(button, option.icon);
        },
      });
      const moves = ([-1, 1] as const).map((step) => {
        const text = step === -1 ? "Move up" : "Move down";
        const button = row.parentElement!.createEl("button", { text, attr: { type: "button", "aria-label": `${text}: ${name}` } });
        button.disabled = index + step < 0 || index + step >= current.options.length;
        button.addEventListener("click", async () => {
          if (await save((stored) => moveOption(stored, option.id, step))) renderValues({ id: option.id, step });
        });
        return button;
      });
      if (focus?.id !== option.id) continue;
      if (!focus.step) row.focus({ preventScroll: true });
      else {
        const [pressed, other] = focus.step === -1 ? moves : [moves[1], moves[0]];
        (pressed.disabled ? other : pressed).focus();
      }
    }
  }

  addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submitted = newValue.read();
    const entered = value.value.trim();
    const option: ValueOption = { id: crypto.randomUUID(), value: entered };
    const saved = await save((stored) => {
      // Adding leaves the page, which would drop them.
      if (settingsChanged()) throw new Error("Save or discard your settings changes before adding a value.");
      if (!entered) throw new Error("Enter a value.");
      if (stored.options.some((entry) => entry.value === entered)) throw new Error("This value already exists.");
      return { ...stored, options: [...stored.options, option] };
    }, addStatus);
    if (!saved) return;
    newValue.saved(submitted);
    open(option.id);
  });

  const saveButton = context.action("Save", async () => {
    const submitted = read();
    const saved = await save((stored) => {
      if (!label.value.trim()) throw new Error("Display label is required.");
      const updated = {
        ...stored, label: label.value.trim(),
        storage: storage.value as PropertyDefinition["storage"], editor: editor.value as PropertyDefinition["editor"],
      };
      const typed = { description: description.value.trim(), guidance: guidance.value, icon: icon.value };
      // An empty field is left out rather than stored as "".
      for (const key of TEXT_FIELDS) {
        if (typed[key]) updated[key] = typed[key];
        else delete updated[key];
      }
      return updated;
    });
    if (!saved) return;
    savedSettings = submitted;
    changes.saved(submitted);
    renderSummary();
    renderValues();
    status.setText(!addForm.hidden && value.value.trim()
      ? "Settings saved. The new value was not added: press Add option." : "Saved.");
  });

  saveOnEnter(label, saveButton);
  renderSummary();
  const remembered = context.memory().focus;
  context.memory().focus = undefined;
  renderValues(remembered ? { id: remembered } : undefined);
}
