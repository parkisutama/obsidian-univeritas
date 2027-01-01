import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary, type PropertyDefinition } from "../src/domain/Model";
import type { PageMemory, Route } from "../src/ui/routes";
import { renderPropertyPage } from "../src/ui/PropertyPage";
import { fakeContext } from "./helpers/context";
import { FuzzySuggestModal } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const status: PropertyDefinition = {
  id: "s", key: "status", label: "Status", description: "Old.", storage: "text", editor: "select",
  options: [{ id: "a", value: "planned", label: "Planned" }, { id: "b", value: "done", label: "Done" }],
};
const dictionary: Dictionary = { ...emptyDictionary(), properties: [status] };
const from: Route = { page: "object", id: "p" };

function render(payload = dictionary, memory: PageMemory = {}, id = "s") {
  const page = fakeContext(payload, memory);
  renderPropertyPage(page.element, page.context, { page: "property", id, from });
  const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
  const addForm = () => page.root.all().find((element) => element.tag === "form")!;
  const moves = (text: string) => page.root.all().filter((element) => element.tag === "button" && element.text === text);
  return { ...page, rows, addForm, moves };
}

function chooseIcon(root: ReturnType<typeof render>["root"], id: string): void {
  root.button("Choose icon").fire("click");
  FuzzySuggestModal.last!.onChooseItem(id);
}

