import { describe, expect, it } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import type { PageMemory } from "../src/ui/routes";
import { renderObjectPage } from "../src/ui/ObjectPage";
import { fakeContext } from "./helpers/context";

const dictionary = {
  ...emptyDictionary(),
  properties: [{ id: "s", key: "status", label: "Status", storage: "text" as const, editor: "text" as const, options: [] }],
  objects: [{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [{ ref: "s" }] }],
};

function render(memories: Record<string, PageMemory>, id?: string) {
  const page = fakeContext(dictionary);
  renderObjectPage(page.element, page.context, { id, memory: (key) => memories[key] ??= {} });
  const scope = () => page.root.all().find((item) => item.tag === "select")!;
  return { ...page, scope };
}

describe("object page", () => {
  it("opens the route of the chosen schema and keeps the schema picker focused", () => {
    const memories = {};
    const first = render(memories);
    first.scope().value = "p";
    first.scope().fire("change");
    expect(first.go).toHaveBeenCalledWith({ page: "object", id: "p" });
    expect(render(memories, "p").scope().focused).toBe(true);
  });

  it("opens a property from a schema row and focuses that row on return", () => {
    const memories = {};
    const first = render(memories, "p");
    first.root.button("Open definition").fire("click");
    expect(first.go).toHaveBeenCalledWith({ page: "property", id: "s", from: { page: "object", id: "p" } });

    const again = render(memories, "p");
    expect(again.scope().value).toBe("p");
    expect(again.root.button("Open definition").focused).toBe(true);
    expect(render(memories, "p").root.button("Open definition").focused).toBe(false);
  });

  it("says when the object is gone", () => {
    expect(render({}, "gone").root.texts()).toEqual(["This object was not found."]);
  });
});
