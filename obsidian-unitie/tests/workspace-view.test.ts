import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { Store } from "../src/platform/Store";
import { UnitieWorkspace } from "../src/ui/Workspace";
import { ElementStub } from "./helpers/dom";

vi.mock("obsidian", () => ({
  normalizePath: (path: string) => path,
  setIcon: () => {},
  Notice: class {},
  Modal: class {},
  ItemView: class {},
}));

const snapshot = { revision: 0, payload: emptyDictionary() };

describe("workspace view", () => {
  const load = vi.fn();
  let view: UnitieWorkspace;
  let root: ElementStub;
  const actions = () => root.all().filter((element) => element.classes.includes("mod-cta"));
  const heading = () => root.all().find((element) => element.tag === "h1")!;

  beforeEach(() => {
    load.mockReset().mockResolvedValue(snapshot);
    const store = { load, commit: vi.fn() } as unknown as Store<Dictionary>;
    view = new UnitieWorkspace({} as never, () => store, {} as never);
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
});
