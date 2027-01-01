import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { Store } from "../src/platform/Store";
import { UnitieWorkspace } from "../src/ui/Workspace";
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
  ItemView: class {},
}));

const snapshot = { revision: 0, payload: emptyDictionary() };

describe("workspace view", () => {
  const load = vi.fn();
  const commit = vi.fn();
  let view: UnitieWorkspace;
  let root: ElementStub;
  const actions = () => root.all().filter((element) => element.classes.includes("mod-cta"));
  const heading = () => root.all().find((element) => element.tag === "h1")!;

  beforeEach(() => {
    load.mockReset().mockResolvedValue(snapshot);
    commit.mockReset().mockImplementation(async (_base, payload) => ({ revision: 1, payload }));
    const store = { load, commit } as unknown as Store<Dictionary>;
    view = new UnitieWorkspace({} as never, () => store, { vault: { getMarkdownFiles: () => [] } } as never);
    root = new ElementStub();
    (view as unknown as { contentEl: unknown }).contentEl = root;
  });

  it("starts on the overview", async () => {
    await view.onOpen();
    expect(heading().text).toBe("Overview");
    expect(actions().map((button) => button.text)).toEqual(["Open dictionary"]);
  });

  it("removes the left page's action while the next page loads", async () => {
    await view.onOpen();
    load.mockReturnValue(new Promise(() => {}));
    root.button("Objects").fire("click");
    expect(actions()).toEqual([]);
  });

  it("focuses the heading after a page's own control navigates", async () => {
    await view.onOpen();
    actions()[0].fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(heading().focused).toBe(true);
  });

  it("titles a failed detail route with its section", async () => {
    await view.onOpen();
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
    await view.onOpen();
    await view.showProperty("s", "a");
    expect(heading().text).toBe("Planned");
    expect(heading().focused).toBe(true);
    expect(root.field("Stored value").value).toBe("planned");
    await view.showProperty("s");
    expect(heading().text).toBe("Status");
  });

  it("renames the heading and crumbs after a save", async () => {
    load.mockResolvedValue(withValue);
    await view.onOpen();
    await view.showProperty("s", "a");
    root.field("Label").value = "Queued";
    actions()[0].fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Queued"));
    expect(root.texts()).toContain("Saved.");
  });

  it("drops the draft of a deleted value", async () => {
    load.mockResolvedValue(withValue);
    await view.onOpen();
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
    await view.onOpen();
    root.button("Properties").fire("click");
    const search = () => root.all().find((element) => element.attrs.type === "search")!;
    await vi.waitFor(() => expect(search()).toBeDefined());
    search().value = "stat";
    search().fire("input");
    root.scrollTop = 120;
    root.button("Status (status)").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    expect(root.scrollTop).toBe(0);
    root.button("Properties").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(search().value).toBe("stat");
    expect(root.scrollTop).toBe(0);
    root.button("Status (status)").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    // Returning by breadcrumb is what restores the scroll.
    root.all().find((element) => element.classes.includes("unitie-crumb"))!.fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    root.scrollTop = 120;
    root.button("Status (status)").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Status"));
    root.all().find((element) => element.classes.includes("unitie-crumb"))!.fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Properties"));
    expect(root.scrollTop).toBe(120);
    expect(root.button("Status (status)").focused).toBe(true);
  });

  it("keeps the scroll when a page reloads itself", async () => {
    load.mockResolvedValue(withValue);
    await view.onOpen();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    root.scrollTop = 80;
    root.button("Discard changes").fire("click");
    await vi.waitFor(() => expect(root.field("Label").value).toBe("Planned"));
    expect(root.scrollTop).toBe(80);
  });

  it("keeps drafts when the tab is closed and opened again", async () => {
    load.mockResolvedValue(withValue);
    const memories = new Map();
    const open = async () => {
      const store = { load, commit } as unknown as Store<Dictionary>;
      const next = new UnitieWorkspace({} as never, () => store, {} as never, undefined, memories);
      root = new ElementStub();
      (next as unknown as { contentEl: unknown }).contentEl = root;
      await next.onOpen();
      await next.showProperty("s", "a");
      return next;
    };
    const first = await open();
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    await first.onClose();
    await open();
    expect(root.field("Label").value).toBe("Half typed");
    expect(commit).not.toHaveBeenCalled();
  });

  it("keeps unsaved text across sidebar navigation without writing it", async () => {
    load.mockResolvedValue(withValue);
    await view.onOpen();
    await view.showProperty("s", "a");
    root.field("Label").value = "Half typed";
    root.field("Label").fire("input");
    root.button("Overview").fire("click");
    await vi.waitFor(() => expect(heading().text).toBe("Overview"));
    await view.showProperty("s", "a");
    expect(root.field("Label").value).toBe("Half typed");
    expect(commit).not.toHaveBeenCalled();
  });
});
