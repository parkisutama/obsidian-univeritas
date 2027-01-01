/** One list entry that opens a page. Returns the button, so a caller can focus it. */
export function renderRow(list: HTMLElement, row: {
  title: string; description?: string | readonly string[]; badge?: string; id?: string; onOpen: () => void;
  /** Draws a decoration before the text. */
  mark?: (button: HTMLElement) => void;
}): HTMLElement {
  const button = list.createEl("li").createEl("button", { cls: "unitie-row", attr: { type: "button" } });
  if (row.id !== undefined) button.dataset.rowId = row.id;
  row.mark?.(button);
  const text = button.createSpan({ cls: "unitie-row-text" });
  text.createSpan({ text: row.title, cls: "unitie-row-title" });
  for (const line of [row.description ?? []].flat()) {
    if (line) text.createSpan({ text: line, cls: "unitie-row-description" });
  }
  if (row.badge !== undefined) button.createSpan({ text: row.badge, cls: "unitie-row-badge" });
  button.createSpan({ text: "›", cls: "unitie-row-chevron", attr: { "aria-hidden": "true" } });
  button.addEventListener("click", row.onOpen);
  return button;
}
