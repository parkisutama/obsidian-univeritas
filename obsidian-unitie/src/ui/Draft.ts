import type { PageMemory } from "./routes";

export type DraftValues = Readonly<Record<string, string>>;

/**
 * Keeps unsaved field values in page memory, so leaving a page loses nothing. Only fields that
 * differ from the stored value are held, so restoring one never covers newer stored data in another.
 * Restoring only fills fields; nothing is written.
 */
export function renderDraft(
  container: HTMLElement,
  memory: PageMemory,
  /** The values as stored, read back from the fields. */
  stored: DraftValues,
  read: () => DraftValues,
  discard: () => void,
): {
  update(): void;
  /** Call after these values were written. */
  saved(submitted: DraftValues): void;
} {
  const line = container.createDiv({ cls: "unitie-draft" });
  line.createSpan({ text: "Unsaved changes" });
  line.createEl("button", { text: "Discard changes", attr: { type: "button" } })
    .addEventListener("click", () => {
      memory.draft = undefined;
      line.hidden = true;
      discard();
    });

  let baseline = stored;
  const owner = Symbol();
  memory.draftOwner = owner;

  function keep(values: [string, string][]): void {
    memory.draft = values.length ? Object.fromEntries(values) : undefined;
  }

  function update(): void {
    keep(Object.entries(read()).filter(([name, value]) => value !== baseline[name]));
    line.hidden = !memory.draft;
  }

  line.hidden = !memory.draft;
  return {
    update,
    saved(submitted) {
      baseline = submitted;
      if (memory.draftOwner === owner) update();
      // A late save from a page that was left: its fields are stale, so only drop what it wrote.
      else keep(Object.entries(memory.draft ?? {}).filter(([name, value]) => value !== submitted[name]));
    },
  };
}
