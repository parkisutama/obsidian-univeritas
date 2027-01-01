import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { renderOverviewPage } from "../src/ui/OverviewPage";
import type { PageContext, Route } from "../src/ui/routes";
import { ElementStub } from "./helpers/dom";

const property = (id: string, extra: { description?: string; guidance?: string }) => ({
  id, key: id, label: id, storage: "text" as const, editor: "text" as const, options: [], ...extra,
});
const object = (id: string, extra: { description?: string; guidance?: string }) => ({
  id, name: id, marker: { key: "type", value: id }, properties: [], ...extra,
});

const filled: Dictionary = {
  ...emptyDictionary(),
  properties: [property("a", { description: "A" }), property("b", { guidance: "B" }), property("c", {})],
  objects: [object("project", { description: "P" }), object("task", {})],
};

function setup(dictionary: Dictionary) {
  const root = new ElementStub();
  const go = vi.fn<(route: Route) => void>();
  const action = vi.fn<(text: string, run: () => void) => void>();
  renderOverviewPage(root as unknown as HTMLElement, {
    snapshot: () => ({ revision: 0, payload: dictionary }),
    go,
    action,
  } as unknown as PageContext);
  const rows = root.all().filter((element) => element.tag === "button");
  const row = (title: string) => root.button(title);
  return { root, go, action, rows, row };
}

describe("overview page", () => {
  it("counts objects, properties and definitions without a description", () => {
    const { row } = setup(filled);
    expect(row("Objects").texts()).toContain("2");
    expect(row("Properties").texts()).toContain("3");
    expect(row("Missing description").texts()).toContain("2");
  });

  it("offers Open dictionary as the header action", () => {
    const { action, go } = setup(filled);
    expect(action).toHaveBeenCalledOnce();
    const [text, run] = action.mock.calls[0];
    expect(text).toBe("Open dictionary");
    run();
    expect(go).toHaveBeenCalledWith({ page: "properties" });
  });

  it("opens each row's page", () => {
    const { go, rows } = setup(filled);
    const opened = rows.map((button) => {
      button.fire("click");
      return [button.children[0].children[0].text, go.mock.lastCall![0].page];
    });
    expect(opened).toEqual([
      ["Properties", "properties"], ["Note standard", "standard"], ["Objects", "objects"],
      ["Missing description", "properties"], ["Create note", "create"], ["Data quality", "quality"],
      ["Packages", "packages"], ["Documentation", "docs"],
    ]);
  });

  it("sends Missing description to objects when only objects lack one", () => {
    const { go, row } = setup({ ...filled, properties: [property("a", { description: "A" })] });
    row("Missing description").fire("click");
    expect(go).toHaveBeenCalledWith({ page: "objects" });
  });

  it("puts rows in list items as buttons with a hidden chevron", () => {
    const { root, rows } = setup(filled);
    expect(root.all().filter((element) => element.tag === "li").map((item) => item.children[0])).toEqual(rows);
    const chevron = rows[0].all().find((element) => element.text === "›")!;
    expect(chevron.attrs["aria-hidden"]).toBe("true");
    expect(rows[0].attrs.type).toBe("button");
    expect(rows[0].dataset).toEqual({});
  });

  it("tells an empty dictionary where to start", () => {
    expect(setup(emptyDictionary()).root.texts()).toContain("Start by adding a property.");
    expect(setup(filled).root.texts()).not.toContain("Start by adding a property.");
  });
});
