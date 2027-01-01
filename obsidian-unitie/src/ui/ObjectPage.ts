import type { Dictionary, ObjectDefinition, PropertyDefinition, PropertyUsage } from "../domain/Model";
import { removeObject } from "../domain/Delete";
import { effectiveSchema } from "../domain/Schema";
import { confirmDelete } from "./Confirm";
import { renderDraft } from "./Draft";
import { renderRow } from "./List";
import { renderObjectForm } from "./ObjectForm";
import type { PageContext, Route } from "./routes";
import { renderUsageForm } from "./UsageForm";

const message = (error: unknown): string => error instanceof Error ? error.message : String(error);

/**
 * One object's schema, or the base schema (id ""). Each part re-renders on its own, so text typed
 * into another part (the template above all) stays in its field.
 */
export function renderObjectPage(
  container: HTMLElement,
  context: PageContext,
  route: Extract<Route, { page: "object" }>,
): void {
  const find = (): ObjectDefinition | undefined =>
    context.snapshot().payload.objects.find((entry) => entry.id === route.id);
  const isBase = route.id === "";
  if (!isBase && !find()) {
    container.createEl("p", { text: "This object was not found." });
    return;
  }

  let busy = false;
  /** One write at a time, always on top of the stored dictionary. */
  async function save(change: (dictionary: Dictionary) => Dictionary): Promise<void> {
    if (busy) throw new Error("A change is already being saved.");
    busy = true;
    try {
      await context.save(change(context.snapshot().payload));
    } finally {
      busy = false;
    }
  }

  const localUsages = (dictionary: Dictionary): readonly PropertyUsage[] =>
    isBase ? dictionary.base : find()!.properties;
  const effective = (): PropertyUsage[] => {
    const dictionary = context.snapshot().payload;
    return isBase ? [...dictionary.base] : effectiveSchema(dictionary, find()!);
  };
  const saveUsages = (change: (local: readonly PropertyUsage[]) => readonly PropertyUsage[]): Promise<void> =>
    save((dictionary) => {
      const next = change(localUsages(dictionary));
      return isBase
        ? { ...dictionary, base: next }
        : { ...dictionary, objects: dictionary.objects.map((entry) =>
          entry.id === route.id ? { ...entry, properties: next } : entry) };
    });

  const summary = container.createDiv();
  const editHolder = container.createDiv();
  container.createEl("h2", { text: "Properties" });
  if (isBase) {
    const names = context.snapshot().payload.objects.map((entry) => entry.name);
    container.createEl("p", {
      text: names.length ? `Affects ${names.join(", ")}.` : "Applies to future objects.", cls: "unitie-hint",
    });
  }
  const status = container.createDiv({ attr: { role: "status" } });
  const addForm = container.createEl("form");
  addForm.hidden = true;
  const hint = container.createEl("p", { text: "No properties yet.", cls: "unitie-hint" });
  const list = container.createEl("ul", { cls: "unitie-rows unitie-properties" });

  /** Open usage forms; they move with their row, so a re-render keeps what was typed. */
  const drafts = new Map<string, HTMLElement>();

  function openUsage(parent: HTMLElement, definition: PropertyDefinition, usage: PropertyUsage): void {
    const holder = parent.createDiv({ cls: "unitie-usage-draft" });
    drafts.set(usage.ref, holder);
    renderUsageForm(holder, definition, usage, async (updated) => {
      await saveUsages((local) => local.some((entry) => entry.ref === updated.ref)
        ? local.map((entry) => entry.ref === updated.ref
          ? { ...updated, ...(entry.position === undefined ? {} : { position: entry.position }) }
          : entry)
        : [...local, updated]);
      drafts.delete(updated.ref);
      status.setText("");
      renderProperties({ ref: updated.ref });
    });
  }

  function renderProperties(focus?: { ref: string; step?: -1 | 1 }): void {
    list.empty();
    const dictionary = context.snapshot().payload;
    const usages = effective();
    hint.hidden = usages.length > 0;
    for (const [index, usage] of usages.entries()) {
      const definition = dictionary.properties.find((entry) => entry.id === usage.ref);
      if (!definition) continue;
      const row = renderRow(list, {
        title: `${definition.label} (${definition.key})`,
        description: definition.description || definition.guidance,
        id: definition.id,
        onOpen: () => {
          context.memory().focus = definition.id;
          context.go({ page: "property", id: definition.id, from: route });
        },
      });
      const item = row.parentElement!;
      const actions = item.createDiv({ cls: "unitie-row-actions" });
      const control = (text: string): HTMLButtonElement => actions.createEl("button", {
        text, attr: { type: "button", "aria-label": `${text}: ${definition.label}` },
      });
      const moves = ([-1, 1] as const).map((step) => {
        const button = control(step === -1 ? "Move up" : "Move down");
        button.disabled = index + step < 0 || index + step >= usages.length;
        button.addEventListener("click", () => void move(usage.ref, step));
        return button;
      });
      const edit = control("Edit usage");
      const draft = drafts.get(usage.ref);
      edit.disabled = !!draft;
      edit.addEventListener("click", () => {
        edit.disabled = true;
        openUsage(item, definition, usage);
      });
      if (draft) item.appendChild(draft);
      if (focus?.ref !== usage.ref) continue;
      if (!focus.step) row.focus({ preventScroll: true });
      else {
        const [pressed, other] = focus.step === -1 ? moves : [moves[1], moves[0]];
        (pressed.disabled ? other : pressed).focus();
      }
    }
  }

  async function move(ref: string, step: -1 | 1): Promise<void> {
    const ordered = effective();
    const index = ordered.findIndex((entry) => entry.ref === ref);
    [ordered[index], ordered[index + step]] = [ordered[index + step], ordered[index]];
    try {
      await saveUsages((local) => ordered.map((entry, position) => ({
        ...(local.find((own) => own.ref === entry.ref) ?? { ref: entry.ref }),
        position,
      })));
      status.setText("");
      renderProperties({ ref, step });
    } catch (error) {
      status.setText(message(error));
    }
  }

  const picker = addForm.createEl("label", { text: "Property to add" }).createEl("select");
  picker.createEl("option", { text: "Choose a property", value: "" });
  for (const definition of context.snapshot().payload.properties) {
    picker.createEl("option", { text: `${definition.label} (${definition.key})`, value: definition.id });
  }
  const submit = addForm.createEl("button", { text: "Add to schema", attr: { type: "submit" } });
  addForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const ref = picker.value;
    if (!ref) return;
    if (effective().some((entry) => entry.ref === ref)) {
      status.setText("This property is already in the effective schema.");
      return;
    }
    submit.disabled = true;
    try {
      await saveUsages((local) => [...local, { ref }]);
      status.setText("");
      picker.value = "";
      addForm.hidden = true;
      renderProperties({ ref });
    } catch (error) {
      status.setText(message(error));
    } finally {
      submit.disabled = false;
    }
  });

  context.action("Add property", () => {
    addForm.hidden = false;
    picker.focus();
  });

  const remembered = context.memory().focus;
  context.memory().focus = undefined;
  renderProperties(remembered ? { ref: remembered } : undefined);
  if (isBase) return;

  container.createEl("h2", { text: "Guidance" });
  const guidance = container.createEl("p");
  function renderSummary(): HTMLElement {
    const object = find()!;
    summary.empty();
    summary.createEl("p", { text: `${object.marker.key}: ${object.marker.value}`, cls: "unitie-hint" });
    guidance.setText(object.guidance || "No guidance yet.");
    const edit = summary.createEl("button", { text: "Edit object", attr: { type: "button" } });
    edit.addEventListener("click", () => {
      edit.disabled = true;
      const name = renderObjectForm(editHolder, find(), context.snapshot().payload.objects, async (updated) => {
        // The form's copy of the properties may be older than a reorder made while it was open.
        await save((dictionary) => ({ ...dictionary, objects: dictionary.objects.map((entry) =>
          entry.id === updated.id ? { ...updated, properties: entry.properties } : entry) }));
        editHolder.empty();
        renderSummary().focus();
      }, () => {
        editHolder.empty();
        edit.disabled = false;
        edit.focus();
      });
      name.focus();
    });
    return edit;
  }
  renderSummary();

  container.createEl("h2", { text: "Template" });
  const currentTemplate = () => context.snapshot().payload.templates.find((entry) => entry.objectId === route.id);
  const templateForm = container.createEl("form");
  const draftHolder = templateForm.createDiv();
  const body = templateForm.createEl("label", { text: "Markdown template" }).createEl("textarea");
  body.value = currentTemplate()?.markdown ?? "";
  const storedTemplate = body.value;
  const draft = context.memory().draft?.template;
  const read = () => ({ template: body.value });
  const changes = renderDraft(draftHolder, context.memory(), { template: storedTemplate }, read, () => {
    body.value = currentTemplate()?.markdown ?? "";
    body.focus();
  });
  body.addEventListener("input", () => changes.update());
  if (draft !== undefined) {
    body.value = draft;
    changes.update();
  }
  const saveTemplate = templateForm.createEl("button", { text: "Save template", attr: { type: "submit" } });
  const templateStatus = templateForm.createDiv({ attr: { role: "status" } });
  templateForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (saveTemplate.disabled) return;
    saveTemplate.disabled = true;
    templateStatus.setText("");
    try {
      const template = currentTemplate();
      const updated = { id: template?.id ?? crypto.randomUUID(), objectId: route.id,
        name: template?.name ?? find()!.name, markdown: body.value };
      await save((dictionary) => ({ ...dictionary, templates: template
        ? dictionary.templates.map((entry) => entry.id === template.id ? updated : entry)
        : [...dictionary.templates, updated] }));
      changes.saved({ template: updated.markdown });
      templateStatus.setText("Saved.");
    } catch (error) {
      templateStatus.setText(message(error));
    } finally {
      saveTemplate.disabled = false;
    }
  });

  const remove = container.createEl("button", {
    text: "Delete object", cls: "mod-warning", attr: { type: "button" },
  });
  const removeStatus = container.createDiv({ attr: { role: "status" } });
  remove.addEventListener("click", async () => {
    if (remove.disabled) return;
    remove.disabled = true;
    removeStatus.setText("");
    try {
      const confirmed = await confirmDelete(context.app, `Delete object "${find()!.name}"?`,
        "The object and its template are removed from the dictionary. Notes and properties are not changed.",
        context.signal);
      if (!confirmed) return;
      if (busy) throw new Error("A change is already being saved.");
      busy = true;
      try {
        await context.update((latest) => removeObject(latest, route.id));
      } finally {
        busy = false;
      }
      context.forget();
      context.go({ page: "objects" });
    } catch (error) {
      removeStatus.setText(message(error));
    } finally {
      remove.disabled = false;
      if (!context.signal.aborted) remove.focus();
    }
  });
}
