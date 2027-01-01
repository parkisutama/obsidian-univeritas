import type { PropertyDateFormat, PropertyDefinition, PropertyVisibility } from "../domain/Model";

export type ProgressValue =
  | { readonly kind: "empty" }
  | { readonly kind: "invalid"; readonly raw: string }
  | { readonly kind: "out-of-range"; readonly value: number }
  | { readonly kind: "valid"; readonly value: number };

export function progressValue(value: unknown): ProgressValue {
  if (value === null || value === undefined || value === "") return { kind: "empty" };
  const number = typeof value === "number" ? value
    : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;
  if (!Number.isFinite(number)) return { kind: "invalid", raw: String(value) };
  if (number < 0 || number > 100) return { kind: "out-of-range", value: number };
  return { kind: "valid", value: number };
}

export function formatDateValue(value: unknown, format: PropertyDateFormat | undefined, datetime: boolean,
  locale?: string, timeZone?: string): string | undefined {
  if (!format || format === "native" || typeof value !== "string" || !value) return undefined;
  if (format === "iso") {
    if (datetime) {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? undefined : value;
    }
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && validDateOnly(value) ? value : undefined;
  }
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (!datetime || dateOnly) {
    if (!dateOnly || !validDateOnly(value)) return undefined;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, 12));
    return new Intl.DateTimeFormat(locale, { dateStyle: format, timeZone: "UTC" }).format(date);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: format, ...(datetime ? { timeStyle: "short" as const } : {}), ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

function validDateOnly(value: string): boolean {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isPresentationEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
}

export function presentationVisibility(property: PropertyDefinition): PropertyVisibility {
  return property.presentation?.visibility ?? "always";
}

/** Reads the value without changing or wrapping Obsidian's native editor. */
export function readNativeValue(row: HTMLElement): unknown {
  const value = row.querySelector<HTMLElement>(".metadata-property-value");
  if (!value) return undefined;
  const checkbox = value.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (checkbox) return checkbox.checked;
  const input = value.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  if (input) return input.value;
  const select = value.querySelector<HTMLSelectElement>("select");
  if (select) return select.value;
  const pills = [...value.querySelectorAll<HTMLElement>(".multi-select-pill-content")].map((pill) => pill.textContent ?? "");
  if (pills.length) return pills;
  return value.textContent?.trim() ?? "";
}

const PRESENTATION = "unitie-property-presentation";

export function clearPresentation(row: HTMLElement): void {
  row.querySelectorAll(`.${PRESENTATION}`).forEach((element) => element.remove());
  row.removeClass("unitie-property-hidden", "unitie-property-empty-hidden");
}

export function renderPropertyPresentation(row: HTMLElement, property: PropertyDefinition, value: unknown,
  revealHidden: boolean): void {
  clearPresentation(row);
  const visibility = presentationVisibility(property);
  if (visibility === "hidden" && !revealHidden) {
    row.addClass("unitie-property-hidden");
    return;
  }
  if (visibility === "hide-empty" && isPresentationEmpty(value)) {
    row.addClass("unitie-property-empty-hidden");
    return;
  }

  if (property.editor === "progress") {
    const result = progressValue(value);
    const host = row.createDiv({ cls: PRESENTATION });
    if (result.kind === "valid") {
      const progress = host.createEl("progress", { attr: {
        max: "100", value: String(result.value), role: "progressbar",
        "aria-label": `${property.label}: ${result.value} of 100`,
        "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(result.value),
      } });
      progress.setText(`${result.value}%`);
    } else if (result.kind === "out-of-range") {
      host.setText(`Outside 0–100: ${result.value}`);
      host.setAttribute("role", "status");
    } else if (result.kind === "invalid") {
      host.setText(`Invalid number: ${result.raw}`);
      host.setAttribute("role", "status");
    }
  }

  const format = property.presentation?.dateFormat;
  if (format && format !== "native" && (property.storage === "date" || property.storage === "datetime")) {
    const formatted = formatDateValue(value, format, property.storage === "datetime");
    if (formatted) row.createSpan({ cls: PRESENTATION, text: formatted, attr: { "aria-label": `${property.label}: ${formatted}` } });
  }
}
