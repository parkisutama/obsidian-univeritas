import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { renderValuePage } from "../src/ui/ValuePage";
import { fakeContext } from "./helpers/context";

const dictionary: Dictionary = {
  ...emptyDictionary(),
  properties: [{ id: "s", key: "status", label: "Status", storage: "text", editor: "select",
    options: [{ id: "a", value: "planned", label: "Planned", color: "red" }] }],
  objects: [{ id: "p", name: "Project", marker: { key: "type", value: "p" }, properties: [{ ref: "s" }] }],
};

function render(optionId = "a") {
  const page = fakeContext(dictionary);
  renderValuePage(page.element, page.context, { page: "value", propertyId: "s", optionId });
  const preview = () => page.root.all().find((element) => element.classes.includes("unitie-option-preview"))!;
  return { ...page, preview };
}

function type(page: ReturnType<typeof render>): void {
  const typed = { "When to use this value": "Before work starts.", Label: "Queued",
    Description: "Not begun.", Color: "blue", Icon: "clock" };
  for (const [label, value] of Object.entries(typed)) {
    page.root.field(label).value = value;
    page.root.field(label).fire("input");
  }
  page.root.field("Archived").checked = true;
}

describe("value page", () => {
  it("shows the value's fields, preview and users", () => {
    const { root, preview } = render();
    expect(root.field("Stored value").value).toBe("planned");
    expect(root.field("Stored value").readOnly).toBe(true);
    expect(root.field("Label").value).toBe("Planned");
    expect(root.field("Color").value).toBe("red");
    expect(preview().style.borderColor).toBe("red");
    expect(root.texts()).toContain("Used by: Project");
  });

  it("writes every field in one commit from the header and stays", async () => {
    const page = render();
    type(page);
    expect(page.preview().style.borderColor).toBe("blue");
    expect(page.save).not.toHaveBeenCalled();
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.save).toHaveBeenCalledOnce();
    expect(page.payload().properties[0].options[0]).toEqual({
      id: "a", value: "planned", guidance: "Before work starts.", label: "Queued",
      description: "Not begun.", color: "blue", icon: "clock", archived: true,
    });
    expect(page.go).not.toHaveBeenCalled();
  });

  it("does not add empty fields to the option", async () => {
    const page = render();
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.payload().properties[0].options[0]).toEqual(dictionary.properties[0].options[0]);
  });

  it("shows a rejected save and keeps the typed text", async () => {
    const page = render();
    page.save.mockRejectedValueOnce(new Error("Storage changed."));
    type(page);
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Storage changed."));
    expect(page.root.field("Label").value).toBe("Queued");
    expect(page.root.texts()).not.toContain("Saved.");
  });

  it("says a second save is ignored while one is running", async () => {
    const page = render();
    let finish = () => {};
    page.save.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    page.run("Save");
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("A change is already being saved."));
    expect(page.save).toHaveBeenCalledOnce();
    finish();
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.root.texts()).not.toContain("A change is already being saved.");
  });

  it("says when the value is gone and offers no action", () => {
    const { root, actions } = render("gone");
    expect(root.texts()).toEqual(["This value was not found."]);
    expect(actions.size).toBe(0);
  });
});
