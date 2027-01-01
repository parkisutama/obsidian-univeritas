import type { App } from "obsidian";
import { auditDictionary, type AuditFinding } from "../domain/Audit";
import type { Dictionary } from "../domain/Model";
import { scanMetadata } from "../platform/MetadataIndex";

const TITLES: Record<AuditFinding["kind"], string> = {
  "unknown-key": "Property not in the dictionary",
  "type-mismatch": "Wrong value type",
  "unknown-value": "Unlisted value",
  "recommended-empty": "Recommended but empty",
  "missing-documentation": "Missing description",
  "unused-property": "Property not used by any schema",
};
const SHOWN = 50;

/** One group per problem and property, largest first, so a large vault stays readable. */
export function groupFindings(findings: readonly AuditFinding[]): { title: string; lines: string[] }[] {
  const groups = new Map<string, { name: string; lines: string[] }>();
  for (const finding of findings) {
    const subject = "key" in finding ? finding.key : finding.name;
    const name = `${TITLES[finding.kind]}: ${subject}`;
    const group = groups.get(name) ?? { name, lines: [] };
    const detail = finding.kind === "unknown-value" ? String(finding.value)
      : finding.kind === "type-mismatch" ? `${finding.actual} instead of ${finding.expected}` : "";
    group.lines.push("path" in finding ? [detail, finding.path].filter(Boolean).join(" · ") : subject);
    groups.set(name, group);
  }
  return [...groups.values()].sort((a, b) => b.lines.length - a.lines.length)
    .map(({ name, lines }) => ({ title: `${name} (${lines.length})`, lines }));
}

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
      const findings = results.createDiv({ attr: { "aria-label": "Audit findings" } });
      for (const group of groupFindings(report.findings)) {
        const details = findings.createEl("details");
        details.createEl("summary", { text: group.title });
        const list = details.createEl("ul");
        for (const line of group.lines.slice(0, SHOWN)) list.createEl("li", { text: line });
        if (group.lines.length > SHOWN) details.createEl("p", { text: `${group.lines.length - SHOWN} more not shown.` });
      }
    } catch (error) {
      if (!signal.aborted) status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
    }
  });
}
