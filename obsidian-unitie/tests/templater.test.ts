import { describe, expect, it, vi } from "vitest";
import { exportPackage } from "../src/domain/Export";
import { mergePackage, parsePackage } from "../src/domain/Import";
import { emptyDictionary, parseDictionary, type Dictionary, type ObjectDefinition } from "../src/domain/Model";
import type { PageMemory } from "../src/ui/routes";
import { renderCreateDialog } from "../src/ui/CreateDialog";
import { renderObjectPage } from "../src/ui/ObjectPage";
import { fakeContext } from "./helpers/context";
import { TFile } from "./helpers/obsidian";

vi.mock("obsidian", () => import("./helpers/obsidian"));

const project: ObjectDefinition = {
  id: "p", name: "Project", marker: { key: "type", value: "project" },
  properties: [{ ref: "s", defaultValue: "open" }, { ref: "d" }, { ref: "l" }],
};
const FILE = "Templates/Project.md";
const dictionary: Dictionary = {
  ...emptyDictionary(),
  properties: [
    { id: "c", key: "created", label: "Created", storage: "text", editor: "text", options: [] },
    { id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
    { id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
    { id: "l", key: "related", label: "Related", storage: "list", editor: "list", options: [] },
  ],
  base: [{ ref: "c", defaultValue: "today" }],
  objects: [{ ...project, templaterFile: FILE }],
};
const withoutFile: Dictionary = { ...dictionary, objects: [project] };

describe("the object's Templater file in the dictionary", () => {
  it("is optional, and must be text", () => {
    expect(parseDictionary(withoutFile)).toEqual(withoutFile);
    expect(parseDictionary(dictionary).objects[0].templaterFile).toBe(FILE);
    expect(() => parseDictionary({ ...dictionary, objects: [{ ...project, templaterFile: 3 }] }))
      .toThrow("Invalid Unitie object.");
  });

  it("stays out of packages", () => {
    expect(exportPackage(dictionary)).not.toContain("templaterFile");
    expect(exportPackage(dictionary, ["p"])).not.toContain("templaterFile");
    const text = JSON.stringify({ schemaVersion: 1, ...dictionary });
    expect(parsePackage(text).objects[0].templaterFile).toBeUndefined();
  });

  it("keeps destination folders and editor triggers local during exchange", () => {
    const local: Dictionary = {
      ...dictionary,
      objects: [{ ...project, outputFolder: "Private/Projects" }],
      objectTrigger: { enabled: true, symbol: "!" },
    };
    const exported = exportPackage(local);
    expect(exported).not.toContain("Private/Projects");
    expect(exported).not.toContain("objectTrigger");
    const incoming = parsePackage(JSON.stringify({ schemaVersion: 1, dictionary: local }));
    expect(incoming.objects[0].outputFolder).toBeUndefined();
    expect(incoming.objectTrigger).toBeUndefined();
    const merged = mergePackage(local, incoming, () => undefined);
    expect(merged.conflicts).toEqual([]);
    expect(merged.candidate.objects[0].outputFolder).toBe("Private/Projects");
    expect(merged.candidate.objectTrigger).toEqual(local.objectTrigger);
  });

  it("keeps the local value on import, without reporting a difference for it", () => {
    const same = mergePackage(dictionary, parsePackage(exportPackage(dictionary)), () => undefined);
    expect(same.conflicts).toEqual([]);
    expect(same.candidate.objects[0].templaterFile).toBe(FILE);
    const renamed = parsePackage(exportPackage({ ...dictionary, objects: [{ ...project, name: "Work" }] }));
    const taken = mergePackage(dictionary, renamed, () => "incoming");
    expect(taken.candidate.objects[0]).toMatchObject({ name: "Work", templaterFile: FILE });
  });
});

type Frontmatter = Record<string, unknown>;

function templaterApp(options: {
  made?: Frontmatter; missing?: boolean; unavailable?: boolean; existing?: string[];
  create?: () => Promise<TFile | undefined>; frontmatterError?: Error;
} = {}) {
  const template = Object.assign(new TFile(), { path: FILE, extension: "md" });
  const other = Object.assign(new TFile(), { path: "Archive/Old.md", extension: "md" });
  const existing = new Set(options.existing ?? []);
  const written: Frontmatter = { ...options.made };
  const create = vi.fn(async (_template: unknown, folder: string, name: string, _open: boolean) => {
    if (options.create) return options.create();
    return Object.assign(new TFile(), { path: `${folder === "/" ? "" : `${folder}/`}${name}.md`, extension: "md" });
  });
  const openFile = vi.fn();
  const processFrontMatter = vi.fn(async (_file: unknown, change: (frontmatter: Frontmatter) => void) => {
    if (options.frontmatterError) throw options.frontmatterError;
    change(written);
  });
  const app = {
    vault: {
      getMarkdownFiles: () => options.missing ? [other] : [other, template],
      getAbstractFileByPath: (path: string) => !options.missing && path === FILE ? template : null,
      adapter: { exists: async (path: string) => existing.has(path) },
    },
    fileManager: { processFrontMatter, getNewFileParent: () => ({ path: "Inbox" }) },
    workspace: { getLeaf: () => ({ openFile }) },
    plugins: { plugins: options.unavailable ? {} : { "templater-obsidian": {
      settings: { templates_folder: "Templates" },
      templater: { create_new_note_from_template: create },
    } } },
  };
  return { app, template, create, processFrontMatter, openFile, written, existing };
}

function dialog(vault = templaterApp(), source = dictionary) {
  const page = fakeContext(source);
  renderCreateDialog(page.element, vault.app as never, source, page.context);
  const preview = (path = "Work/Plan") => {
    page.root.field("Object").value = "p";
    page.root.field("Object").fire("change");
    const slash = path.lastIndexOf("/");
    page.root.field("Folder").value = slash < 0 ? "/" : path.slice(0, slash);
    page.root.field("Note name").value = path.slice(slash + 1);
    page.run("Preview note");
  };
  const text = () => page.root.texts().join("\n");
  const create = async (path?: string) => {
    preview(path);
    page.root.button("Create note").fire("click");
    await vi.waitFor(() => expect(text()).toMatch(/Created |not create|already exists|could not be updated/));
  };
  return { ...page, ...vault, vaultApp: vault, preview, create, text };
}

describe("create note with Templater", () => {
  it("previews the file and the ensured properties without running Templater", () => {
    const page = dialog();
    page.preview();
    expect(page.text()).toContain(`Templater template: ${FILE}`);
    for (const line of ['created: "today"', 'status: "open"', "due: empty", "related: empty", 'type: "project"']) {
      expect(page.text()).toContain(line);
    }
    expect(page.create).toBeDefined();
    expect(page.vaultApp.create).not.toHaveBeenCalled();
  });

  it("creates through Templater, ensures the properties and opens the note", async () => {
    const vault = templaterApp({ made: { Status: "draft", type: "meeting", due: "2027-02-01", extra: 1, created: "" } });
    const page = dialog(vault);
    await page.create();
    expect(vault.create).toHaveBeenCalledWith(vault.template, "Work", "Plan", false);
    expect(vault.written).toEqual({
      Status: "draft", type: "project", due: "2027-02-01", extra: 1, created: "today", related: [],
    });
    await vi.waitFor(() => expect(vault.openFile).toHaveBeenCalled());
    expect(page.text()).toContain("Created Work/Plan.md.");
    expect(page.text()).toContain('Status: template "draft", default "open"');
    expect(page.text()).toContain('type: template "meeting" replaced by the object marker "project"');
  });

  it("passes the vault root explicitly, so Templater does not pick its own folder", async () => {
    const vault = templaterApp();
    await dialog(vault).create("Plan.md");
    expect(vault.create).toHaveBeenCalledWith(vault.template, "/", "Plan", false);
  });

  it("refuses an existing target", async () => {
    const vault = templaterApp({ existing: ["Work/Plan.md"] });
    const page = dialog(vault);
    await page.create();
    expect(page.text()).toContain("A file already exists at this path.");
    expect(vault.create).not.toHaveBeenCalled();
    expect(vault.processFrontMatter).not.toHaveBeenCalled();
  });

  it("rejects an invalid path at preview", () => {
    const page = dialog();
    page.preview("../Plan");
    expect(page.text()).toContain("Enter a valid vault-relative note path.");
  });

  it.each([
    ["no file", false, "Templater did not create the note. No file was found at Work/Plan.md."],
    ["a file", true, "Templater did not create the note. A file was left at Work/Plan.md."],
  ])("reports Templater returning nothing and leaving %s", async (_, left, said) => {
    const vault = templaterApp({ create: async () => {
      if (left) vault.existing.add("Work/Plan.md");
      return undefined;
    } });
    const page = dialog(vault);
    await page.create();
    expect(page.text()).toContain(said);
    expect(vault.openFile).not.toHaveBeenCalled();
  });

  it("reports the file left behind when its properties cannot be updated", async () => {
    const page = dialog(templaterApp({ frontmatterError: new Error("Bad YAML.") }));
    await page.create();
    expect(page.text()).toContain("Work/Plan.md was created, but its properties could not be updated: Bad YAML.");
  });

  it.each([
    ["the file is missing", { missing: true }, `The Templater template ${FILE} was not found.`],
    ["Templater is not available", { unavailable: true }, "Templater is not available."],
  ])("offers the built-in template when %s", (_, options, said) => {
    const page = dialog(templaterApp(options));
    page.preview();
    expect(page.text()).toContain(said);
    expect(page.text()).toContain("The Markdown template below is used instead.");
    expect(page.root.field("Markdown template").parentElement!.hidden).toBe(false);
    expect(page.root.all().some((element) => element.tag === "pre")).toBe(true);
  });

  it("hides the Markdown template only when Templater is used", () => {
    const page = dialog();
    page.preview();
    expect(page.root.field("Markdown template").parentElement!.hidden).toBe(true);
    const plain = dialog(templaterApp(), withoutFile);
    plain.preview();
    expect(plain.root.field("Markdown template").parentElement!.hidden).toBe(false);
    expect(plain.text()).not.toContain("Templater template:");
    expect(plain.text()).not.toContain("is used instead");
  });
});

describe("folder and note name", () => {
  const fill = (page: ReturnType<typeof dialog>, folder: string, name: string) => {
    page.root.field("Folder").value = folder;
    page.root.field("Note name").value = name;
    page.run("Preview note");
  };

  it("replaces the single path field and says what an empty folder and a moving template do", () => {
    const page = dialog();
    expect(page.root.texts()).not.toContain("Note path");
    expect(page.root.texts()).toContain("Optional. Empty means Obsidian's default location for new notes. "
      + "A Templater template may move the note itself (tp.file.move), and it is left where the template puts it.");
  });

  it("uses Obsidian's new-note location when the folder is empty", async () => {
    const vault = templaterApp();
    const page = dialog(vault);
    fill(page, "  ", "Plan");
    expect(page.text()).toContain("Note: Inbox/Plan.md");
    page.root.button("Create note").fire("click");
    await vi.waitFor(() => expect(vault.create).toHaveBeenCalledWith(vault.template, "Inbox", "Plan", false));
  });

  it("refuses a name that is a path", () => {
    const page = dialog();
    fill(page, "Work", "a/Plan");
    expect(page.text()).toContain("Enter a note name without folders.");
  });

  it("follows a note the template moved, without moving it back", async () => {
    const moved = Object.assign(new TFile(), { path: "Archive/Plan.md", extension: "md" });
    const vault = templaterApp({ create: async () => moved });
    const page = dialog(vault);
    await page.create("Work/Plan");
    await vi.waitFor(() => expect(vault.openFile).toHaveBeenCalledWith(moved));
    expect(vault.processFrontMatter.mock.calls[0][0]).toBe(moved);
    expect(page.text()).toContain("Created Archive/Plan.md.");
  });
});

describe("choosing the Templater file on the object page", () => {
  function objectPage(source = withoutFile, vault = templaterApp(), memory: PageMemory = {}) {
    const page = fakeContext(source, memory);
    (page.context as { app: unknown }).app = vault.app;
    renderObjectPage(page.element, page.context, { page: "object", id: "p" });
    const select = () => page.root.field("Templater template");
    const save = () => page.root.all().find((element) => element.tag === "form"
      && element.children.some((child) => child.attrs["aria-label"] === "Save template file"))!.fire("submit");
    return { ...page, select, save_: save };
  }

  it("lists markdown files, those in the Templater folder first, and saves the choice", async () => {
    const page = objectPage();
    expect(page.select().children.map((option) => option.value)).toEqual(["", FILE, "Archive/Old.md"]);
    page.select().value = FILE;
    page.save_();
    await vi.waitFor(() => expect(page.payload().objects[0].templaterFile).toBe(FILE));
    await vi.waitFor(() => expect(page.root.texts()).toContain("Saved."));
    page.select().value = "";
    page.save_();
    await vi.waitFor(() => expect(page.payload().objects[0]).not.toHaveProperty("templaterFile"));
  });

  it("keeps showing a stored file that is gone", () => {
    const page = objectPage(dictionary, templaterApp({ missing: true }));
    expect(page.select().value).toBe(FILE);
    expect(page.root.texts()).toContain(`${FILE} (not found)`);
  });

  it("keeps the file when the object is edited", async () => {
    const page = objectPage(dictionary);
    page.root.button("Edit object").fire("click");
    page.root.field("Object name").value = "Work";
    page.root.all().find((element) => element.tag === "form" && element.texts().includes("Save object"))!.fire("submit");
    await vi.waitFor(() => expect(page.payload().objects[0].name).toBe("Work"));
    expect(page.payload().objects[0].templaterFile).toBe(FILE);
  });
});
