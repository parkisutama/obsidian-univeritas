import { Modal, TFolder, parseYaml, stringifyYaml, type App, type TFile } from "obsidian";
import { composeNote, ensuredProperties, ensureFrontmatter } from "../domain/Compose";
import type { Dictionary, ObjectDefinition } from "../domain/Model";
import { assertFree, createNote, noteTarget } from "../platform/CreateNote";
import { createFromTemplate, templateFile, templaterAvailable } from "../platform/Templater";
import { suggestFolders } from "./FolderSuggest";
import type { PageContext } from "./routes";

export function renderCreateDialog(
  container: HTMLElement,
  app: App,
  dictionary: Dictionary,
  context: Pick<PageContext, "action" | "go" | "signal" | "closeSettings">,
  options: { objectId?: string; onCreated?: (file: TFile) => void; localPreview?: boolean } = {},
): void {
  if (!dictionary.objects.length) {
    container.createEl("p", { text: "Create an object first." });
    container.createEl("button", { text: "Go to Objects", attr: { type: "button" } })
      .addEventListener("click", () => context.go({ page: "objects" }));
    return;
  }
  const form = container.createEl("form");
  const object = form.createEl("label", { text: "Object" }).createEl("select", { cls: "dropdown" });
  for (const item of dictionary.objects) object.createEl("option", { text: item.name, value: item.id });
  const grid = form.createDiv({ cls: "unitie-grid" });
  const noteName = grid.createEl("label", { text: "Note name" }).createEl("input", { attr: { type: "text", required: "" } });
  const folderLabel = grid.createEl("label", { text: "Folder" });
  const folder = folderLabel.createEl("input", { attr: { type: "text", autocomplete: "off" } });
  folderLabel.createEl("small", { text: "Optional. Empty means Obsidian's default location for new notes. "
    + "A Templater template may move the note itself (tp.file.move), and it is left where the template puts it." });
  suggestFolders(app, folder, context.signal);

  /** The checked path of the note the two fields name; "/" is the vault root. */
  function chosenPath(): string {
    const name = noteName.value.trim();
    if (!name || /[/\\]/.test(name)) throw new Error("Enter a note name without folders.");
    const typed = folder.value.trim();
    const parent = typed || app.fileManager.getNewFileParent(app.workspace.getActiveFile?.()?.path ?? "").path;
    const trimmed = parent.replace(/^\/+|\/+$/g, "");
    return noteTarget(trimmed ? `${trimmed}/${name}` : name);
  }
  const notice = form.createDiv({ attr: { role: "status" } });
  const templateField = form.createEl("label", { text: "Markdown template" });
  const template = templateField.createEl("textarea", { attr: { rows: "8" } });

  /** How the chosen object's note is made: its Templater file, or the built-in template and why. */
  function source(definition: ObjectDefinition | undefined): { file?: string; problem?: string } {
    const file = definition?.templaterFile;
    if (!file) return {};
    if (!templaterAvailable(app)) return { problem: "Templater is not available." };
    if (!templateFile(app, file)) return { problem: `The Templater template ${file} was not found.` };
    return { file };
  }

  function populateTemplate(): void {
    const definition = dictionary.objects.find((entry) => entry.id === object.value);
    const { file, problem } = source(definition);
    const configuredFolder = definition?.outputFolder;
    const folderItem = configuredFolder ? app.vault.getAbstractFileByPath(configuredFolder) : undefined;
    const validFolder = !!configuredFolder && folderItem instanceof TFolder;
    folder.value = validFolder ? configuredFolder : "";
    const folderProblem = configuredFolder && !validFolder
      ? `Configured folder ${configuredFolder} is unavailable. The note will use Obsidian's default location unless you choose another folder.`
      : "";
    notice.setText([problem ? `${problem} The Markdown template below is used instead.` : "", folderProblem].filter(Boolean).join(" "));
    templateField.hidden = !!file;
    template.value = dictionary.templates.find((entry) => entry.objectId === object.value)?.markdown ?? "";
  }
  object.addEventListener("change", () => {
    confirm.empty();
    populateTemplate();
  });
  // The first option is what the select shows before any change.
  object.value = dictionary.objects.some((entry) => entry.id === options.objectId)
    ? options.objectId! : dictionary.objects[0].id;
  const confirm = form.createEl("div");
  const status = form.createDiv({ attr: { role: "status" } });
  populateTemplate();
  let creating = false;
  const openCreated = async (file: TFile, differs: string[] = []): Promise<void> => {
    options.onCreated?.(file);
    confirm.empty();
    status.setText(`Created ${file.path}.${differs.length ? ` Different from the defaults: ${differs.join("; ")}.` : ""}`);
    await app.workspace.getLeaf("tab").openFile(file);
    context.closeSettings?.();
  };
  function previewTemplater(definition: ObjectDefinition, file: string, target: string): void {
    confirm.createEl("p", { text: `Note: ${target}` });
    confirm.createEl("p", { text: `Templater template: ${file}` });
    confirm.createEl("p", { text: "The template runs when you create the note. Unitie then ensures these properties, keeping values the template sets:" });
    const list = confirm.createEl("ul");
    for (const { key, initial } of ensuredProperties(dictionary, definition)) {
      list.createEl("li", { text: `${key}: ${initial === undefined ? "empty" : JSON.stringify(initial)}` });
    }
    const create = confirm.createEl("button", { text: "Create note", cls: "mod-cta", attr: { type: "button" } });
    confirm.scrollIntoView({ block: "nearest" });
    create.addEventListener("click", async () => {
      create.disabled = true;
      creating = true;
      try {
        await createWithTemplater(definition, file, target);
      } catch (error) {
        status.setText(error instanceof Error ? error.message : String(error));
      } finally {
        creating = false;
        create.disabled = false;
      }
    });
  }

  /** Nothing is deleted on failure; the message names what was left behind. */
  async function createWithTemplater(definition: ObjectDefinition, path: string, target: string): Promise<void> {
    status.setText("");
    const chosen = templateFile(app, path);
    if (!chosen) throw new Error(`The Templater template ${path} was not found.`);
    await assertFree(app.vault, target);
    let file;
    let cause = "";
    try {
      file = await createFromTemplate(app, chosen, target);
    } catch (error) {
      cause = ` ${error instanceof Error ? error.message : String(error)}`;
    }
    if (!file) {
      const left = await app.vault.adapter.exists(target);
      throw new Error(`Templater did not create the note. ${left ? "A file was left" : "No file was found"} at ${target}.${cause}`);
    }
    let differs: string[] = [];
    try {
      await app.fileManager.processFrontMatter(file, (frontmatter) => {
        differs = ensureFrontmatter(dictionary, definition, frontmatter as Record<string, unknown>);
      });
    } catch (error) {
      throw new Error(`${file.path} was created, but its properties could not be updated: ${
        error instanceof Error ? error.message : String(error)}`);
    }
    await openCreated(file, differs);
  }

  // The header button is outside the form; requestSubmit keeps the required-path check.
  if (options.localPreview) {
    form.createEl("button", { text: "Preview note", attr: { type: "submit" } });
  } else context.action("Preview note", () => form.requestSubmit());
  const yaml = { parse: parseYaml, stringify: stringifyYaml };
  form.addEventListener("input", () => confirm.empty());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (creating) return;
    confirm.empty();
    try {
      const definition = dictionary.objects.find((entry) => entry.id === object.value);
      if (!definition) throw new Error("Create an object schema first.");
      const pathAtPreview = chosenPath();
      const { file } = source(definition);
      if (file) {
        previewTemplater(definition, file, pathAtPreview);
        return;
      }
      const markdownTemplate = template.value;
      const chosen = new Map<string, "schema" | "template">();
      const compose = () => composeNote(dictionary, definition, markdownTemplate, yaml, (conflict) =>
        conflict.key === definition.marker.key ? "schema" : chosen.get(conflict.key));
      const first = compose();
      confirm.createEl("p", { text: `Note: ${pathAtPreview}` });
      const content = confirm.createEl("pre", { text: first.markdown });
      const warning = confirm.createEl("p", { attr: { role: "status" } });
      const warn = (missing: readonly string[]) => warning.setText(missing.length
        ? `Recommended but empty: ${missing.join(", ")}. You can still create the note.` : "");
      warn(first.missing);
      for (const conflict of first.conflicts) {
        const row = confirm.createDiv({ cls: "unitie-conflict" });
        row.createEl("strong", { text: conflict.key });
        row.createDiv({ text: `Schema: ${JSON.stringify(conflict.schemaValue)}` });
        row.createDiv({ text: `Template: ${JSON.stringify(conflict.templateValue)}` });
        if (conflict.key === definition.marker.key) {
          row.createDiv({ text: "Object marker uses the schema value.", cls: "unitie-hint" });
          continue;
        }
        const select = row.createEl("select", { cls: "dropdown", attr: { "aria-label": `Choose value for ${conflict.key}` } });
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
      const create = confirm.createEl("button", { text: "Create note", cls: "mod-cta", attr: { type: "button" } });
      create.disabled = !resolved();
      confirm.scrollIntoView({ block: "nearest" });
      create.addEventListener("click", async () => {
        create.disabled = true;
        creating = true;
        try {
          const file = await createNote(app.vault, pathAtPreview, compose().markdown);
          await openCreated(file);
        } catch (error) {
          status.setText(error instanceof Error ? error.message : String(error));
        } finally {
          creating = false;
          create.disabled = !resolved();
        }
      });
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    }
  });
}

