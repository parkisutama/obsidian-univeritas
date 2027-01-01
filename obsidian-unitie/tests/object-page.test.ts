// @ts-expect-error The project has no Node types.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { PageMemory } from "../src/ui/routes";
import { renderObjectPage } from "../src/ui/ObjectPage";
import { fakeContext } from "./helpers/context";
import { Modal } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const dictionary: Dictionary = {
  ...emptyDictionary(),
  properties: [
    { id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
    { id: "d", key: "due", label: "Due", storage: "text", editor: "text", options: [] },
    { id: "o", key: "owner", label: "Owner", storage: "text", editor: "text", options: [] },
  ],
  base: [{ ref: "s" }],
  objects: [
    { id: "p", name: "Project", guidance: "One per outcome.", marker: { key: "type", value: "project" }, properties: [{ ref: "d" }] },
    { id: "t", name: "Task", marker: { key: "type", value: "task" }, properties: [] },
  ],
};

/** id "" renders the Note standard. */
function render(id = "p", memory: PageMemory = {}) {
  const page = fakeContext(dictionary, memory);
  renderObjectPage(page.element, page.context, id ? { page: "object", id } : { page: "standard" });
  const all = () => page.root.all();
  const rows = () => all().filter((element) => element.classes.includes("unitie-row"));
  const order = () => rows().map((row) => row.dataset.rowId);
  // Icon actions carry their name in aria-label, as "Move up: Status".
  const buttons = (text: string) => all().filter((element) => element.tag === "button"
    && (element.text === text || !!element.attrs["aria-label"]?.startsWith(`${text}: `)));
  const formWith = (button: string) => all().find((element) => element.tag === "form"
    && element.all().some((child) => child.tag === "button" && child.text === button))!;
  const template = () => page.root.field("Markdown template");
  const add = (ref: string) => {
    page.root.field("Property to add").value = ref;
    formWith("Add to schema").fire("submit");
  };
  return { ...page, rows, order, buttons, formWith, template, add };
}

describe("object page", () => {
  it("shows guidance, then properties and new note settings", () => {
    const { root, order, buttons } = render();
    expect(root.all().filter((element) => element.tag === "h3").map((element) => element.text))
      .toEqual(["Properties", "New notes"]);
    expect(root.texts()).toEqual(expect.arrayContaining(["type: project", "One per outcome."]));
    expect(order()).toEqual(["s", "d"]);
    for (const text of ["Move up", "Move down", "Edit usage"]) expect(buttons(text)).toHaveLength(2);
    expect(root.all().some((element) => element.tag === "select")).toBe(true);
  });

  it("opens a property from its row and focuses that row on return", () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.rows()[1].fire("click");
    expect(first.go).toHaveBeenCalledWith({ page: "property", id: "d", from: { page: "object", id: "p" } });
    expect(render("p", memory).rows().map((row) => row.focused)).toEqual([false, true]);
    expect(render("p", memory).rows().map((row) => row.focused)).toEqual([false, false]);
  });

  it("reorders properties, keeping typed template text and focus on the moved row", async () => {
    const { buttons, order, payload, template } = render();
    template().value = "# Draft";
    buttons("Move down")[0].fire("click");
    await vi.waitFor(() => expect(order()).toEqual(["d", "s"]));
    expect(payload().objects[0].properties).toEqual([{ ref: "d", position: 0 }, { ref: "s", position: 1 }]);
    expect(template().value).toBe("# Draft");
    expect(payload().templates).toEqual([]);
    expect(buttons("Move up")[1].focused).toBe(true);
  });

  it("shows a failed move on the page", async () => {
    const { root, buttons, order, save } = render();
    save.mockRejectedValueOnce(new Error("Storage changed."));
    buttons("Move down")[0].fire("click");
    await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
    expect(order()).toEqual(["s", "d"]);
  });

  it("says a second change is ignored while one is running", async () => {
    const { root, buttons, save } = render();
    save.mockImplementationOnce(() => new Promise<void>(() => {}));
    buttons("Move down")[0].fire("click");
    buttons("Move down")[0].fire("click");
    await vi.waitFor(() => expect(root.texts()).toContain("A change is already being saved."));
    expect(save).toHaveBeenCalledOnce();
  });

  it("reveals the picker from the header and adds a property", async () => {
    const { root, run, formWith, add, order, rows, template, payload } = render();
    const form = formWith("Add to schema");
    expect(form.hidden).toBe(true);
    template().value = "# Draft";
    run("Add property");
    expect(form.hidden).toBe(false);
    expect(root.field("Property to add").focused).toBe(true);
    add("o");
    await vi.waitFor(() => expect(order()).toEqual(["s", "d", "o"]));
    expect(payload().objects[0].properties).toEqual([{ ref: "d" }, { ref: "o" }]);
    expect(template().value).toBe("# Draft");
    expect(form.hidden).toBe(true);
    expect(rows()[2].focused).toBe(true);
  });

  it("refuses a property the schema already has", () => {
    const { root, add, save } = render();
    add("s");
    expect(root.texts()).toContain("This property is already in the effective schema.");
    expect(save).not.toHaveBeenCalled();
  });

  it("saves usage, keeping typed template text", async () => {
    const { root, buttons, formWith, payload, template } = render();
    template().value = "# Draft";
    buttons("Edit usage")[1].fire("click");
    expect(buttons("Edit usage")[1].disabled).toBe(true);
    root.field("Default value").value = "soon";
    formWith("Save usage").fire("submit");
    await vi.waitFor(() => expect(buttons("Edit usage")[1].disabled).toBe(false));
    expect(payload().objects[0].properties).toEqual([{ ref: "d", recommended: false, defaultValue: "soon" }]);
    expect(formWith("Save usage")).toBeUndefined();
    expect(template().value).toBe("# Draft");
  });

  it("puts Save usage and Cancel in one button row", () => {
    const { root, buttons } = render();
    buttons("Edit usage")[1].fire("click");
    const row = root.button("Save usage").parentElement!;
    expect(row.classes).toContain("unitie-buttons");
    expect(row.children.map((child) => child.text)).toEqual(["Save usage", "Cancel"]);
  });

  it("keeps an open usage form and its typing through a reorder", async () => {
    const { root, buttons, order } = render();
    buttons("Edit usage")[1].fire("click");
    root.field("Default value").value = "soon";
    buttons("Move up")[1].fire("click");
    await vi.waitFor(() => expect(order()).toEqual(["d", "s"]));
    expect(root.field("Default value").value).toBe("soon");
    expect(buttons("Edit usage")[0].disabled).toBe(true);
  });

  it("saves the template, updating the same one the second time", async () => {
    const { root, formWith, template, payload, save } = render();
    template().value = "# One";
    formWith("Save template").fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
    template().value = "# Two";
    formWith("Save template").fire("submit");
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(payload().templates).toEqual([expect.objectContaining({ objectId: "p", name: "Project", markdown: "# Two" })]);
  });

  it("keeps the template text when saving it fails", async () => {
    const { root, formWith, template, save } = render();
    save.mockRejectedValueOnce(new Error("Storage changed."));
    template().value = "# Draft";
    formWith("Save template").fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
    expect(template().value).toBe("# Draft");
  });

  it("edits the object in place without undoing a later reorder", async () => {
    const { root, buttons, formWith, order, payload, template } = render();
    template().value = "# Draft";
    root.button("Edit object").fire("click");
    expect(root.field("Object name").focused).toBe(true);
    buttons("Move down")[0].fire("click");
    await vi.waitFor(() => expect(order()).toEqual(["d", "s"]));
    root.field("Object name").value = "Initiative";
    root.field("Type marker key").value = "type";
    root.field("Type marker value").value = "initiative";
    root.all().find((element) => element.tag === "textarea" && element.attrs.name === "guidance")!.value = "New rule.";
    root.all().find((element) => element.tag === "form" && element.texts().includes("Save object"))!.fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("type: initiative"));
    expect(payload().objects[0]).toMatchObject({ name: "Initiative", guidance: "New rule." });
    expect(payload().objects[0].properties.map((usage) => usage.ref)).toEqual(["d", "s"]);
    expect(root.texts()).toContain("New rule.");
    expect(root.all().some((element) => element.text === "Save object")).toBe(false);
    expect(template().value).toBe("# Draft");
    expect(root.button("Edit object").focused).toBe(true);
  });

  it("marks the properties inherited from the Note standard and opens it", () => {
    const { root, rows, go } = render();
    expect(rows().map((row) => row.texts().includes("Note standard"))).toEqual([true, false]);
    const link = root.button("Open Note standard");
    expect(link.classes).toContain("unitie-link");
    expect(link.parentElement!.text).toBe("Properties marked Note standard go into every note.");
    link.fire("click");
    expect(go).toHaveBeenCalledWith({ page: "standard" });
  });

  it("says where the Note standard goes and which objects it affects", () => {
    const { root, order, rows, go } = render("");
    expect(root.texts()).toContain(
      "These properties go into every note created with Unitie, on top of each object's own.");
    expect(rows()[0].texts()).not.toContain("Note standard");
    expect(root.all().some((element) => element.text === "Open Note standard")).toBe(false);
    rows()[0].fire("click");
    expect(go).toHaveBeenCalledWith({ page: "property", id: "s", from: { page: "standard" } });
    expect(root.texts()).toContain("Affects Project, Task.");
    expect(order()).toEqual(["s"]);
    expect(root.all().filter((element) => element.tag === "h3").map((element) => element.text)).toEqual(["Properties"]);
    expect(root.all().some((element) => element.text === "Edit object")).toBe(false);
  });

  it("says when the object is gone and offers no action", () => {
    const { root, actions } = render("gone");
    expect(root.texts()).toEqual(["This object was not found."]);
    expect(actions.size).toBe(0);
  });

  it("closes the edit form on Cancel and returns focus to Edit object", () => {
    const { root, save } = render();
    const edit = root.button("Edit object");
    edit.fire("click");
    root.button("Cancel").fire("click");
    expect(root.all().some((element) => element.text === "Save object")).toBe(false);
    expect(edit.disabled).toBe(false);
    expect(edit.focused).toBe(true);
    expect(save).not.toHaveBeenCalled();
    edit.fire("click");
    expect(root.field("Object name").value).toBe("Project");
  });

  const draftLine = (root: ReturnType<typeof render>["root"]) =>
    root.all().find((element) => element.classes.includes("unitie-draft"))!;

  it("keeps unsaved template text when a property row is opened, writing nothing", () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.template().value = "# Draft";
    first.template().fire("input");
    first.rows()[1].fire("click");
    const back = render("p", memory);
    expect(back.template().value).toBe("# Draft");
    expect(draftLine(back.root).hidden).toBe(false);
    expect(back.save).not.toHaveBeenCalled();
    back.root.button("Discard changes").fire("click");
    expect(back.template().value).toBe("");
    expect(draftLine(back.root).hidden).toBe(true);
    expect(render("p", memory).template().value).toBe("");
  });

  it("clears the template draft once it is saved", async () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.save.mockRejectedValueOnce(new Error("Load the store before editing."));
    first.template().value = "# Draft";
    first.template().fire("input");
    first.formWith("Save template").fire("submit");
    await vi.waitFor(() => expect(first.root.texts()).toContain("Load the store before editing."));
    const { root, formWith, template } = render("p", memory);
    expect(template().value).toBe("# Draft");
    formWith("Save template").fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Saved."));
    expect(memory.draft).toBeUndefined();
    expect(draftLine(root).hidden).toBe(true);
  });

  it("groups each row's actions so a narrow pane can put them on their own line", () => {
    const { root } = render();
    const groups = root.all().filter((element) => element.classes.includes("unitie-row-actions"));
    expect(groups.map((group) => group.children.map((button) => button.attrs["aria-label"])))
      .toEqual([["Move up: Status", "Move down: Status", "Edit usage: Status"],
        ["Move up: Due", "Move down: Due", "Edit usage: Due"]]);
    for (const button of groups.flatMap((group) => group.children)) {
      expect(button.classes).toEqual(["clickable-icon", "unitie-icon-action"]);
      expect(button.text).toBe("");
      expect(button.attrs.type).toBe("button");
    }
    expect(groups[0].children.map((button) => button.dataset.icon))
      .toEqual(["lucide-arrow-up", "lucide-arrow-down", "lucide-pencil"]);
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    const narrow = css.slice(css.indexOf("@container (max-width: 600px)"), css.indexOf(".unitie-view li {"));
    expect(narrow).toMatch(/\.unitie-row-actions \{\s*flex-basis: 100%;/);
  });
});

