import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { valueUsage } from "../src/domain/Delete";
import type { PageMemory } from "../src/ui/routes";
import { renderValuePage } from "../src/ui/ValuePage";
import { fakeContext } from "./helpers/context";
import { FuzzySuggestModal, Modal, TFile } from "./helpers/obsidian";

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
    expect(root.texts()).toEqual(expect.arrayContaining(["Used by:", "Project"]));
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

/** A vault holding these notes; `null` stands for a note Obsidian has not indexed. */
function vault(notes: Record<string, Record<string, unknown> | null>) {
  const files = Object.keys(notes).map((path) => Object.assign(new TFile(), { path, extension: "md" }));
  return {
    vault: { getMarkdownFiles: () => files, getAbstractFileByPath: (path: string) => files.find((file) => file.path === path) },
    metadataCache: { getFileCache: ({ path }: { path: string }) => notes[path] && { frontmatter: notes[path] } },
  };
}

describe("deleting a value", () => {
  function setup(notes: Record<string, Record<string, unknown> | null> = {}, payload = dictionary) {
    const page = render("a", payload);
    Object.assign(page.context.app, vault(notes));
    Modal.last = undefined;
    const press = () => page.root.button("Delete value").fire("click");
    const asked = () => vi.waitFor(() => expect(Modal.last?.isOpen).toBe(true));
    const answer = (text: string) => Modal.last!.contentEl.button(text).fire("click");
    const text = () => page.root.texts().join(" | ");
    return { ...page, press, asked, answer, text };
  }

  it("asks first with Cancel focused, and Cancel deletes nothing", async () => {
    const page = setup({ "a.md": { status: "done" } });
    page.press();
    await page.asked();
    expect(Modal.last!.titleEl.text).toBe('Delete value "Planned"?');
    expect(Modal.last!.contentEl.button("Cancel").focused).toBe(true);
    page.answer("Cancel");
    await vi.waitFor(() => expect(page.root.button("Delete value").disabled).toBe(false));
    expect(page.update).not.toHaveBeenCalled();
    expect(page.save).not.toHaveBeenCalled();
    expect(page.root.button("Delete value").focused).toBe(true);
  });

  it("deletes nothing when the dialog is closed without an answer", async () => {
    const page = setup();
    page.press();
    await page.asked();
    Modal.last!.close();
    await vi.waitFor(() => expect(page.root.button("Delete value").disabled).toBe(false));
    expect(page.save).not.toHaveBeenCalled();
  });

  it("deletes an unused value in one save, drops the draft and returns to the property", async () => {
    const page = setup();
    page.press();
    await page.asked();
    page.answer("Delete");
    await vi.waitFor(() => expect(page.go).toHaveBeenCalledWith({ page: "property", id: "s", from: undefined }));
    expect(page.save).toHaveBeenCalledOnce();
    expect(page.payload().properties[0].options).toEqual([]);
    expect(page.forget).toHaveBeenCalledOnce();
  });

  it("says where a used value is and does not ask", async () => {
    const notes = Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((n) => [`n${n}.md`, { Status: ["planned"] }]));
    const used = { ...dictionary, objects: [{ ...dictionary.objects[0], properties: [{ ref: "s", defaultOption: "a" }] }] };
    const page = setup(notes, used);
    page.press();
    await vi.waitFor(() => expect(page.text()).toContain("Not deleted"));
    expect(page.text()).toContain("n1.md, n2.md, n3.md, n4.md, n5.md and 2 more");
    expect(page.text()).not.toContain("n6.md");
    expect(page.text()).toContain("Objects: Project");
    expect(page.text()).toContain("Archived");
    expect(Modal.last).toBeUndefined();
    expect(page.save).not.toHaveBeenCalled();
  });

  it("deletes nothing when the scan fails", async () => {
    const page = setup();
    Object.assign(page.context.app, { vault: { getMarkdownFiles: () => { throw new Error("Cannot list notes."); } } });
    page.press();
    await vi.waitFor(() => expect(page.text()).toContain("Cannot list notes."));
    expect(Modal.last).toBeUndefined();
    expect(page.save).not.toHaveBeenCalled();
  });

  it("deletes nothing while a note is not indexed", async () => {
    const page = setup({ "new.md": null });
    page.press();
    await vi.waitFor(() => expect(page.text()).toContain("Not deleted"));
    expect(page.text()).toContain("new.md");
    expect(Modal.last).toBeUndefined();
    expect(page.save).not.toHaveBeenCalled();
  });

  it("scans again after the answer, so a note that took the value meanwhile keeps it", async () => {
    const notes: Record<string, Record<string, unknown>> = { "a.md": {} };
    const page = setup(notes);
    page.press();
    await page.asked();
    notes["a.md"] = { status: "planned" };
    page.answer("Delete");
    await vi.waitFor(() => expect(page.text()).toContain("a.md"));
    expect(page.save).not.toHaveBeenCalled();
    expect(page.go).not.toHaveBeenCalled();
  });

  it("checks the stored dictionary again at the moment of deleting", async () => {
    const page = setup();
    page.press();
    await page.asked();
    page.replace({ ...dictionary, objects: [{ ...dictionary.objects[0], properties: [{ ref: "s", defaultOption: "a" }] }] });
    page.answer("Delete");
    await vi.waitFor(() => expect(page.text()).toContain("Objects: Project"));
    expect(page.save).not.toHaveBeenCalled();
    expect(page.go).not.toHaveBeenCalled();
  });

  it("stays on the page when the save is stale", async () => {
    const page = setup();
    page.save.mockRejectedValueOnce(new Error("Storage changed."));
    page.press();
    await page.asked();
    page.answer("Delete");
    await vi.waitFor(() => expect(page.text()).toContain("Storage changed."));
    expect(page.payload().properties[0].options).toHaveLength(1);
    expect(page.forget).not.toHaveBeenCalled();
    expect(page.go).not.toHaveBeenCalled();
  });

  it("closes the dialog and deletes nothing when the page is left", async () => {
    const page = setup();
    page.press();
    await page.asked();
    page.leave();
    expect(Modal.last!.isOpen).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(page.save).not.toHaveBeenCalled();
  });
});

