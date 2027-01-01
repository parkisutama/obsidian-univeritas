import { setTooltip, type App } from "obsidian";
import type { BasesViewType, Dictionary, PropertyDefinition, ValueOption } from "../domain/Model";
import { findProperty } from "../domain/Dictionary";
import { formatDateValue, presentValue, shownInBases } from "../domain/Presentation";
import { awaitsHeights, findBasesViews, readCells, readHeadings, updateRowHeights, reserveWidth, type NativeBasesView }
  from "../platform/BasesViews";
import { cssColor, renderColorDot } from "./ColorPicker";
import { renderIcon } from "./IconPicker";
import { renderProgress } from "./PropertyPresentation";

const COLOR = "--unitie-bases-color";
/** badge, dot, progress or date: on the native element the styles apply to. */
const KIND = "data-unitie-bases";
const TIP = "data-unitie-bases-tip";
/** On elements Unitie added, holding what they show. */
const SIGNATURE = "data-unitie-bases-mark";
const DECORATED = `[${KIND}], [${TIP}]`;

const PILLS = ".multi-select-pill, .value-list-element";
const LEAVES = ["bases", "markdown", "canvas"];

/** Removes what Unitie added to one element; native content is never touched. */
function strip(element: HTMLElement): void {
  for (const child of [...element.children]) if (child.getAttribute(SIGNATURE) !== null) child.remove();
  if (element.getAttribute(KIND) !== null) {
    element.removeAttribute(KIND);
    element.style.removeProperty(COLOR);
  }
  if (element.getAttribute(TIP) !== null) {
    element.removeAttribute(TIP);
    element.removeAttribute("aria-label");
  }
}

function clear(root: HTMLElement): void {
  strip(root);
  root.querySelectorAll<HTMLElement>(DECORATED).forEach(strip);
}

function describe(element: HTMLElement, text: string | undefined): void {
  if ((element.getAttribute(TIP) ?? undefined) === text) return;
  if (!text) {
    element.removeAttribute(TIP);
    element.removeAttribute("aria-label");
  } else if (element.getAttribute(TIP) !== null || element.getAttribute("aria-label") === null) {
    // An element that already has a name of its own keeps it.
    setTooltip(element, text);
    element.setAttribute(TIP, text);
  }
}

/** Adds one element before the native content, unless it already shows the same. Answers whether it changed. */
function addOnce(element: HTMLElement, signature: string, cls: string, render: (added: HTMLElement) => void): boolean {
  const existing = [...element.children].find((child) => child.getAttribute(SIGNATURE) !== null);
  if (existing?.getAttribute(SIGNATURE) === signature) return false;
  existing?.remove();
  const added = element.createSpan({ cls, attr: { [SIGNATURE]: signature } });
  element.prepend(added);
  render(added);
  return true;
}

function optionTip(option: ValueOption, property: PropertyDefinition, withProperty: boolean): string | undefined {
  const label = option.label && option.label !== option.value ? option.label : undefined;
  const description = option.description || (withProperty ? property.description : undefined);
  // A tooltip is also the accessible name, so it starts with what is visible.
  return label || description ? [option.label || option.value, description].filter(Boolean).join("\n") : undefined;
}

function markOption(element: HTMLElement, property: PropertyDefinition, option: ValueOption, type: BasesViewType): boolean {
  const style = property.presentation?.bases?.style ?? "badge";
  // List has no labels, so its values also explain the property.
  describe(element, optionTip(option, property, type === "list"));
  const dot = style === "dot" ? option.color : undefined;
  if (!option.color && !option.icon) {
    if (element.getAttribute(KIND) === null) return false;
    const tip = element.getAttribute(TIP) ?? undefined;
    strip(element);
    describe(element, tip);
    return true;
  }
  if (element.getAttribute(KIND) !== style) element.setAttribute(KIND, style);
  if (option.color) element.style.setProperty(COLOR, cssColor(option.color));
  else element.style.removeProperty(COLOR);
  if (!dot && !option.icon) {
    const old = [...element.children].filter((child) => child.getAttribute(SIGNATURE) !== null);
    old.forEach((child) => child.remove());
    return old.length > 0;
  }
  return addOnce(element, JSON.stringify([dot, option.icon]), "unitie-bases-mark", (mark) => {
    if (dot) renderColorDot(mark, dot);
    if (option.icon) renderIcon(mark, option.icon);
  });
}

function propertyTip({ label, description }: PropertyDefinition): string | undefined {
  return description ? `${label}\n${description}` : undefined;
}