describe("object page layout", () => {
  it("omits guidance when the object has none", () => {
    const { root } = render("t");
    expect(root.texts()).not.toContain("No guidance yet.");
    const facts = root.all().find((element) => element.classes.includes("unitie-facts"))!;
    expect(facts.texts()).toEqual(["type: task", "Edit object"]);
  });

  it("saves the default folder from an inline form with a named Save button", () => {
    const { root } = render();
    const forms = root.all().filter((element) => element.classes.includes("unitie-inline-form"));
    expect(forms.map((form) => form.children.find((child) => child.tag === "button")!.attrs["aria-label"]))
      .toEqual(["Save default folder", "Save template file"]);
    for (const form of forms) expect(form.button("Save")).toBeDefined();
    expect(root.field("Markdown template").attrs.rows).toBe("8");
  });

  it("puts Delete object in the header when the page has one", async () => {
    const page = fakeContext(dictionary);
    page.context.secondaryAction = (text, run) => {
      const button = page.header.createEl("button", { text });
      button.addEventListener("click", run);
      return button as unknown as HTMLButtonElement;
    };
    renderObjectPage(page.element, page.context, { page: "object", id: "p" });
    expect(page.root.all().some((element) => element.text === "Delete object")).toBe(false);
    Modal.last = undefined;
    page.header.button("Delete object").fire("click");
    Modal.last!.contentEl.button("Delete").fire("click");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalledWith({ page: "objects" }));
  });
});

