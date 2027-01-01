import type { App } from "obsidian";
import { auditDictionary, inferStorage, type AuditFinding, type AuditNote } from "../domain/Audit";
import { addProperty } from "../domain/Dictionary";
import type { Snapshot } from "../platform/Store";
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
export function groupFindings(findings: readonly AuditFinding[]): { title: string; lines: string[]; unknownKey?: string }[] {
  const groups = new Map<string, { name: string; lines: string[]; unknownKey?: string }>();
  for (const finding of findings) {
    const subject = "key" in finding ? finding.key : finding.name;
    const name = `${TITLES[finding.kind]}: ${subject}`;
    const group = groups.get(name) ?? { name, lines: [], ...(finding.kind === "unknown-key" ? { unknownKey: finding.key } : {}) };
    const detail = finding.kind === "unknown-value" ? String(finding.value)
      : finding.kind === "type-mismatch" ? `${finding.actual} instead of ${finding.expected}` : "";
    group.lines.push("path" in finding ? [detail, finding.path].filter(Boolean).join(" · ") : subject);
    groups.set(name, group);
  }
  return [...groups.values()].sort((a, b) => b.lines.length - a.lines.length)
    .map(({ name, ...group }) => ({ ...group, title: `${name} (${group.lines.length})` }));
}

export function renderAuditPage(
  container: HTMLElement,
  app: App,
  initial: Snapshot<Dictionary>,
  commit: (base: Snapshot<Dictionary>, candidate: Dictionary) => Promise<Snapshot<Dictionary>>,
  signal: AbortSignal,
): void {
  let snapshot = initial;
  let notes: readonly AuditNote[] = [];
  let adding = false;
  const button = container.createEl("button", { text: "Scan vault" });
  const status = container.createDiv({ attr: { role: "status" } });
  const results = container.createDiv();

  async function adopt(key: string): Promise<void> {
    if (adding) return;
    adding = true;
    try {
      const values = notes.flatMap((note) => key in note.frontmatter ? [note.frontmatter[key]] : []);
      snapshot = await commit(snapshot,
        addProperty(snapshot.payload, key, key, undefined, inferStorage(key, values)));
      show();
      status.setText(`Added ${key} to the dictionary.`);
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      adding = false;
    }
  }

  function show(): void {
    results.empty();
    const report = auditDictionary(snapshot.payload, notes, true);
    status.setText(`Scanned ${report.scannedNoteCount} notes.`);
    const counts = results.createEl("ul");
    for (const property of report.properties) {
      counts.createEl("li", { text: `${property.key}: ${property.schemaCount} schema uses, ${property.noteCount} notes` });
    }
    const findings = results.createDiv();
    for (const group of groupFindings(report.findings)) {
      const row = findings.createDiv();
      const details = row.createEl("details");
      details.createEl("summary", { text: group.title });
      const list = details.createEl("ul");
      for (const line of group.lines.slice(0, SHOWN)) list.createEl("li", { text: line });
      if (group.lines.length > SHOWN) details.createEl("p", { text: `${group.lines.length - SHOWN} more not shown.` });
      const key = group.unknownKey;
      if (key !== undefined) {
        row.createEl("button", { text: "Add to dictionary" }).addEventListener("click", () => adopt(key));
      }
    }
  }

  button.addEventListener("click", async () => {
    if (button.disabled) return;
    button.disabled = true;
    results.empty();
    try {
      const found = await scanMetadata(app, (done, total) => status.setText(`Scanning ${done} of ${total} notes`), signal);
      if (signal.aborted) return;
      notes = found;
      show();
    } catch (error) {
      if (!signal.aborted) status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
    }
  });
}
