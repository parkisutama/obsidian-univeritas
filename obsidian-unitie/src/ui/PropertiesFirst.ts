import type { PageContext } from "./routes";

/** What a page that needs properties shows while the dictionary has none. */
export function renderPropertiesFirst(container: HTMLElement, context: PageContext): void {
  container.createEl("p", { text: "Define properties first.", cls: "unitie-hint" });
  container.createEl("button", { text: "Go to Properties", attr: { type: "button" } })
    .addEventListener("click", () => context.go({ page: "properties" }));
}