/** Shows one value. Answers whether elements were added or removed, which may change its size. */
function decorateCell(element: HTMLElement, property: PropertyDefinition, value: unknown, type: BasesViewType): boolean {
  const presented = presentValue(property, value);
  const pills = [...element.querySelectorAll<HTMLElement>(PILLS)];
  if (presented?.kind === "options") {
    if (pills.length || Array.isArray(value)) {
      if (element.getAttribute(KIND) !== null || element.getAttribute(TIP) !== null) strip(element);
      // Mid-edit the two may differ in length. Then no pill is certain.
      const certain = pills.length === presented.options.length;
      return pills.map((pill, index) => {
        const option = certain ? presented.options[index] : undefined;
        if (option) return markOption(pill, property, option, type);
        const had = pill.getAttribute(KIND) !== null;
        strip(pill);
        return had;
      }).some(Boolean);
    }
    // One element cannot show several options, as with tags stored as one string.
    const [option] = presented.options;
    if (presented.options.length === 1 && option) return markOption(element, property, option, type);
  }
  if (presented?.kind === "progress" && presented.result.kind === "valid") {
    const { value: number } = presented.result;
    if (element.getAttribute(KIND) !== "progress") strip(element);
    element.setAttribute(KIND, "progress");
    describe(element, type === "list" ? propertyTip(property) : undefined);
    return addOnce(element, String(number), "unitie-bases-progress", (host) => renderProgress(host, property, number));
  }
  if (presented?.kind === "date") {
    const { text } = presented;
    if (element.getAttribute(KIND) !== "date") strip(element);
    element.setAttribute(KIND, "date");
    describe(element, type === "list" ? propertyTip(property) : undefined);
    return addOnce(element, text, "unitie-bases-date", (host) => {
      // Table keeps its date editor underneath, which already reads the date out.
      if (type === "table") host.setAttribute("aria-hidden", "true");
      host.setText(text);
    });
  }
  const had = element.getAttribute(KIND) !== null;
  clear(element);
  return had;
}

/** Room a Table column needs beyond its widest native value, in pixels. */
function measureExtra(property: PropertyDefinition): number {
  if (property.editor === "progress") return 72;
  if (property.storage === "date" || property.storage === "datetime") {
    const datetime = property.storage === "datetime";
    // The longest month name. None of these formats name the weekday.
    const sample = datetime ? "2026-09-30T20:30" : "2026-09-30";
    const text = formatDateValue(sample, property.presentation?.dateFormat, datetime) ?? "";
    return Math.max(0, text.length - sample.length) * 8;
  }
  const { options } = property;
  if (!options.length) return 0;
  const dot = property.presentation?.bases?.style === "dot" && options.some((option) => option.color);
  const marks = Number(dot) + Number(options.some((option) => option.icon));
  return (marks || options.some((option) => option.color)) ? marks * 18 + 8 : 0;
}

/** Definitions are immutable, so each needs measuring once. */
const extras = new WeakMap<PropertyDefinition, number>();

function extraWidth(property: PropertyDefinition): number {
  const extra = extras.get(property) ?? measureExtra(property);
  extras.set(property, extra);
  return extra;
}

const isElement = (node: Node): node is HTMLElement => node.nodeType === 1;

/** Whether a change could concern a Bases view: typing in a note around one does not. */
function concernsBases({ target, addedNodes }: MutationRecord): boolean {
  return (isElement(target) ? target : target.parentElement)?.closest(".bases-view") != null
    || [...addedNodes].some((node) => isElement(node) && (node.matches(".bases-view") || node.querySelector(".bases-view") !== null));
}

/**
 * Shows dictionary styling on Obsidian's own Bases views. It adds attributes, a CSS variable and
 * elements beside native content, and only on rows that are on screen: a cell leaving the page is
 * stripped, so Obsidian's pools of reused rows stay as it left them.
 */
