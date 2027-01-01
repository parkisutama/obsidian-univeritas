import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { Store } from "../src/platform/Store";
import { UnitieSettings } from "../src/ui/Settings";
import { ElementStub } from "./helpers/dom";

const modals = vi.hoisted(() => [] as any[]);

vi.mock("obsidian", () => ({
  normalizePath: (path: string) => path,
  setIcon: () => {},
  parseYaml: JSON.parse,
  Notice: class {},
  Modal: class {
    contentEl = new ElementStub();
    titleEl = new ElementStub();
    constructor() { modals.push(this); }
    open(this: any) { this.onOpen(); }
    close(this: any) { this.onClose(); }
  },
  FuzzySuggestModal: class {},
  AbstractInputSuggest: class {},
  TFolder: class {},
  PluginSettingTab: class {
    containerEl = new ElementStub();
    constructor(readonly app: unknown) {}
  },
}));

const snapshot = { revision: 0, payload: emptyDictionary() };

describe("settings panel", () => {
  const load = vi.fn();
  const commit = vi.fn();
  let view: UnitieSettings;
  let root: ElementStub;
  const actions = () => root.all().filter((element) => element.classes.includes("mod-cta"));
  const choose = (page: string) => {
    const tab = root.all().find((element) => element.attrs.id === `unitie-settings-tab-${page}`)!;
    tab.fire("click");
  };
  const show = async (panel = view) => {
    panel.display();
    await vi.waitFor(() => expect(heading().text).toBeTruthy());
  };
  const heading = () => root.all().find((element) => element.classes.includes("unitie-title"))!;
  const back = () => root.all().find((element) => element.classes.includes("unitie-back"))!;

  beforeEach(() => {
    load.mockReset().mockResolvedValue(snapshot);
    commit.mockReset().mockImplementation(async (_base, payload) => ({ revision: 1, payload }));
    const store = { load, commit } as unknown as Store<Dictionary>;
    const plugin = { app: { vault: { getMarkdownFiles: () => [] } }, manifest: {} };
    view = new UnitieSettings(plugin as never, () => store);
    root = view.containerEl as unknown as ElementStub;
  });

  it("starts on the overview", async () => {
    await show();
    expect(heading().text).toBe("Overview");
    expect(actions().map((button) => button.text)).toEqual(["Add a property"]);
  });

  it("removes the left page's action while the next page loads", async () => {
    await show();
    load.mockReturnValue(new Promise(() => {}));
    choose("objects");
    expect(actions()).toEqual([]);
  });

  it("focuses the heading after a page's own control navigates", async () => {
    await show();
    actions()[0].fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(heading().focused).toBe(true);
  });

  it("opens Properties with the filter Missing description asks for", async () => {
    load.mockResolvedValue(withValue);
    await show();
    choose("properties");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    const search = () => root.all().find((element) => element.attrs.type === "search")!;
    search().value = "zzz";
    search().fire("input");
    choose("overview");
    await vi.waitFor(() => expect(heading().text).toBe("Overview"));
    root.button("Missing description").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(root.button("No description").attrs["aria-pressed"]).toBe("true");
    expect(search().value).toBe("");
    // The preset applies once; a later choice stays.
    root.button("All").fire("click");
    view.hide();
    await show();
    await vi.waitFor(() => expect(root.button("All").attrs["aria-pressed"]).toBe("true"));
  });

  it("goes back from a detail page to its parent, with the new title focused", async () => {
    load.mockResolvedValue(withValue);
    await show();
    expect(back().hidden).toBe(true);
    await view.showProperty("s", "a");
    expect(heading().tag).toBe("h2");
    expect(back().attrs["aria-label"]).toBe("Back to Status");
    back().fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    expect(heading().focused).toBe(true);
    expect(back().attrs["aria-label"]).toBe("Back to Properties");
  });

  it("titles a failed detail route with its section", async () => {
    await show();
    load.mockRejectedValue(new Error("Cannot read."));
    await view.showProperty("gone");
    expect(heading().text).toBe("Properties");
    expect(root.texts()).toContain("Cannot read.");
    expect(root.texts()).not.toContain("Not found");
  });

  const withValue = {
    revision: 0,
    payload: { ...emptyDictionary(), properties: [{ id: "s", key: "status", label: "Status", storage: "text", editor: "select",
      options: [{ id: "a", value: "planned", label: "Planned" }] }] },
  };

  it("opens a linked property or value with the heading focused", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    expect(heading().text).toBe("Planned");
    expect(heading().focused).toBe(true);
    expect(root.field("Stored value").value).toBe("planned");
    await view.showProperty("s");
    expect(heading().text).toBe("Status");
  });

  it("shows property fields directly and puts Delete property beside Save", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s");
    expect(root.field("Display label").value).toBe("Status");
    expect(root.all().some((element) => element.tag === "details")).toBe(false);
    const actions = root.all().find((element) => element.classes.includes("unitie-actions"))!;
    expect(actions.button("Save")).toBeDefined();
    expect(actions.button("Delete property")).toBeDefined();
  });

  it("renames the heading and back button after a save", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    root.field("Label").value = "Queued";
    actions()[0].fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Queued"));
    expect(back().attrs["aria-label"]).toBe("Back to Status");
    expect(root.texts()).toContain("Saved.");
  });

  it("drops the draft of a deleted value", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    root.button("Delete value").fire("click");
    await vi.waitFor(() => expect(modals).toHaveLength(1));
    modals[0].contentEl.button("Delete").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    expect(commit.mock.calls[0][1].properties[0].options).toEqual([]);
    await view.showProperty("s", "a");
    expect(root.field("Label").value).toBe("Planned");
  });

  it("restores a list's filter, scroll and focused row", async () => {
    load.mockResolvedValue(withValue);
    await show();
    choose("properties");
    const search = () => root.all().find((element) => element.attrs.type === "search")!;
    await vi.waitFor(() => expect(search()).toBeDefined());
    search().value = "stat";
    search().fire("input");
    root.scrollTop = 120;
    root.button("Status").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    expect(root.scrollTop).toBe(0);
    choose("properties");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(search().value).toBe("stat");
    expect(root.scrollTop).toBe(0);
    root.button("Status").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    // Returning by the back button is what restores the scroll.
    back().fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    root.scrollTop = 120;
    root.button("Status").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    back().fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(root.scrollTop).toBe(120);
    expect(root.button("Status").focused).toBe(true);
  });

  it("keeps the scroll when a page reloads itself", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    root.scrollTop = 80;
    root.button("Discard changes").fire("click");
    await vi.waitFor(() => expect(root.field("Label").value).toBe("Planned"));
    expect(root.scrollTop).toBe(80);
  });

  it("keeps drafts when settings close and reopen", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    view.hide();
    expect(root.children).toEqual([]);
    await show();
    expect(root.field("Label").value).toBe("Half typed");
    expect(commit).not.toHaveBeenCalled();
  });

  it("keeps unsaved text across section navigation without writing it", async () => {
    load.mockResolvedValue(withValue);
    await show();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    choose("overview");
    await vi.waitFor(() => expect(heading().text).toBe("Overview"));
    await view.showProperty("s", "a");
    expect(root.field("Label").value).toBe("Half typed");
    expect(commit).not.toHaveBeenCalled();
  });
});
