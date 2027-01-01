import { FuzzySuggestModal, Notice, setIcon, TFile, type App, type FuzzyMatch } from "obsidian";
import type { Dictionary, PropertyDefinition, ValueOption } from "../domain/Model";
import { chooseValue, holdsMany, optionFor, propertyForKey, selectedValues } from "../domain/Values";
import { cssColor, renderColorDot } from "./ColorPicker";
import { renderIcon } from "./IconPicker";

const COLOR = "--unitie-value-color";
const SIGNATURE = "data-unitie-value";

class Picker<T> extends FuzzySuggestModal<T> {
  constructor(app: App, placeholder: string, private readonly items: T[], private readonly text: (item: T) => string,
    private readonly render: (item: T, element: HTMLElement) => void, private readonly choose: (item: T) => void) {
    super(app);
    this.setPlaceholder(placeholder);
  }

  getItems(): T[] {
    return this.items;
  }

  getItemText(item: T): string {
    return this.text(item);
  }

  renderSuggestion(match: FuzzyMatch<T>, element: HTMLElement): void {
    element.addClass("unitie-value-suggestion");
    this.render(match.item, element);
  }

  onChooseItem(item: T): void {
    this.choose(item);
  }
}

/** "clear" stands beside the values themselves. */
type Choice = ValueOption | "clear";

function optionText(option: ValueOption): string {
  return [option.label || option.value, option.label && option.label !== option.value ? option.value : "", option.description]
    .filter(Boolean).join(" ");
}

function pickValue(app: App, property: PropertyDefinition, file: TFile): void {
  const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter ?? {};
  const many = holdsMany(property, frontmatter);
  const selected = new Set(selectedValues(frontmatter, property).map((value) => optionFor(property, value)?.id));
  const choices: Choice[] = property.options.filter((option) => !option.archived);
  if (!many && selectedValues(frontmatter, property).length) choices.push("clear");

  new Picker<Choice>(app, `Choose ${property.label}`, choices,
    (choice) => choice === "clear" ? "Clear value" : optionText(choice),
    (choice, element) => {
      if (choice === "clear") {
        element.createSpan({ text: "Clear value" });
        return;
      }
      if (choice.color) renderColorDot(element, choice.color);
      if (choice.icon) renderIcon(element, choice.icon);
      element.createSpan({ text: choice.label || choice.value });
      if (choice.label && choice.label !== choice.value) element.createSpan({ cls: "unitie-value-detail", text: choice.value });
      if (choice.description) element.createSpan({ cls: "unitie-value-detail", text: choice.description });
      if (many && selected.has(choice.id)) element.createSpan({ cls: "unitie-value-selected", text: "Selected" });
    },
    (choice) => {
      app.fileManager
        .processFrontMatter(file, (data) => chooseValue(data, property, choice === "clear" ? null : choice.value))
        ?.catch((error: unknown) => new Notice(`Unitie could not update ${file.path}: ${error instanceof Error ? error.message : String(error)}`));
    }).open();
}

/** The command's path to a value, for source mode and mobile. */
export function setPropertyValue(app: App, dictionary: Dictionary, file: TFile): void {
  const properties = dictionary.properties.filter((property) => property.options.some((option) => !option.archived));
  if (!properties.length) {
    new Notice("Unitie: no property has values to choose.");
    return;
  }
  new Picker<PropertyDefinition>(app, "Choose property", properties,
    (property) => `${property.label} ${property.key}`,
    (property, element) => {
      if (property.icon) renderIcon(element, property.icon);
      element.createSpan({ text: property.label });
      element.createSpan({ cls: "unitie-value-detail", text: property.key });
    },
    (property) => pickValue(app, property, file)).open();
}

function unmark(element: HTMLElement): void {
  if (element.getAttribute(SIGNATURE) === null) return;
  element.removeAttribute(SIGNATURE);
  element.style.removeProperty(COLOR);
}

function mark(element: HTMLElement, option: ValueOption | undefined): void {
  if (!option) {
    unmark(element);
    return;
  }
  if (element.getAttribute(SIGNATURE) !== option.id) element.setAttribute(SIGNATURE, option.id);
  if (option.color) element.style.setProperty(COLOR, cssColor(option.color));
  else element.style.removeProperty(COLOR);
}

function markPill(pill: HTMLElement, option: ValueOption | undefined): void {
  mark(pill, option);
  const existing = pill.querySelector(".unitie-value-mark");
  if (!option?.color && !option?.icon) {
    existing?.remove();
    return;
  }
  const signature = JSON.stringify([option.color, option.icon]);
  // Left alone when unchanged, so our own mutations settle at once.
  if (existing?.getAttribute(SIGNATURE) === signature) return;
  existing?.remove();
  // Beside the pill's content, never in it.
  const span = pill.createSpan({ cls: "unitie-value-mark", attr: { [SIGNATURE]: signature } });
  if (option.color) renderColorDot(span, option.color);
  if (option.icon) renderIcon(span, option.icon);
}