export function createBasesDecorator(app: App, load: () => Promise<Dictionary | undefined>) {
  const watched = new Map<HTMLElement, { view: unknown; readonly observer: MutationObserver }>();
  const decorated = new Map<HTMLElement, Set<HTMLElement>>();
  const unreadable = new WeakSet<NativeBasesView>();
  /** Definitions by the key as Bases spells it, looked up once per dictionary. */
  let properties = new Map<string, PropertyDefinition | undefined>();
  let dictionary: Dictionary | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let loads = 0;
  let destroyed = false;

  function report(view: NativeBasesView, error: unknown): void {
    if (unreadable.has(view)) return;
    unreadable.add(view);
    console.error("Unitie: could not style a Bases view.", error);
  }

  /** A future Obsidian may change these views. One that fails must not stop the others. */
  function guard(view: NativeBasesView, action: () => void): void {
    try {
      action();
    } catch (error) {
      report(view, error);
    }
  }

  function propertyFor(key: string, type: BasesViewType): PropertyDefinition | undefined {
    if (!properties.has(key)) properties.set(key, findProperty(dictionary!, key));
    const property = properties.get(key);
    return property && shownInBases(property, type) ? property : undefined;
  }

  /** Answers whether anything changed size. */
  function decorateView(view: NativeBasesView, current: Set<HTMLElement>): boolean {
    const { type } = view;
    reserveWidth(view, (key) => {
      const property = propertyFor(key, type);
      return property ? extraWidth(property) : 0;
    });
    let resized = false;
    for (const { key, el, value } of readCells(view, (key) => propertyFor(key, type) !== undefined)) {
      current.add(el);
      if (decorateCell(el, propertyFor(key, type)!, value, type)) resized = true;
    }
    for (const { key, el } of readHeadings(view)) {
      const property = propertyFor(key, type);
      const tip = property && propertyTip(property);
      if (!tip) continue;
      current.add(el);
      describe(el, tip);
    }
    return resized;
  }

  function decorate(container: HTMLElement): void {
    const entry = watched.get(container);
    if (!entry) return;
    const previous = decorated.get(container);
    const current = new Set<HTMLElement>();
    const views = findBasesViews(entry.view);
    const resized = new Set<NativeBasesView>();
    for (const view of views) {
      if (unreadable.has(view)) continue;
      const styled = new Set<HTMLElement>();
      try {
        if (!dictionary) reserveWidth(view, () => 0);
        else if (decorateView(view, styled)) resized.add(view);
        styled.forEach((element) => current.add(element));
      } catch (error) {
        // It then stays wholly native, and says so once.
        report(view, error);
        styled.forEach(clear);
        guard(view, () => reserveWidth(view, () => 0));
      }
    }
    // A row still on screen that loses its styling changes size too.
    let cleared = false;
    for (const element of previous ?? []) {
      if (current.has(element)) continue;
      cleared ||= element.isConnected;
      clear(element);
    }
    if (current.size) decorated.set(container, current);
    else decorated.delete(container);
    // Our own changes need no second look. Rows that come into view below do.
    entry.observer.takeRecords();
    for (const view of views) {
      if (cleared || resized.has(view) || awaitsHeights(view)) guard(view, () => updateRowHeights(view));
    }
  }

  function release(container: HTMLElement): void {
    const entry = watched.get(container);
    if (!entry) return;
    entry.observer.disconnect();
    container.removeEventListener("focusout", refresh);
    for (const element of decorated.get(container) ?? []) clear(element);
    decorated.delete(container);
    watched.delete(container);
    for (const view of findBasesViews(entry.view)) {
      guard(view, () => {
        reserveWidth(view, () => 0);
        updateRowHeights(view);
      });
    }
  }

  function watch(container: HTMLElement, view: unknown): void {
    const observer = new MutationObserver((records) => {
      // Before the next paint, so a reused row never shows the previous value's colour.
      if (!destroyed && records.some(concernsBases)) decorate(container);
    });
    observer.observe(container, { subtree: true, childList: true });
    // Leaving an editor commits its value without replacing any element.
    container.addEventListener("focusout", refresh);
    watched.set(container, { view, observer });
  }

  function decorateAll(): void {
    timer = undefined;
    for (const container of watched.keys()) decorate(container);
  }

  /** Look again soon, for changes that replace no element. */
  function refresh(): void {
    if (!destroyed && watched.size) timer ??= setTimeout(decorateAll, 50);
  }

  /** Follow the views that are open now, in every window. */
  function attach(): void {
    if (destroyed) return;
    const open = new Map<HTMLElement, unknown>();
    for (const type of LEAVES) {
      for (const leaf of app.workspace.getLeavesOfType(type)) {
        const view = leaf.view as unknown as { containerEl?: HTMLElement };
        if (view.containerEl) open.set(view.containerEl, view);
      }
    }
    for (const container of [...watched.keys()]) if (!open.has(container)) release(container);
    for (const [container, view] of open) {
      const known = watched.get(container);
      if (known) known.view = view;
      else watch(container, view);
    }
    refresh();
  }

  return {
    attach,
    refresh,
    /** Read the dictionary again; one that cannot be read leaves Bases native. */
    async reload(): Promise<void> {
      const version = ++loads;
      const next = await load().catch(() => undefined);
      if (version !== loads || destroyed) return;
      dictionary = next;
      properties = new Map();
      attach();
    },
    destroy(): void {
      destroyed = true;
      clearTimeout(timer);
      for (const container of [...watched.keys()]) release(container);
    },
  };
}
