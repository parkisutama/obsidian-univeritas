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
  const sidebar = root.all().find((element) => element.tag === "nav")!;
  const heading = () => root.all().find((element) => element.tag === "h1")!;
  const current = () => sidebar.children.filter((button) => button.attrs["aria-current"] === "page")
    .map((button) => button.texts().join(""));
  return { root, go, shell, sidebar, heading, current };
}

const sections = ["Overview", "Properties", "Note standard", "Objects", "Create note", "Data quality",
  "Packages", "Documentation"];

describe("workspace shell", () => {
  it("offers the same sections as sidebar buttons and as a dropdown", () => {
    const { root, go, sidebar } = setup();
    expect(sidebar.children.map((button) => [button.tag, button.texts().join("")]))
      .toEqual(sections.map((label) => ["button", label]));
    const select = root.all().find((element) => element.tag === "select")!;
    expect(select.children.map((option) => option.text)).toEqual(sections);
    sidebar.button("Packages").fire("click");
    expect(go).toHaveBeenLastCalledWith({ page: "packages" });
    select.value = "quality";
    select.fire("change");
    expect(go).toHaveBeenLastCalledWith({ page: "quality" });
  });

  it("marks only the current section and shows one heading", () => {
    const { shell, heading, current } = setup();
    shell.show({ page: "properties" }, d);
    shell.show({ page: "objects" }, d);
    expect(current()).toEqual(["Objects"]);
    expect(heading().text).toBe("Objects");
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

  it("never labels a non-interactive container", () => {
    const { root, shell } = setup();
    shell.show({ page: "value", propertyId: "s", optionId: "h" }, d);
    expect(root.all().filter((element) => element.attrs["aria-label"]).map((element) => element.tag)).toEqual(["select"]);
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