function clear(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(`[${SIGNATURE}]`).forEach(unmark);
  root.querySelectorAll(".unitie-value-button, .unitie-value-mark").forEach((element) => element.remove());
}

interface Watched {
  view: object;
  readonly observer: MutationObserver;
}

/**
 * Decorates Obsidian's own property rows. It only adds attributes, a CSS variable and elements
 * outside editable text: Obsidian reads that text back into the note.
 */
export function createValueDecorator(app: App, load: () => Promise<Dictionary | undefined>) {
  const watched = new Map<HTMLElement, Watched>();
  let dictionary: Dictionary | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let loads = 0;
  let destroyed = false;

  const fileOf = (view: object): TFile | null => "file" in view && view.file instanceof TFile ? view.file : null;

  function addButton(row: HTMLElement, view: object, property: PropertyDefinition, option: ValueOption | undefined): void {
    const signature = JSON.stringify([property.label, option?.color, option?.icon]);
    // Refilled rather than replaced, so keyboard focus stays on it.
    const button = row.querySelector<HTMLButtonElement>(".unitie-value-button") ?? createButton(row, view);
    if (button.getAttribute(SIGNATURE) === signature) return;
    button.empty();
    button.setAttribute(SIGNATURE, signature);
    button.setAttribute("aria-label", `Choose value for ${property.label}`);
    if (option?.color) renderColorDot(button, option.color);
    if (option?.icon) renderIcon(button, option.icon);
    setIcon(button.createSpan({ cls: "unitie-value-chevron", attr: { "aria-hidden": "true" } }), "lucide-chevrons-up-down");
  }

  function createButton(row: HTMLElement, view: object): HTMLButtonElement {
    const button = row.createEl("button", { cls: "unitie-value-button clickable-icon", attr: { type: "button" } });
    // Obsidian selects the row on pointer down.
    for (const type of ["pointerdown", "mousedown"]) button.addEventListener(type, (event) => event.stopPropagation());
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      // Looked up now: the view may show another file, and the dictionary may have changed.
      const file = fileOf(view);
      const latest = propertyForKey(dictionary?.properties ?? [], row.getAttribute("data-property-key") ?? "");
      if (file && latest) pickValue(app, latest, file);
    });
    return button;
  }

  function decorateRow(row: HTMLElement, view: object): void {
    // An embedded note's properties belong to another file.
    const property = !fileOf(view) || row.closest(".markdown-embed, .internal-embed, .canvas-node") ? undefined
      : propertyForKey(dictionary!.properties, row.getAttribute("data-property-key") ?? "");
    if (!property) {
      clear(row);
      return;
    }
    const text = row.querySelector<HTMLElement>(".metadata-input-longtext");
    const option = text ? optionFor(property, text.textContent ?? "") : undefined;
    if (text) mark(text, option);
    row.querySelectorAll<HTMLElement>(".multi-select-pill").forEach((pill) =>
      markPill(pill, optionFor(property, pill.querySelector(".multi-select-pill-content")?.textContent ?? "")));
    if (property.options.some((candidate) => !candidate.archived)) addButton(row, view, property, option);
    else row.querySelector(".unitie-value-button")?.remove();
  }

  function decorate(): void {
    timer = undefined;
    for (const [container, { view, observer }] of watched) {
      if (!dictionary) clear(container);
      else container.querySelectorAll<HTMLElement>(".metadata-property").forEach((row) => decorateRow(row, view));
      observer.takeRecords();
    }
  }

  /** At most one pass per 50 ms, however fast the view changes. */
  function schedule(): void {
    if (!destroyed) timer ??= setTimeout(decorate, 50);
  }

  /** Follow the views that are open now, in every window. */
  function attach(): void {
    if (destroyed) return;
    const open = new Map<HTMLElement, object>();
    for (const type of ["markdown", "file-properties"]) {
      for (const leaf of app.workspace.getLeavesOfType(type)) {
        const view = leaf.view as unknown as { containerEl?: HTMLElement };
        if (view.containerEl) open.set(view.containerEl, view);
      }
    }
    for (const [container, { observer }] of watched) {
      if (open.has(container)) continue;
      observer.disconnect();
      clear(container);
      watched.delete(container);
    }
    for (const [container, view] of open) {
      const known = watched.get(container);
      if (known) {
        known.view = view;
        continue;
      }
      const observer = new MutationObserver(schedule);
      observer.observe(container, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-property-key"],
      });
      watched.set(container, { view, observer });
    }
    schedule();
  }

  return {
    attach,
    /** Read the dictionary again; one that cannot be read leaves the notes undecorated. */
    async reload(): Promise<void> {
      const version = ++loads;
      const next = await load().catch(() => undefined);
      if (version !== loads) return;
      dictionary = next;
      attach();
    },
    destroy(): void {
      destroyed = true;
      clearTimeout(timer);
      for (const [container, { observer }] of watched) {
        observer.disconnect();
        clear(container);
      }
      watched.clear();
    },
  };
}
