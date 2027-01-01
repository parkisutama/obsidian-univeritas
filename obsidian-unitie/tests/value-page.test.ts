import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { PageMemory } from "../src/ui/routes";
import { renderValuePage } from "../src/ui/ValuePage";
import { fakeContext } from "./helpers/context";
import { FuzzySuggestModal } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const dictionary: Dictionary = {
  ...emptyDictionary(),
  properties: [{ id: "s", key: "status", label: "Status", storage: "text", editor: "select",
    options: [{ id: "a", value: "planned", label: "Planned", color: "red" }] }],
  objects: [{ id: "p", name: "Project", marker: { key: "type", value: "p" }, properties: [{ ref: "s" }] }],
};

function render(optionId = "a", payload = dictionary, memory: PageMemory = {}) {
  const page = fakeContext(payload, memory);
  renderValuePage(page.element, page.context, { page: "value", propertyId: "s", optionId });
  const preview = () => page.root.all().find((element) => element.classes.includes("unitie-option-preview"))!;
  return { ...page, preview };
}

function swatch(page: ReturnType<typeof render>, name: string) {
  return page.root.all().find((element) => element.attrs.title === name)!;
}

function chooseIcon(page: ReturnType<typeof render>, id: string): void {
  page.root.button("Choose icon").fire("click");
  FuzzySuggestModal.last!.onChooseItem(id);
}

function type(page: ReturnType<typeof render>): void {
  const typed = { "When to use this value": "Before work starts.", Label: "Queued",
    Description: "Not begun." };
  for (const [label, value] of Object.entries(typed)) {
    page.root.field(label).value = value;
    page.root.field(label).fire("input");
  }
  swatch(page, "blue").fire("click");
  chooseIcon(page, "clock");
  page.root.field("Archived").checked = true;
}

describe("value page", () => {
  it("shows the value's fields, preview and users", () => {
    const { root, preview } = render();
    expect(root.field("Stored value").value).toBe("planned");
    expect(root.field("Stored value").readOnly).toBe(true);
    expect(root.field("Label").value).toBe("Planned");
    expect(root.all().find((element) => element.attrs.title === "red")!.attrs["aria-pressed"]).toBe("true");
    expect(preview().style.borderColor).toBe("var(--color-red)");
    expect(root.texts()).toContain("Used by: Project");
  });

  it("writes every field in one commit from the header and stays", async () => {
    const page = render();
    type(page);
    expect(page.preview().style.borderColor).toBe("var(--color-blue)");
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

  it("shows the colour dot and icon in the preview", () => {
    const page = render();
    chooseIcon(page, "lucide-flag");
    const marks = page.preview().all();
    expect(marks.find((element) => element.classes.includes("unitie-dot"))!.style.backgroundColor).toBe("var(--color-red)");
    expect(marks.find((element) => element.classes.includes("unitie-icon"))!.dataset.icon).toBe("lucide-flag");
    expect(page.preview().texts()).toContain("Planned");
    expect(page.save).not.toHaveBeenCalled();
  });

  it("stores no colour after No color", async () => {
    const page = render();
    page.root.button("No color").fire("click");
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.payload().properties[0].options[0]).not.toHaveProperty("color");
  });

  it("keeps an unknown colour and icon that were not touched", async () => {
    const odd = { id: "a", value: "planned", color: "teal", icon: "no-such-icon" };
    const page = render("a", { ...dictionary, properties: [{ ...dictionary.properties[0], options: [odd] }] });
    page.run("Save");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.payload().properties[0].options[0]).toEqual(odd);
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

  it("keeps every unsaved field when the page is left, writing nothing", () => {
    const memory: PageMemory = {};
    const first = render("a", dictionary, memory);
    type(first);
    first.root.field("Archived").fire("change");
    const back = render("a", dictionary, memory);
    expect(back.root.field("When to use this value").value).toBe("Before work starts.");
    expect(back.root.field("Label").value).toBe("Queued");
    expect(back.root.field("Description").value).toBe("Not begun.");
    expect(swatch(back, "blue").attrs["aria-pressed"]).toBe("true");
    expect(back.root.button("clock")).toBeDefined();
    expect(back.root.field("Archived").checked).toBe(true);
    expect(back.preview().texts()).toContain("Queued");
    expect(back.root.texts()).toContain("Unsaved changes");
    expect(first.save).not.toHaveBeenCalled();
    expect(back.save).not.toHaveBeenCalled();
  });

  it("restores only the changed fields, then clears the draft on save or discard", async () => {
    const memory: PageMemory = {};
    const first = render("a", dictionary, memory);
    first.root.field("Description").value = "Typed";
    first.root.field("Description").fire("input");
    const synced = { ...dictionary, properties: [{ ...dictionary.properties[0],
      options: [{ id: "a", value: "planned", label: "Synced", color: "green" }] }] };
    const back = render("a", synced, memory);
    expect(back.root.field("Label").value).toBe("Synced");
    expect(swatch(back, "green").attrs["aria-pressed"]).toBe("true");
    back.root.button("Discard changes").fire("click");
    expect(memory.draft).toBeUndefined();
    expect(back.go).toHaveBeenCalledWith({ page: "value", propertyId: "s", optionId: "a" });
    const again = render("a", dictionary, memory);
    again.root.field("Label").value = "Queued";
    again.root.field("Label").fire("input");
    again.run("Save");
    await vi.waitFor(() => expect(again.root.texts()).toContain("Saved."));
    expect(memory.draft).toBeUndefined();
  });
});
