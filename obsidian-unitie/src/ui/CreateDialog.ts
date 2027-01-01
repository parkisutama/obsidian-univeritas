import { parseYaml, stringifyYaml, type App } from "obsidian";
import { composeNote } from "../domain/Compose";
import type { Dictionary } from "../domain/Model";
import { createNote } from "../platform/CreateNote";

export function renderCreateDialog(container: HTMLElement, app: App, dictionary: Dictionary): void {
  const form = container.createEl("form");
  const object = form.createEl("label", { text: "Object" }).createEl("select");
  for (const item of dictionary.objects) object.createEl("option", { text: item.name, value: item.id });
  const path = form.createEl("label", { text: "Note path" }).createEl("input", { attr: { required: "" } });
  const template = form.createEl("label", { text: "Markdown template" }).createEl("textarea");
  function populateTemplate(): void {
    template.value = dictionary.templates.find((entry) => entry.objectId === object.value)?.markdown ?? "";
  }
  object.addEventListener("change", populateTemplate);
  populateTemplate();
  const confirm = form.createEl("div");
  const status = form.createDiv({ attr: { role: "status" } });
  const preview = form.createEl("button", { text: "Preview note", attr: { type: "submit" } });
  const yaml = { parse: parseYaml, stringify: stringifyYaml };
  form.addEventListener("input", () => confirm.empty());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    confirm.empty();
    try {
      const definition = dictionary.objects.find((entry) => entry.id === object.value);
      if (!definition) throw new Error("Create an object schema first.");
      const pathAtPreview = path.value;
      const markdownTemplate = template.value;
      const chosen = new Map<string, "schema" | "template">();
      const compose = () => composeNote(dictionary, definition, markdownTemplate, yaml, (conflict) =>
        conflict.key === definition.marker.key ? "schema" : chosen.get(conflict.key));
      const first = compose();
      const content = confirm.createEl("pre", { text: first.markdown });
      const warning = confirm.createEl("p", { attr: { role: "status" } });
      const warn = (missing: readonly string[]) => warning.setText(missing.length
        ? `Recommended but empty: ${missing.join(", ")}. You can still create the note.` : "");
      warn(first.missing);
      for (const conflict of first.conflicts) {
        const row = confirm.createEl("p", { text: `${conflict.key}: schema ${JSON.stringify(conflict.schemaValue)}, template ${JSON.stringify(conflict.templateValue)}` });
        if (conflict.key === definition.marker.key) {
          row.appendText(" · Object marker uses the schema value.");
          continue;
        }
        const select = row.createEl("select", { attr: { "aria-label": `Choose value for ${conflict.key}` } });
        select.createEl("option", { text: "Choose a value", value: "" });
        select.createEl("option", { text: "Use schema", value: "schema" });
        select.createEl("option", { text: "Use template", value: "template" });
        select.addEventListener("input", (change) => {
          change.stopPropagation();
          if (select.value === "schema" || select.value === "template") chosen.set(conflict.key, select.value);
          else chosen.delete(conflict.key);
          const next = compose();
          content.setText(next.markdown);
          warn(next.missing);
          create.disabled = !resolved();
        });
      }
      const resolved = () => first.conflicts.every((conflict) => conflict.key === definition.marker.key || chosen.has(conflict.key));
      const create = confirm.createEl("button", { text: "Create note", attr: { type: "button" } });
      create.disabled = !resolved();
      create.addEventListener("click", async () => {
        create.disabled = true;
        preview.disabled = true;
        try {
          const file = await createNote(app.vault, pathAtPreview, compose().markdown);
          confirm.empty();
          status.setText(`Created ${file.path}.`);
          await app.workspace.getLeaf("tab").openFile(file);
        } catch (error) {
          status.setText(error instanceof Error ? error.message : String(error));
        } finally {
          preview.disabled = false;
          create.disabled = !resolved();
        }
      });
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    }
  });
}
