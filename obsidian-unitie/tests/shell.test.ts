import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { renderShell } from "../src/ui/Shell";
import { ElementStub } from "./helpers/dom";

vi.mock("obsidian", () => ({ setIcon: vi.fn() }));

const d: Dictionary = {
  ...emptyDictionary(),
  properties: [{ id: "s", key: "status", label: "Status", storage: "text", editor: "select",
    options: [{ id: "h", value: "hold", label: "On hold" }] }],
  objects: [{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [] }],
};

function setup() {
  const root = new ElementStub();
  const go = vi.fn();
  const shell = renderShell(root as unknown as HTMLElement, go);
  const heading = () => root.all().find((element) => element.tag === "h1")!;
  const tabs = root.all().filter((element) => element.attrs.role === "tab");
  return { root, go, shell, heading, tabs };
}

const sections = ["Overview", "Properties", "Note standard", "Objects", "Create note", "Data quality",
  "Packages", "Documentation"];

describe("settings shell", () => {
  it("offers every Unitie section as a top tab", () => {
    const { go, tabs } = setup();
    expect(tabs.map((tab) => tab.text)).toEqual(sections);
    tabs[5].fire("click");
    expect(go).toHaveBeenLastCalledWith({ page: "quality" });
  });

  it("marks only the current section and labels the panel with its tab", () => {
    const { root, shell, heading, tabs } = setup();
    shell.show({ page: "properties" }, d);
    shell.show({ page: "objects" }, d);
    expect(tabs.filter((tab) => tab.attrs["aria-selected"] === "true").map((tab) => tab.text)).toEqual(["Objects"]);
    const panel = root.all().find((element) => element.attrs.role === "tabpanel")!;
    expect(panel.attrs["aria-labelledby"]).toBe(tabs[3].attrs.id);
    expect(tabs[3].attrs.tabindex).toBe("0");
    expect(heading().text).toBe("Objects");
  });

  it("moves tab focus with arrows, Home and End without opening another section", () => {
    const { shell, tabs, go, root } = setup();
    shell.show({ page: "overview" }, d);
    const last = tabs.at(-1)!;
    tabs[0].fire("keydown", { key: "ArrowLeft" });
    expect(last.focused).toBe(true);
    expect(last.attrs.tabindex).toBe("0");
    expect(tabs[0].attrs["aria-selected"]).toBe("true");
    last.fire("keydown", { key: "Home" });
    tabs[0].fire("keydown", { key: "End" });
    expect(last.attrs.tabindex).toBe("0");
    expect(go).not.toHaveBeenCalled();
    const tabList = root.all().find((element) => element.attrs.role === "tablist")!;
    tabList.fire("focusout");
    expect(tabs[0].attrs.tabindex).toBe("0");
    expect(last.attrs.tabindex).toBe("-1");
    ElementStub.document.activeElement = undefined;
  });

  it("goes to a crumb's route and moves focus to the new heading", () => {
    const { root, go, shell, heading } = setup();
    shell.show({ page: "value", propertyId: "s", optionId: "h", from: { page: "object", id: "p" } }, d);
    expect(heading().focused).toBe(false);
    root.button("Project").fire("click");
    expect(go).toHaveBeenCalledWith({ page: "object", id: "p" }, true);
    shell.show({ page: "object", id: "p" }, d);
    expect(heading().focused).toBe(true);
  });

  it("keeps one header action, cleared with the body by the next page", () => {
    const { root, shell } = setup();
    const body = shell.body as unknown as ElementStub;
    const run = vi.fn();
    const actions = () => root.all().filter((element) => element.classes.includes("mod-cta"));
    shell.show({ page: "objects" }, d);
    body.createEl("p", { text: "Old page" });
    shell.action("First", vi.fn());
    shell.action("New object", run);
    expect(actions().map((button) => button.text)).toEqual(["New object"]);
    actions()[0].fire("click");
    expect(run).toHaveBeenCalledOnce();
    shell.show({ page: "properties" }, d);
    expect(actions()).toEqual([]);
    expect(body.children).toEqual([]);
  });

  it("labels the tab list", () => {
    const { root, shell } = setup();
    shell.show({ page: "value", propertyId: "s", optionId: "h" }, d);
    expect(root.all().find((element) => element.attrs.role === "tablist")?.attrs["aria-label"]).toBe("Unitie sections");
  });
});

describe("header button", () => {
  it("is marked disabled and ignores clicks while its work runs, keeping focus", async () => {
    const { shell } = setup();
    let finish = () => {};
    const run = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    const button = shell.action("Scan vault", run) as unknown as ElementStub;
    button.fire("click");
    expect(button.attrs["aria-disabled"]).toBe("true");
    expect(button.disabled).toBe(false);
    button.fire("click");
    expect(run).toHaveBeenCalledOnce();
    finish();
    await vi.waitFor(() => expect(button.attrs["aria-disabled"]).toBeUndefined());
    button.fire("click");
    expect(run).toHaveBeenCalledTimes(2);
  });
});
