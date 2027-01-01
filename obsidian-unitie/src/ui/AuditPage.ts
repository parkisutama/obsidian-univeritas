import type { App } from "obsidian";
import { auditDictionary } from "../domain/Audit";
import type { Dictionary } from "../domain/Model";
import { scanMetadata } from "../platform/MetadataIndex";

export function renderAuditPage(container: HTMLElement, app: App, dictionary: Dictionary, signal: AbortSignal): void {
  const button = container.createEl("button", { text: "Scan vault" });
  const status = container.createDiv({ attr: { role: "status" } });
  const results = container.createDiv();
  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    results.empty();
    try {
      const notes = await scanMetadata(app, (done, total) => status.setText(`Scanning ${done} of ${total} notes`), signal);
      if (signal.aborted) return;
      const report = auditDictionary(dictionary, notes, true);
      status.setText(`Scanned ${report.scannedNoteCount} notes.`);
      const counts = results.createEl("ul", { attr: { "aria-label": "Property usage" } });
      for (const property of report.properties) {
        counts.createEl("li", { text: `${property.key}: ${property.schemaCount} schema uses, ${property.noteCount} notes` });
      }
      const findings = results.createEl("ul", { attr: { "aria-label": "Audit findings" } });
      for (const finding of report.findings) {
        const where = "path" in finding ? finding.path : "";
        const key = "key" in finding ? finding.key : finding.name;
        const value = "value" in finding ? ` (${String(finding.value)})` : "";
        findings.createEl("li", { text: `${finding.kind}: ${key}${value}${where ? ` · ${where}` : ""}` });
      }
    } catch (error) {
      if (!signal.aborted) status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
    }
  });
}
