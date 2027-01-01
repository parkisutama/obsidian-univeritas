import type { Dictionary } from "../domain/Model";
import { renderRow } from "./List";
import { PAGE_TITLES, type PageContext } from "./routes";

const SHORTCUTS = [
  { page: "create", description: "Start a note from an object." },
  { page: "quality", description: "Check your notes against the dictionary." },
  { page: "packages", description: "Export or import a dictionary." },
  { page: "docs", description: "Generate Markdown reference notes." },
] as const;

function undescribed(entries: Dictionary["properties"] | Dictionary["objects"]): number {
  return entries.filter((entry) => !entry.description?.trim() && !entry.guidance?.trim()).length;
}

export function renderOverviewPage(container: HTMLElement, context: PageContext): void {
  const { properties, objects, base } = context.snapshot().payload;
  context.action("Open dictionary", () => context.go({ page: "properties" }));
  if (!properties.length) container.createEl("p", { text: "Start by adding a property.", cls: "unitie-hint" });
  const list = container.createEl("ul", { cls: "unitie-rows" });
  const missingProperties = undescribed(properties);
  const missingObjects = undescribed(objects);
  renderRow(list, {
    title: PAGE_TITLES.properties, description: "Meanings and allowed values.",
    badge: String(properties.length), onOpen: () => context.go({ page: "properties" }),
  });
  renderRow(list, {
    title: PAGE_TITLES.standard, description: "Properties every note gets.",
    badge: String(base.length), onOpen: () => context.go({ page: "standard" }),
  });
  renderRow(list, {
    title: PAGE_TITLES.objects, description: "Note types and their properties.",
    badge: String(objects.length), onOpen: () => context.go({ page: "objects" }),
  });
  renderRow(list, {
    title: "Missing description", description: "Definitions with neither a description nor guidance.",
    badge: String(missingProperties + missingObjects),
    onOpen: () => context.go({ page: !missingProperties && missingObjects ? "objects" : "properties" }),
  });
  for (const { page, description } of SHORTCUTS) {
    renderRow(list, { title: PAGE_TITLES[page], description, onOpen: () => context.go({ page }) });
  }
}