describe("deleting an object", () => {
  const templated = { ...dictionary, templates: [{ id: "tp", name: "Project", objectId: "p", markdown: "Body" }] };
  function setup() {
    const page = fakeContext(templated);
    renderObjectPage(page.element, page.context, { page: "object", id: "p" });
    Modal.last = undefined;
    const button = () => page.root.button("Delete object");
    const answer = (text: string) => Modal.last!.contentEl.button(text).fire("click");
    return { ...page, button, answer };
  }

  it("is not offered for the Note standard", () => {
    expect(render("").buttons("Delete object")).toEqual([]);
  });

  it("names the object and deletes nothing on Cancel", async () => {
    const page = setup();
    expect(page.button().classes).not.toContain("mod-cta");
    page.button().fire("click");
    expect(Modal.last!.titleEl.text).toBe('Delete object "Project"?');
    expect(Modal.last!.contentEl.button("Cancel").focused).toBe(true);
    page.answer("Cancel");
    await vi.waitFor(() => expect(page.button().disabled).toBe(false));
    expect(page.update).not.toHaveBeenCalled();
    expect(page.save).not.toHaveBeenCalled();
    expect(page.button().focused).toBe(true);
  });

  it("removes the object and its template in one save, drops the draft and lists objects", async () => {
    const page = setup();
    page.button().fire("click");
    page.answer("Delete");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalledWith({ page: "objects" }));
    expect(page.save).toHaveBeenCalledOnce();
    expect(page.payload().objects.map((entry) => entry.id)).toEqual(["t"]);
    expect(page.payload().templates).toEqual([]);
    expect(page.payload().properties).toHaveLength(3);
    expect(page.forget).toHaveBeenCalledOnce();
  });

  it("removes from the stored dictionary, keeping what another writer added", async () => {
    const page = setup();
    page.button().fire("click");
    page.replace({ ...templated, base: [] });
    page.answer("Delete");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalled());
    expect(page.payload().base).toEqual([]);
  });

  it("stays and reports when the save is stale", async () => {
    const page = setup();
    page.save.mockRejectedValueOnce(new Error("Storage changed."));
    page.button().fire("click");
    page.answer("Delete");
    await vi.waitFor(() => expect(page.root.texts()).toContain("Storage changed."));
    expect(page.payload().objects).toHaveLength(2);
    expect(page.forget).not.toHaveBeenCalled();
    expect(page.go).not.toHaveBeenCalled();
  });
});

