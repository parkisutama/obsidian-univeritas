import { inferStorage } from "../domain/Audit";
import { addProperty, findProperty } from "../domain/Dictionary";
import { summarizeNoteValues } from "../domain/NoteValues";
import { assignedWidget, buildVaultProperties, normalizedKey, readPropertyTypes, scanVault, storageForWidget, type VaultScan }
  from "../platform/VaultProperties";
import { renderNoteValues } from "./NoteValues";
import type { PageContext, Route } from "./routes";

/** A key the vault has and the dictionary does not manage. */
export function renderVaultPropertyPage(
  container: HTMLElement,
  context: PageContext,
  route: Extract<Route, { page: "vaultProperty" }>,
): void {
  const managed = findProperty(context.snapshot().payload, route.key);
  if (managed) {
    container.createEl("p", { text: "This property is now managed." });
    container.createEl("button", { text: "Open property", attr: { type: "button" } })
      .addEventListener("click", () => context.go({ page: "property", id: managed.id }));
    return;
  }

  const wanted = normalizedKey(route.key);
  const status = container.createDiv({ cls: "unitie-hint", attr: { role: "status" } });
  const addStatus = container.createDiv({ attr: { role: "status" } });
  const facts = container.createDiv();
  const type = readPropertyTypes(context.app).get(wanted)?.type;
  const typeText = `Obsidian type: ${type ?? "unknown"}`;
  const summary = facts.createEl("p", { text: typeText, cls: "unitie-hint" });

  /** Undefined when the vault could not be read. */
  async function scan(): Promise<VaultScan | undefined> {
    try {
      const found = await scanVault(context.app,
        (done, total) => status.setText(`Scanning ${done} of ${total} notes`), context.signal);
      if (context.signal.aborted) return undefined;
      status.setText(found.unread ? `${found.unread} notes could not be read, so counts may be low.` : "");
      const entry = buildVaultProperties(context.snapshot().payload, found.notes, readPropertyTypes(context.app))
        .find((candidate) => normalizedKey(candidate.key) === wanted);
      if (!entry) {
        facts.createEl("p", { text: "This property was not found." });
        return found;
      }
      summary.setText(`${typeText} · ${entry.noteCount} ${entry.noteCount === 1 ? "note" : "notes"}`);
      facts.createEl("h3", { text: "Values used in notes" });
      if (!entry.noteCount) {
        facts.createEl("p", { text: "No values.", cls: "unitie-hint" });
        return found;
      }
      const frontmatters = found.notes.map((note) => note.frontmatter);
      const storage = storageForWidget(type)
        ?? inferStorage(wanted, frontmatters.flatMap((frontmatter) => Object.entries(frontmatter)
          .filter(([key]) => normalizedKey(key) === wanted).map(([, value]) => value)));
      renderNoteValues(facts, summarizeNoteValues(storage, entry.key, frontmatters));
      return found;
    } catch (error) {
      if (!context.signal.aborted) {
        status.setText(`Could not scan the vault: ${error instanceof Error ? error.message : String(error)}`);
      }
      return undefined;
    }
  }
  const scanned = scan();

  context.action("Manage", async () => {
    try {
      // A guessed type describes some values only; Unitie then infers from all of them.
      const assigned = assignedWidget(context.app, route.key);
      let storage = storageForWidget(assigned === undefined ? type : assigned ?? undefined);
      if (!storage) {
        const found = await scanned;
        if (context.signal.aborted) return;
        if (!found) throw new Error("Not added: the vault could not be scanned, so the type is unknown.");
        const held = found.notes.flatMap((note) => Object.entries(note.frontmatter)
          .filter(([key]) => normalizedKey(key) === wanted).map(([, value]) => value));
        if (!held.length && !type) throw new Error("This property was not found.");
        storage = inferStorage(wanted, held);
      }
      let id = "";
      await context.update((latest) => {
        const existing = findProperty(latest, route.key);
        if (existing) {
          id = existing.id;
          return undefined;
        }
        const candidate = addProperty(latest, route.key, route.key, undefined, storage);
        id = candidate.properties[candidate.properties.length - 1].id;
        return candidate;
      });
      context.go({ page: "property", id });
    } catch (error) {
      addStatus.setText(error instanceof Error ? error.message : String(error));
    }
  });
}
