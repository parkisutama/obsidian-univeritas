import { setIcon, type App } from "obsidian";
import { auditDictionary, inferStorage, type AuditFinding, type AuditNote } from "../domain/Audit";
import { addProperty, findProperty } from "../domain/Dictionary";
import type { Snapshot } from "../platform/Store";
import type { Dictionary } from "../domain/Model";
import type { PageContext } from "./routes";
import { scanMetadata } from "../platform/MetadataIndex";

type Kind = AuditFinding["kind"];

// Order is the order of the sections: what the user can act on comes first.
const KINDS: Record<Kind, { title: string; hint: string }> = {
  "unknown-key": { title: "Property not in the dictionary", hint: "Found in notes. Add the ones you want to manage." },
  "type-mismatch": { title: "Wrong value type", hint: "The note value does not match the property's storage type." },
  "unknown-value": { title: "Unlisted value", hint: "Used in notes but not one of the property's options." },
  "recommended-empty": { title: "Recommended but empty", hint: "The schema recommends filling these in." },
  "missing-documentation": { title: "Missing description", hint: "Add a description or guidance so others know what it means." },
  "unused-property": { title: "Property not used by any schema", hint: "Defined, but no object includes it." },
};
const SHOWN = 50;

export interface FindingGroup {
  readonly kind: Kind;
  readonly subject: string;
  /** Set when the findings are about an object rather than a property. */
  readonly objectId?: string;
  readonly title: string;
  readonly lines: { readonly text: string; readonly path?: string }[];
}

/** One group per problem and property, largest first, so a large vault stays readable. */
export function groupFindings(findings: readonly AuditFinding[]): FindingGroup[] {
  const groups = new Map<string, Omit<FindingGroup, "title">>();
  for (const finding of findings) {
    const subject = "key" in finding ? finding.key : finding.name;
    // An object may share its name with a property key, or with another object.
    const objectId = finding.kind === "missing-documentation" && finding.scope === "object" ? finding.id : undefined;
    const id = JSON.stringify([finding.kind, objectId ?? subject]);
    const group = groups.get(id) ?? { kind: finding.kind, subject, objectId, lines: [] };
    const detail = finding.kind === "unknown-value" ? String(finding.value)
      : finding.kind === "type-mismatch" ? `${finding.actual} instead of ${finding.expected}` : "";
    group.lines.push("path" in finding
      ? { text: [detail, finding.path].filter(Boolean).join(" · "), path: finding.path }
      : { text: subject });
    groups.set(id, group);
  }
  const order = Object.keys(KINDS);
  return [...groups.values()]
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.lines.length - a.lines.length)
    .map((group) => {
      const count = group.lines.length;
      const noted = group.lines.some((line) => line.path !== undefined);
      return { ...group, title: noted ? `${group.subject} · ${count} ${count === 1 ? "note" : "notes"}` : group.subject };
    });
}