describe("object page forms", () => {
  const usageForm = (page: ReturnType<typeof render>) => page.root.all()
    .find((element) => element.classes.includes("unitie-usage-draft"));

  it("cancels Add property and refocuses the header button", () => {
    const page = render();
    page.run("Add property");
    const form = page.formWith("Add to schema");
    page.root.field("Property to add").value = "o";
    form.button("Cancel").fire("click");
    expect(form.hidden).toBe(true);
    expect(page.header.button("Add property").focused).toBe(true);
    expect(page.save).not.toHaveBeenCalled();
  });

  it("explains an empty dictionary and links to Properties", () => {
    const page = fakeContext({ ...emptyDictionary(), objects: [dictionary.objects[1]] });
    renderObjectPage(page.element, page.context, { page: "object", id: "t" });
    page.run("Add property");
    expect(page.root.texts()).toContain("No properties are defined yet.");
    expect(page.root.all().some((element) => element.text === "Property to add")).toBe(false);
    page.root.button("Go to Properties").fire("click");
    expect(page.go).toHaveBeenCalledWith({ page: "properties" });
  });

  it("points the Note standard to Properties first when none is defined", () => {
    const page = fakeContext(emptyDictionary());
    renderObjectPage(page.element, page.context, { page: "standard" });
    expect(page.root.texts()).toContain("Define properties first.");
    expect(page.actions.size).toBe(0);
    page.root.button("Go to Properties").fire("click");
    expect(page.go).toHaveBeenCalledWith({ page: "properties" });
  });

  it("cancels Edit usage, dropping what was typed and refocusing its button", () => {
    const memory: PageMemory = {};
    const page = render("p", memory);
    page.buttons("Edit usage")[1].fire("click");
    page.root.field("Default value").value = "Typed";
    page.root.field("Default value").fire("input");
    usageForm(page)!.button("Cancel").fire("click");
    expect(usageForm(page)).toBeUndefined();
    expect(page.buttons("Edit usage")[1].disabled).toBe(false);
    expect(page.buttons("Edit usage")[1].focused).toBe(true);
    expect(usageForm(render("p", memory))).toBeUndefined();
  });

  it("reopens a usage form with what was typed", async () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.buttons("Edit usage")[1].fire("click");
    first.root.field("Default value").value = "Friday";
    first.root.field("Recommended").checked = true;
    for (const name of ["Default value", "Recommended"]) first.root.field(name).fire("input");
    const back = render("p", memory);
    expect(back.root.field("Default value").value).toBe("Friday");
    expect(back.root.field("Recommended").checked).toBe(true);
    expect(back.save).not.toHaveBeenCalled();
    usageForm(back)!.all().find((element) => element.tag === "form")!.fire("submit");
    await vi.waitFor(() => expect(back.save).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(usageForm(render("p", memory))).toBeUndefined());
  });

  it("reopens the object form with what was typed until Cancel", () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.root.button("Edit object").fire("click");
    first.root.field("Object name").value = "Programme";
    first.root.field("Object name").fire("input");
    const back = render("p", memory);
    expect(back.root.field("Object name").value).toBe("Programme");
    expect(back.root.button("Edit object").disabled).toBe(true);
    back.root.button("Cancel").fire("click");
    expect(render("p", memory).root.texts()).not.toContain("Object name");
  });
});