/** Open the regular create preview in a modal for a selected editor object type. */
export function openObjectCreateDialog(
  app: App,
  dictionary: Dictionary,
  object: ObjectDefinition,
  onCreated: (file: TFile) => void,
  lifecycle?: AbortSignal,
): void {
  class ObjectCreateModal extends Modal {
    private controller?: AbortController;
    private detachLifecycle: () => void = () => {};
    constructor() { super(app); }
    onOpen(): void {
      if (lifecycle?.aborted) { this.close(); return; }
      if (lifecycle) {
        const close = () => this.close();
        lifecycle.addEventListener("abort", close, { once: true });
        this.detachLifecycle = () => lifecycle.removeEventListener("abort", close);
      }
      this.titleEl.setText(`Create ${object.name}`);
      // The shared layout classes are scoped to .unitie-view.
      this.contentEl.addClass("unitie-view");
      this.controller = new AbortController();
      renderCreateDialog(this.contentEl, app, dictionary, {
        action: () => undefined,
        go: () => undefined,
        signal: this.controller.signal,
        closeSettings: () => this.close(),
      }, { objectId: object.id, onCreated, localPreview: true });
    }
    onClose(): void {
      this.detachLifecycle();
      this.detachLifecycle = () => {};
      this.controller?.abort();
      this.controller = undefined;
      this.contentEl.empty();
    }
  }
  new ObjectCreateModal().open();
}