export function renderAuditPage(
  container: HTMLElement,
  app: App,
  initial: Snapshot<Dictionary>,
  commit: (base: Snapshot<Dictionary>, candidate: Dictionary) => Promise<Snapshot<Dictionary>>,
  signal: AbortSignal,
  action: PageContext["action"],
  closeSettings?: PageContext["closeSettings"],
  go?: PageContext["go"],
): void {
  let snapshot = initial;
  let notes: readonly AuditNote[] = [];
  let adding = false;
  let scanning = false;
  const status = container.createDiv({ cls: "unitie-scan-status", attr: { role: "status" } });
  const results = container.createDiv();
  results.createDiv({ cls: "unitie-empty", text: "Scan the vault to check notes against the dictionary. Notes are not changed." });

  async function adopt(key: string): Promise<void> {
    if (adding) return;
    adding = true;
    try {
      const values = notes.flatMap((note) => key in note.frontmatter ? [note.frontmatter[key]] : []);
      const order = groupFindings(auditDictionary(snapshot.payload, notes, true).findings)
        .filter((group) => group.kind === "unknown-key").map((group) => group.subject);
      snapshot = await commit(snapshot,
        addProperty(snapshot.payload, key, key, undefined, inferStorage(key, values)));
      const scroller = container.closest?.<HTMLElement>(".view-content");
      const scrollTop = scroller?.scrollTop ?? 0;
      const position = order.indexOf(key);
      show();
      // Continue from the property that took this one's place.
      (addButtons[position] ?? filterInput)?.focus({ preventScroll: true });
      if (scroller) scroller.scrollTop = scrollTop;
      status.setText(`Added ${key} to the dictionary.`);
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      adding = false;
    }
  }

  let query = "";
  let addButtons: HTMLElement[] = [];
  let filterInput: HTMLElement | undefined;

  function show(): void {
    results.empty();
    addButtons = [];
    const report = auditDictionary(snapshot.payload, notes, true);
    status.setText(`Scanned ${report.scannedNoteCount} notes · ${report.findings.length} findings.`);
    const groups = groupFindings(report.findings);
    const search = results.createEl("input", { attr: { type: "search", placeholder: "Filter by property or object" } });
    search.value = query;
    filterInput = search;
    const sections = (Object.keys(KINDS) as Kind[]).flatMap((kind) => {
      const members = groups.filter((group) => group.kind === kind);
      if (!members.length) return [];
      const section = results.createEl("section");
      section.createEl("h3", { text: `${KINDS[kind].title} (${members.length})` });
      section.createEl("p", { text: KINDS[kind].hint, cls: "unitie-hint" });
      const rows = members.map((group) => ({ subject: group.subject.toLowerCase(), element: renderGroup(section, group) }));
      return [{ section, rows }];
    });
    const filter = () => {
      query = search.value;
      const needle = query.trim().toLowerCase();
      for (const { section, rows } of sections) {
        for (const row of rows) row.element.hidden = !row.subject.includes(needle);
        section.hidden = rows.every((row) => row.element.hidden);
      }
    };
    search.addEventListener("input", filter);
    filter();
    if (report.properties.length) {
      const usage = results.createEl("details");
      usage.createEl("summary", { text: "Property usage" });
      const table = usage.createEl("table", { cls: "unitie-usage" });
      const head = table.createEl("thead").createEl("tr");
      for (const title of ["Property", "Schema uses", "Notes"]) head.createEl("th", { text: title });
      const body = table.createEl("tbody");
      for (const property of report.properties) {
        const row = body.createEl("tr");
        for (const cell of [property.key, property.schemaCount, property.noteCount]) row.createEl("td", { text: String(cell) });
      }
    }
  }

  function renderGroup(section: HTMLElement, group: FindingGroup): HTMLElement {
    const row = section.createDiv({ cls: "unitie-finding" });
    // Without notes there is nothing to expand but the name itself.
    if (group.lines.every((line) => line.path === undefined)) row.createEl("span", { text: group.title });
    else renderNotes(row, group);
    if (group.kind === "unknown-key") {
      const add = row.createEl("button", { text: "Add to dictionary" });
      add.addEventListener("click", () => adopt(group.subject));
      addButtons.push(add);
      return row;
    }
    const property = group.objectId ? undefined : findProperty(snapshot.payload, group.subject);
    const target = group.objectId ? { page: "object" as const, id: group.objectId }
      : property ? { page: "property" as const, id: property.id } : undefined;
    if (target) {
      const open = row.createEl("button", {
        cls: "clickable-icon unitie-icon-action", attr: { type: "button", "aria-label": `Open ${group.subject}` },
      });
      setIcon(open, "lucide-arrow-right");
      open.addEventListener("click", () => go?.({ ...target, from: { page: "quality" } }));
    }
    return row;
  }

  function renderNotes(row: HTMLElement, group: FindingGroup): void {
    const details = row.createEl("details");
    details.createEl("summary", { text: group.title });
    const list = details.createEl("ul");
    for (const line of group.lines.slice(0, SHOWN)) {
      const item = list.createEl("li");
      const path = line.path;
      if (path === undefined) item.setText(line.text);
      else item.createEl("button", { text: line.text, cls: "unitie-note-link" })
        .addEventListener("click", () => {
          closeSettings?.();
          void app.workspace.openLinkText(path, "", "tab");
        });
    }
    if (group.lines.length > SHOWN) details.createEl("p", { text: `${group.lines.length - SHOWN} more not shown.` });
  }

  action("Scan vault", async () => {
    if (scanning) return;
    scanning = true;
    results.empty();
    try {
      const found = await scanMetadata(app, (done, total) => status.setText(`Scanning ${done} of ${total} notes`), signal);
      if (signal.aborted) return;
      notes = found;
      show();
    } catch (error) {
      if (!signal.aborted) status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      scanning = false;
    }
  });
}
