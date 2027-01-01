import { describe, expect, it, vi } from "vitest";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import type { PageMemory } from "../src/ui/routes";
import { renderObjectsPage } from "../src/ui/ObjectsPage";
import { fakeContext } from "./helpers/context";

const dictionary: Dictionary = {
  ...emptyDictionary(),
  properties: [
    { id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] },
    { id: "d", key: "due", label: "Due", storage: "date", editor: "date", options: [] },
  ],
  base: [{ ref: "s" }],
  objects: [{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [{ ref: "d" }] }],
};

function render(memory: PageMemory = {}) {
  const page = fakeContext(dictionary, memory);
  renderObjectsPage(page.element, page.context);
  const rows = () => page.root.all().filter((element) => element.classes.includes("unitie-row"));
  const form = () => page.root.all().find((element) => element.tag === "form")!;
  return { ...page, rows, form };
}

describe("objects page", () => {
  it("lists the base schema and then each object with its marker and property count", () => {
    const { rows, go, memory } = render();
    expect(rows().map((row) => row.dataset.rowId)).toEqual(["", "p"]);
    expect(rows()[0].texts()).toEqual(expect.arrayContaining(["Base schema", "1 property"]));
    expect(rows()[1].texts()).toEqual(expect.arrayContaining(["Project", "type: project", "2 properties"]));
    rows()[0].fire("click");
    expect(go).toHaveBeenLastCalledWith({ page: "object", id: "" });
    rows()[1].fire("click");
    expect(go).toHaveBeenLastCalledWith({ page: "object", id: "p" });
    expect(memory.focus).toBe("p");
  });

  it("focuses the remembered row, including the base schema", () => {
    expect(render({ focus: "" }).rows().map((row) => row.focused)).toEqual([true, false]);
    expect(render({ focus: "p" }).rows().map((row) => row.focused)).toEqual([false, true]);
  });

  it("reveals the object form and opens the created object", async () => {
    const { root, run, form, go, payload } = render();
    const holder = () => form().parentElement!;
    expect(holder().hidden).toBe(true);
    run("New object");
    expect(holder().hidden).toBe(false);
    expect(root.field("Object name").focused).toBe(true);
    root.field("Object name").value = "Task";
    root.field("Type marker value").value = "task";
    root.field("Type marker key").value = "type";
    form().fire("submit");
    await vi.waitFor(() => expect(go).toHaveBeenCalled());
    const created = payload().objects[1];
    expect(created.name).toBe("Task");
    expect(go).toHaveBeenCalledWith({ page: "object", id: created.id });
  });

  it("shows a failed create and keeps what was typed", async () => {
    const { root, form, save, go } = render();
    save.mockRejectedValueOnce(new Error("Storage changed."));
    root.field("Object name").value = "Task";
    root.field("Type marker value").value = "task";
    root.field("Type marker key").value = "type";
    form().fire("submit");
    await vi.waitFor(() => expect(root.texts()).toContain("Storage changed."));
    expect(root.field("Object name").value).toBe("Task");
    expect(go).not.toHaveBeenCalled();
  });

  it("closes the new object form on Cancel and returns focus to the header action", () => {
    const { root, header, run, form, save } = render();
    run("New object");
    root.button("Cancel").fire("click");
    expect(form().parentElement!.hidden).toBe(true);
    expect(header.button("New object").focused).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it("uses the remembered row focus once", () => {
    const memory: PageMemory = { focus: "p" };
    render(memory);
    expect(render(memory).rows().map((row) => row.focused)).toEqual([false, false]);
  });
});
