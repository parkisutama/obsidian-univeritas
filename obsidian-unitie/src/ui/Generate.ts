import type { App } from "obsidian";
import { generateMarkdown } from "../domain/Markdown";
import type { Dictionary } from "../domain/Model";
import { writeDocumentation } from "../platform/WriteDocs";

export function renderGenerator(container: HTMLElement, app: App, directory: string | undefined, dictionary: Dictionary): void {
  const folder = container.createEl("label", { text: "Documentation folder" }).createEl("input");
  folder.value = "Unitie Documentation";
  const copies = container.createEl("label", { text: "Create a copy when a page was edited" }).createEl("input", { attr: { type: "checkbox" } });
  const status = container.createDiv({ attr: { role: "status" } });
  const button = container.createEl("button", { text: "Generate Markdown" });
  button.addEventListener("click", async () => {
    if (button.disabled || !directory) return;
    button.disabled = true;
    try {
      const result = await writeDocumentation(app.vault, directory, folder.value, generateMarkdown(dictionary), copies.checked);
      status.setText(`Wrote ${result.written.length} pages.${result.conflicts.length ? ` Preserved: ${result.conflicts.join(", ")}.` : ""}`);
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
    }
  });
}