describe("value page layout", () => {
  it("shows the preview before the fields", () => {
    const { root } = render();
    const all = root.all();
    const at = (cls: string) => all.findIndex((element) => element.classes.includes(cls));
    expect(at("unitie-option-preview")).toBeLessThan(at("unitie-fields"));
    expect(all.find((element) => element.classes.includes("unitie-grid"))!.children.map((label) => label.text))
      .toEqual(["Label", "Stored value"]);
  });

  it("puts Delete value in the header when the page has one", () => {
    const page = fakeContext(dictionary);
    const secondary = vi.fn((text: string) => page.header.createEl("button", { text }) as unknown as HTMLButtonElement);
    page.context.secondaryAction = secondary;
    renderValuePage(page.element, page.context, { page: "value", propertyId: "s", optionId: "a" });
    expect(secondary).toHaveBeenCalledWith("Delete value", expect.any(Function));
    expect(page.root.all().some((element) => element.text === "Delete value")).toBe(false);
  });
});

describe("Enter on the value page", () => {
  it("saves like the header button, but not while composing text", async () => {
    const page = render();
    page.root.field("Label").value = "Queued";
    page.root.field("Label").fire("keydown", { key: "a" });
    page.root.field("Label").fire("keydown", { key: "Enter", isComposing: true });
    expect(page.save).not.toHaveBeenCalled();
    page.root.field("Label").fire("keydown", { key: "Enter" });
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    expect(page.payload().properties[0].options[0].label).toBe("Queued");
  });
});

describe("restored value draft", () => {
  const warning = "The stored value changed since you typed this.";
  const shown = (page: ReturnType<typeof render>) => page.root.all()
    .some((element) => element.text === warning && !element.hidden);
  const labelled = (label: string): Dictionary => ({ ...dictionary, properties: [{ ...dictionary.properties[0],
    options: [{ id: "a", value: "planned", label }] }] });

  it("warns only when a drafted field's stored value changed", async () => {
    const memory: PageMemory = {};
    const first = render("a", labelled("Planned"), memory);
    first.root.field("Label").value = "Mine";
    first.root.field("Label").fire("input");
    expect(shown(render("a", labelled("Planned"), memory))).toBe(false);
    const synced = render("a", labelled("Theirs"), memory);
    expect(synced.root.field("Label").value).toBe("Mine");
    expect(shown(synced)).toBe(true);
    // Still warned on a later visit, until saved or discarded.
    expect(shown(render("a", labelled("Theirs"), memory))).toBe(true);
    const saving = render("a", labelled("Theirs"), memory);
    saving.run("Save");
    await vi.waitFor(() => expect(saving.root.texts()).toContain("Saved."));
    expect(shown(saving)).toBe(false);
  });

  it("ignores the Enter that ends composing, reported as key code 229", () => {
    const page = render();
    page.root.field("Label").fire("keydown", { key: "Enter", keyCode: 229 });
    expect(page.save).not.toHaveBeenCalled();
  });

  it("counts other spellings of numbers and booleans as uses", async () => {
    for (const [value, held] of [["1.0", 1], ["True", true], ["FALSE", false]] as const) {
      const used = valueUsage({ ...emptyDictionary(), properties: [{ ...dictionary.properties[0],
        options: [{ id: "a", value }] }] }, "s", "a", [{ path: "n.md", frontmatter: { status: held } }], JSON.parse);
      expect(used.notes).toEqual(["n.md"]);
    }
    const blank = valueUsage({ ...emptyDictionary(), properties: [{ ...dictionary.properties[0],
      options: [{ id: "a", value: " " }] }] }, "s", "a", [{ path: "n.md", frontmatter: { status: 0 } }], JSON.parse);
    expect(blank.notes).toEqual([]);
  });

  it("deletes nothing while a note's properties are invalid, naming it", async () => {
    const page = render();
    const file = Object.assign(new TFile(), { path: "broken.md", extension: "md" });
    Object.assign(page.context.app, {
      vault: { getMarkdownFiles: () => [file], getAbstractFileByPath: () => file,
        cachedRead: async () => "---\nstatus: [planned\n---\n" },
      metadataCache: { getFileCache: () => ({ sections: [{ type: "yaml" }] }) },
    });
    Modal.last = undefined;
    page.root.button("Delete value").fire("click");
    await vi.waitFor(() => expect(page.root.texts().join(" ")).toContain("invalid properties: broken.md"));
    expect(Modal.last).toBeUndefined();
    expect(page.save).not.toHaveBeenCalled();
  });
});