describe("property page", () => {
  it("lists values as rows that open the value page", () => {
    const { rows, root, go, memory } = render();
    const values = root.all().find((element) => element.classes.includes("unitie-values"))!;
    expect(values.all().some((element) => element.tag === "fieldset")).toBe(false);
    rows()[1].fire("click");
    expect(go).toHaveBeenCalledWith({ page: "value", propertyId: "s", optionId: "b", from });
    expect(memory.focus).toBe("b");
  });

  it("focuses the remembered value", () => {
    expect(render(dictionary, { focus: "b" }).rows().map((row) => row.focused)).toEqual([false, true]);
  });

  it("saves a move immediately without writing unsaved settings", async () => {
    const { moves, save, payload, root, rows } = render();
    root.field("Display label").value = "Typed only";
    moves("Move down")[0].fire("click");
    await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(payload().properties[0].options.map((option) => option.id)).toEqual(["b", "a"]);
    expect(payload().properties[0].label).toBe("Status");
    await vi.waitFor(() => expect(rows().map((row) => row.dataset.rowId)).toEqual(["b", "a"]));
    expect(root.field("Display label").value).toBe("Typed only");
    // The pressed direction is now disabled, so focus stays on the moved row's other button.
    expect(moves("Move up")[1].focused).toBe(true);
  });

  it("keeps the settings under a disclosure and saves them from the header", async () => {
    const { root, run, payload, go } = render();
    const details = root.all().find((element) => element.tag === "details")!;
    expect(details.children[0].tag).toBe("summary");
    expect(details.children[0].text).toBe("Settings");
    expect(details.field("Description").value).toBe("Old.");
    const typed = { "Display label": " Stage ", Description: "Stage of the work.", Guidance: "Keep current.",
      "Storage type": "list", Editor: "multi-select" };
    for (const [label, value] of Object.entries(typed)) root.field(label).value = value;
    chooseIcon(root, "flag");
    run("Save");
    await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
    expect(payload().properties[0]).toMatchObject({
      label: "Stage", description: "Stage of the work.", guidance: "Keep current.", icon: "flag",
      storage: "list", editor: "multi-select", options: status.options,
    });
    expect(go).not.toHaveBeenCalled();
  });

  it("shows a rejected save and keeps what was typed", async () => {
    const { root, run, save } = render();
    save.mockRejectedValueOnce(new Error("Storage changed."));
    root.field("Display label").value = "Stage";
    run("Save");
    await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
    expect(root.field("Display label").value).toBe("Stage");
  });

  it("adds an option and opens its value page", async () => {
    const { root, addForm, payload, go } = render();
    root.field("New value").value = " blocked ";
    addForm().fire("submit");
    await vi.waitFor(() => expect(go).toHaveBeenCalled());
    const added = payload().properties[0].options[2];
    expect(added.value).toBe("blocked");
    expect(go).toHaveBeenCalledWith({ page: "value", propertyId: "s", optionId: added.id, from });
  });

  it.each([["  ", "Enter a value."], ["done", "This value already exists."]])("refuses the value %j", async (value, message) => {
    const { root, addForm, save, go } = render();
    root.field("New value").value = value;
    addForm().fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain(message));
    expect(save).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it.each([
    ["Display label", "Stage"], ["Description", "New."], ["Guidance", "Keep current."],
    ["Storage type", "list"], ["Editor", "multi-select"],
  ])("refuses to add a value while %s is unsaved, keeping both texts", async (field, typed) => {
    const { root, addForm, save, go } = render();
    root.field(field).value = typed;
    root.field("New value").value = "blocked";
    addForm().fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Save or discard your settings changes before adding a value."));
    expect(root.field(field).value).toBe(typed);
    expect(root.field("New value").value).toBe("blocked");
    expect(save).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it("refuses to add a value while the icon is unsaved", async () => {
    const { root, addForm, save, go } = render();
    chooseIcon(root, "flag");
    root.field("New value").value = "blocked";
    addForm().fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Save or discard your settings changes before adding a value."));
    expect(root.button("flag")).toBeDefined();
    expect(save).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
  });

  it("keeps an unknown icon that was not touched", async () => {
    const { root, run, payload } = render({ ...dictionary, properties: [{ ...status, icon: "no-such-icon" }] });
    run("Save");
    await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
    expect(payload().properties[0].icon).toBe("no-such-icon");
  });

  it("shows each value's colour dot and icon in its row", () => {
    const { rows } = render({ ...dictionary, properties: [{ ...status,
      options: [{ id: "a", value: "planned", color: "#336699", icon: "flag" }, { id: "b", value: "done" }] }] });
    const marks = (row: number) => rows()[row].all();
    expect(marks(0).find((element) => element.classes.includes("unitie-dot"))!.style.backgroundColor).toBe("#336699");
    expect(marks(0).find((element) => element.classes.includes("unitie-icon"))!.dataset.icon).toBe("flag");
    expect(marks(1).some((element) => element.classes.includes("unitie-dot") || element.classes.includes("unitie-icon"))).toBe(false);
  });

  it("adds a value once the settings are saved", async () => {
    const { root, addForm, run, go } = render();
    root.field("Display label").value = " Stage ";
    run("Save");
    await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
    root.field("New value").value = "blocked";
    addForm().fire("submit");
    await vi.waitFor(() => expect(go).toHaveBeenCalled());
  });

  it("says a second change is ignored while one is being saved", async () => {
    const { root, run, save, moves } = render();
    let finish = () => {};
    save.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    moves("Move down")[0].fire("click");
    run("Save");
    await vi.waitFor(() => expect(root.texts()).toContain("A change is already being saved."));
    expect(save).toHaveBeenCalledOnce();
    finish();
    await vi.waitFor(() => expect(root.texts()).not.toContain("A change is already being saved."));
  });

  it("offers values once the editor is saved as a choice", async () => {
    const { root, run, addForm } = render({ ...dictionary,
      properties: [{ ...status, editor: "text", options: [] }] });
    expect(addForm().hidden).toBe(true);
    root.field("Editor").value = "select";
    run("Save");
    await vi.waitFor(() => expect(addForm().hidden).toBe(false));
  });

  it("says when the property is gone and offers no action", () => {
    const { root, actions } = render(dictionary, {}, "gone");
    expect(root.texts()).toEqual(["This property was not found."]);
    expect(actions.size).toBe(0);
  });
});