describe("usage form after review", () => {
  const usageForm = (page: ReturnType<typeof render>) => page.root.all()
    .find((element) => element.classes.includes("unitie-usage-draft"));
  const submit = (page: ReturnType<typeof render>) =>
    usageForm(page)!.all().find((element) => element.tag === "form")!.fire("submit");
  const type = (page: ReturnType<typeof render>, value: string) => {
    page.root.field("Default value").value = value;
    page.root.field("Default value").fire("input");
  };

  it("is gone from the same page once the usage is saved", async () => {
    const page = render();
    page.buttons("Edit usage")[1].fire("click");
    type(page, "Friday");
    submit(page);
    await vi.waitFor(() => expect(page.save).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(usageForm(page)).toBeUndefined());
    expect(page.memory.forms?.["usage:d:text"]).toBeUndefined();
  });

  it("drops a kept choice that no longer exists", () => {
    const select = (ids: string[]): Dictionary => ({ ...dictionary,
      properties: [dictionary.properties[0], { ...dictionary.properties[1], editor: "select",
        options: ids.map((id) => ({ id, value: id })) }, dictionary.properties[2]] });
    const memory: PageMemory = {};
    const open = (payload: Dictionary) => {
      const page = fakeContext(payload, memory);
      renderObjectPage(page.element, page.context, { page: "object", id: "p" });
      return page;
    };
    const first = open(select(["x", "y"]));
    first.root.all().filter((element) => element.attrs["aria-label"]?.startsWith("Edit usage: "))[1].fire("click");
    first.root.field("Default value").value = "y";
    first.root.field("Default value").fire("change");
    const back = open(select(["x"]));
    expect(back.root.field("Default value").value).toBe("");
    expect(memory.forms).toEqual({});
  });

  it("warns when the stored usage changed since the typing, and can discard it", () => {
    const memory: PageMemory = {};
    const first = render("p", memory);
    first.buttons("Edit usage")[1].fire("click");
    type(first, "Friday");
    const warnings = (page: ReturnType<typeof render>["root"]) => page.all()
      .filter((element) => element.text === "The stored value changed since you typed this." && !element.hidden);
    expect(warnings(render("p", memory).root)).toHaveLength(0);
    const synced = fakeContext({ ...dictionary, objects: [
      { ...dictionary.objects[0], properties: [{ ref: "d", defaultValue: "Monday" }] }, dictionary.objects[1]] }, memory);
    renderObjectPage(synced.element, synced.context, { page: "object", id: "p" });
    expect(warnings(synced.root)).toHaveLength(1);
    synced.root.button("Discard changes").fire("click");
    expect(synced.root.field("Default value").value).toBe("Monday");
    expect(warnings(synced.root)).toHaveLength(0);
    expect(memory.forms).toEqual({});
    expect(synced.save).not.toHaveBeenCalled();
  });
});
