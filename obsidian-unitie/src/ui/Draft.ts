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

type FormField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Keeps what is typed into a form in page memory until it is saved or cancelled, and puts it back
 * when the form is rendered again. Only changed fields are held, as for renderDraft.
 */
export function keepForm(memory: PageMemory, name: string, fields: Readonly<Record<string, FormField>>): {
  read(): DraftValues;
  clear(): void;
  /** Call after these values were written. */
  saved(submitted: DraftValues): void;
} {
  const checkbox = (field: FormField): field is HTMLInputElement => (field as HTMLInputElement).type === "checkbox";
  const value = (field: FormField): string => checkbox(field) ? String(field.checked) : field.value;
  const read = (): DraftValues =>
    Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, value(field)]));
  const initial = read();
  const keep = (values: [string, string][]): void => {
    if (values.length) (memory.forms ??= {})[name] = Object.fromEntries(values);
    else delete memory.forms?.[name];
  };
  const kept = memory.forms?.[name];
  for (const [key, field] of Object.entries(fields)) {
    if (kept?.[key] !== undefined) {
      if (checkbox(field)) field.checked = kept[key] === "true";
      else field.value = kept[key];
    }
    for (const type of ["input", "change"]) {
      field.addEventListener(type, () => keep(Object.entries(read()).filter(([entry, typed]) => typed !== initial[entry])));
    }
  }
  return {
    read,
    clear: () => keep([]),
    saved: (submitted) => keep(Object.entries(memory.forms?.[name] ?? {})
      .filter(([key, typed]) => typed !== submitted[key])),
  };
}

/** Enter in a text input presses the page's Save button. */
export function saveOnEnter(input: HTMLElement, button: HTMLElement | undefined): void {
  input.addEventListener("keydown", (event) => {
    // While composing, Enter picks the candidate.
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    button?.click();
  });
}
