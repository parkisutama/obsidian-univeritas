import type { ObjectDefinition } from "../domain/Model";
import { effectiveSchema } from "../domain/Schema";
import { renderRow } from "./List";
import { renderObjectForm } from "./ObjectForm";
import { renderPropertiesFirst } from "./PropertiesFirst";
import type { PageContext } from "./routes";

export function renderObjectsPage(container: HTMLElement, context: PageContext): void {
  const dictionary = context.snapshot().payload;
  // The remembered row takes focus once.
  const remembered = context.memory().focus;
  context.memory().focus = undefined;
  const holder = container.createDiv();
  // Typing kept from before the page was left reopens the form.
  holder.hidden = !context.memory().forms?.["new-object"];
  if (!dictionary.properties.length) renderPropertiesFirst(container, context);
  const list = container.createEl("ul", { cls: "unitie-rows" });

  function row(id: string, title: string, description: string, count: number): void {
    const button = renderRow(list, {
      title, description, id, badge: `${count} ${count === 1 ? "property" : "properties"}`,
      onOpen: () => {
        context.memory().focus = id;
        context.go({ page: "object", id });
      },
    });
    if (remembered === id) button.focus({ preventScroll: true });
  }
  for (const object of dictionary.objects) {
    row(object.id, object.name, `${object.marker.key}: ${object.marker.value}`, effectiveSchema(dictionary, object).length);
  }

  const name = renderObjectForm(holder, undefined, dictionary.objects, async (created: ObjectDefinition) => {
    const latest = context.snapshot().payload;
    await context.save({ ...latest, objects: [...latest.objects, created] });
    context.go({ page: "object", id: created.id });
  }, () => {
    holder.hidden = true;
    newObject?.focus();
  }, { memory: context.memory(), name: "new-object" });

  const newObject = context.action("New object", () => {
    holder.hidden = false;
    name.focus();
  });
}
