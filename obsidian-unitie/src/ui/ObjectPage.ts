import type { Dictionary, ObjectDefinition, PropertyUsage } from "../domain/Model";
import { effectiveSchema } from "../domain/Schema";
import type { PageContext, PageMemory } from "./routes";
import { renderUsageForm } from "./UsageForm";
import { renderObjectForm } from "./ObjectForm";

export function renderObjectPage(
  container: HTMLElement,
  context: PageContext,
  /** id: the schema named by the route; memory: what each schema's page remembers. */
  page: { id?: string; memory: (id: string) => PageMemory },
): void {
  let snapshot = context.snapshot();
  let selected = page.id ?? "";
  let editing = false;
  let busy = false;

  async function save(candidate: Dictionary): Promise<void> {
    if (busy) throw new Error("A change is already being saved.");
    busy = true;
    try {
      await context.save(candidate);
      snapshot = context.snapshot();
    } finally {
      busy = false;
    }
  }

  function render(): void {
    container.empty();
    const dictionary = snapshot.payload;
    const object = dictionary.objects.find((entry) => entry.id === selected);
    const scope = container.createEl("label", { text: "Schema" }).createEl("select");
    scope.createEl("option", { text: "Base schema", value: "" });
    for (const entry of dictionary.objects) scope.createEl("option", { text: entry.name, value: entry.id });
    scope.value = selected;
    if (page.memory(selected).focus === "scope") {
      page.memory(selected).focus = undefined;
      scope.focus();
    }
    scope.addEventListener("change", () => {
      page.memory(scope.value).focus = "scope";
      context.go({ page: "object", id: scope.value });
    });

    container.createEl("button", { text: "New object" }).addEventListener("click", () => {
      selected = "";
      editing = true;
      render();
    });
    if (object) {
      container.createEl("h2", { text: object.name });
      container.createEl("p", { text: `${object.marker.key}: ${object.marker.value}` });
      if (object.guidance) container.createEl("p", { text: object.guidance });
      container.createEl("button", { text: "Edit object" }).addEventListener("click", () => {
        editing = true;
        render();
      });
    }
    if (editing) {
      renderObjectForm(container.createDiv(), object, dictionary.objects, async (updated: ObjectDefinition) => {
        const objects = object
          ? dictionary.objects.map((entry) => entry.id === updated.id ? updated : entry)
          : [...dictionary.objects, updated];
        await save({ ...dictionary, objects });
        selected = updated.id;
        editing = false;
        render();
      });
    }

    if (object && !editing) {
      const template = dictionary.templates.find((entry) => entry.objectId === object.id);
      const templateForm = container.createEl("form");
      const body = templateForm.createEl("label", { text: "Markdown template" }).createEl("textarea");
      body.value = template?.markdown ?? "";
      const button = templateForm.createEl("button", { text: "Save template", attr: { type: "submit" } });
      const status = templateForm.createDiv({ attr: { role: "status" } });
      templateForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        const updated = { id: template?.id ?? crypto.randomUUID(), objectId: object.id,
          name: template?.name ?? object.name, markdown: body.value };
        try {
          await save({ ...dictionary, templates: template
            ? dictionary.templates.map((entry) => entry.id === template.id ? updated : entry)
            : [...dictionary.templates, updated] });
          render();
        } catch (error) {
          status.setText(error instanceof Error ? error.message : String(error));
          button.disabled = false;
        }
      });
    }

    const usages = object ? effectiveSchema(dictionary, object) : dictionary.base;
    const list = container.createEl("ul", { attr: { "aria-label": "Effective properties" } });
    for (const [index, usage] of usages.entries()) {
      const definition = dictionary.properties.find((entry) => entry.id === usage.ref);
      if (!definition) continue;
      const row = list.createEl("li", { text: `${definition.label} (${definition.key})` });
      for (const offset of [-1, 1] as const) {
        const move = row.createEl("button", { text: offset === -1 ? "Move property up" : "Move property down" });
        move.disabled = index + offset < 0 || index + offset >= usages.length;
        move.addEventListener("click", async () => {
          if (busy) return;
          const ordered = [...usages];
          [ordered[index], ordered[index + offset]] = [ordered[index + offset], ordered[index]];
          const entries = object?.properties ?? dictionary.base;
          const next = ordered.map((entry, position) => ({
            ...(entries.find((local) => local.ref === entry.ref) ?? { ref: entry.ref }),
            position,
          }));
          try {
            await save(object
              ? { ...dictionary, objects: dictionary.objects.map((entry) => entry.id === object.id ? { ...object, properties: next } : entry) }
              : { ...dictionary, base: next });
            render();
          } catch (error) {
            row.createEl("span", { text: error instanceof Error ? error.message : String(error), attr: { role: "alert" } });
          }
        });
      }
      const open = row.createEl("button", { text: "Open definition" });
      open.addEventListener("click", () => {
        page.memory(selected).focus = definition.id;
        context.go({ page: "property", id: definition.id, from: { page: "object", id: selected } });
      });
      if (page.memory(selected).focus === definition.id) {
        page.memory(selected).focus = undefined;
        open.focus({ preventScroll: true });
      }
      row.createEl("button", { text: "Edit usage" }).addEventListener("click", (event) => {
        (event.currentTarget as HTMLButtonElement).disabled = true;
        renderUsageForm(row, definition, usage, async (updated) => {
          const entries = object?.properties ?? dictionary.base;
          const next = entries.some((entry) => entry.ref === updated.ref)
            ? entries.map((entry) => entry.ref === updated.ref ? { ...updated, ...(entry.position === undefined ? {} : { position: entry.position }) } : entry)
            : [...entries, updated];
          await save(object
            ? { ...dictionary, objects: dictionary.objects.map((entry) =>
              entry.id === object.id ? { ...object, properties: next } : entry) }
            : { ...dictionary, base: next });
          render();
        });
      });
    }

    const form = container.createEl("form");
    const picker = form.createEl("label", { text: "Property to add" }).createEl("select");
    picker.createEl("option", { text: "Choose a property", value: "" });
    for (const definition of dictionary.properties) {
      picker.createEl("option", { text: `${definition.label} (${definition.key})`, value: definition.id });
    }
    const impact = form.createEl("p");
    if (!object) {
      impact.setText(dictionary.objects.length
        ? `Affects ${dictionary.objects.map((entry) => entry.name).join(", ")}.`
        : "Applies to future objects.");
    }
    const submit = form.createEl("button", { text: "Add to schema", attr: { type: "submit" } });
    const status = form.createDiv({ attr: { role: "status" } });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!picker.value || busy) return;
      if (usages.some((entry) => entry.ref === picker.value)) {
        status.setText("This property is already in the effective schema.");
        return;
      }
      const usage: PropertyUsage = { ref: picker.value };
      submit.disabled = true;
      try {
        await save(object
          ? { ...dictionary, objects: dictionary.objects.map((entry) =>
            entry.id === object.id ? { ...entry, properties: [...entry.properties, usage] } : entry) }
          : { ...dictionary, base: [...dictionary.base, usage] });
        render();
      } catch (error) {
        status.setText(error instanceof Error ? error.message : String(error));
      } finally {
        submit.disabled = false;
      }
    });
  }

  if (selected && !snapshot.payload.objects.some((entry) => entry.id === selected)) {
    container.createEl("p", { text: "This object was not found." });
    return;
  }
  render();
}
