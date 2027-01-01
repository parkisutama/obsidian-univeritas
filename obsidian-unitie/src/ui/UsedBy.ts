import { linkTo, PAGE_TITLES, type PageContext, type Route } from "./routes";

/** Links to the Note standard and to each object that lists the property itself. */
export function renderUsedBy(container: HTMLElement, context: PageContext, route: Route, propertyId: string): void {
  const dictionary = context.snapshot().payload;
  const has = (usages: typeof dictionary.base): boolean => usages.some((usage) => usage.ref === propertyId);
  const uses: [string, Route][] = [
    ...(has(dictionary.base) ? [[PAGE_TITLES.standard, { page: "standard" }] as [string, Route]] : []),
    ...dictionary.objects.filter((object) => has(object.properties))
      .map((object): [string, Route] => [object.name, { page: "object", id: object.id }]),
  ];
  if (!uses.length) {
    container.createEl("p", { text: "No objects use this property.", cls: "unitie-hint" });
    return;
  }
  const line = container.createEl("p", { text: "Used by:", cls: "unitie-hint unitie-used-by" });
  for (const [name, target] of uses) {
    line.createEl("button", { text: name, cls: "unitie-link", attr: { type: "button" } })
      .addEventListener("click", () => context.go(linkTo(route, target, context.snapshot().payload)));
  }
}
