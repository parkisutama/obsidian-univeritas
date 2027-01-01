import { captureListPosition } from "./Navigation";
import { renderPropertyPage } from "./PropertyPage";
import { addProperty, searchProperties, usedBy } from "../domain/Dictionary";
import type { Dictionary } from "../domain/Model";
import type { Snapshot } from "../platform/Store";

export function renderDictionary(
  container: HTMLElement,
  initial: Snapshot<Dictionary>,
  commit: (base: Snapshot<Dictionary>, candidate: Dictionary) => Promise<Snapshot<Dictionary>>,
  target?: { propertyId: string; optionId?: string },
): void {
  let snapshot = initial;
  const overview = container.createDiv();
  const details = container.createDiv();
  const search = overview.createEl("input", { attr: {
    type: "search", placeholder: "Search properties", "aria-label": "Search properties",
  } });
  const list = overview.createEl("ul");
  function renderResults(): void {
    list.empty();
    for (const property of searchProperties(snapshot.payload, search.value)) {
      const item = list.createEl("li");
      const button = item.createEl("button", { text: `${property.label} (${property.key})` });
      item.createEl("p", { text: property.description || property.guidance || "No description yet." });
      const values = property.options.filter((option) => !option.archived).map((option) => option.label || option.value);
      if (values.length) {
        item.createEl("p", { text: `Values: ${values.slice(0, 3).join(", ")}${values.length > 3 ? ", …" : ""}` });
      }
      const users = usedBy(snapshot.payload, property.id);
      item.createEl("p", { text: users.length ? `Used by: ${users.join(", ")}` : "No objects use this property." });
      button.dataset.propertyId = property.id;
      button.addEventListener("click", () => {
        const restorePosition = captureListPosition(overview, button);
        overview.hidden = true;
        details.empty();
        renderPropertyPage(details, snapshot.payload, property, async (candidate) => {
          snapshot = await commit(snapshot, candidate);
        }, () => {
          details.empty();
          overview.hidden = false;
          renderResults();
          const updated = Array.from(list.querySelectorAll("button")).find((entry) => entry.dataset.propertyId === property.id);
          (updated ?? search).focus({ preventScroll: true });
          restorePosition();
        }, target?.propertyId === property.id ? target.optionId : undefined);
      });
    }
  }
  search.addEventListener("input", renderResults);
  renderResults();
  if (target) {
    const button = Array.from(list.querySelectorAll("button")).find((entry) => entry.dataset.propertyId === target.propertyId);
    if (button) button.click();
    else overview.createEl("p", { text: "The requested property was not found.", attr: { role: "status" } });
  }

  const form = overview.createEl("form");
  const key = form.createEl("label", { text: "Property key" }).createEl("input", {
    attr: { required: "", autocomplete: "off" },
  });
  const label = form.createEl("label", { text: "Display label" }).createEl("input", {
    attr: { required: "" },
  });
  const button = form.createEl("button", { text: "Add property", attr: { type: "submit" } });
  const status = form.createDiv({ attr: { role: "status" } });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    try {
      const candidate = addProperty(snapshot.payload, key.value, label.value);
      snapshot = await commit(snapshot, candidate);
      form.reset();
      search.value = "";
      renderResults();
      status.setText("Property added.");
    } catch (error) {
      status.setText(error instanceof Error ? error.message : String(error));
    } finally {
      button.disabled = false;
    }
  });
}
