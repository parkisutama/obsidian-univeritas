import { describe, expect, it, vi } from "vitest";
import { exportPackage } from "../src/domain/Export";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";
import { renderExchange } from "../src/ui/Exchange";
import { ElementStub } from "./helpers/dom";

const local: Dictionary = {
  ...emptyDictionary(),
  properties: [{ id: "s", key: "status", label: "Status", storage: "text", editor: "text", options: [] }],
};
const incoming: Dictionary = { ...local, properties: [{ ...local.properties[0], label: "State" }] };

function render() {
  const root = new ElementStub();
  const commit = vi.fn(async (_base: unknown, payload: Dictionary) => ({ revision: "2", payload }) as never);
  renderExchange(root as unknown as HTMLElement, { revision: "1", payload: local } as never, commit);
  const section = (title: string) => root.all().find((element) =>
    element.tag === "section" && element.children[0]?.text === title)!;
  const review = (text: string) => {
    section("Import").field("Unitie package JSON").value = text;
    section("Import").button("Review import").fire("click");
  };
  return { root, commit, section, review };
}

describe("package page", () => {
  it("has an Export and an Import section, with each control under its own", () => {
    const { root, section } = render();
    expect(root.all().filter((element) => element.tag === "h2").map((element) => element.text))
      .toEqual(["Export", "Import"]);
    const exported = section("Export").all();
    expect(exported.filter((element) => element.tag === "button").map((element) => element.text)).toEqual(["Export package"]);
    expect(exported.some((element) => element.tag === "select")).toBe(true);
    expect(section("Import").field("Unitie package JSON").rows).toBe(12);
    expect(section("Import").button("Review import")).toBeDefined();
    expect(root.all().some((element) => element.classes.includes("mod-cta"))).toBe(false);
  });

  it("writes the export into the package box", () => {
    const { section } = render();
    section("Export").button("Export package").fire("click");
    expect(section("Import").field("Unitie package JSON").value).toBe(exportPackage(local));
  });

  it("says where the export was written", () => {
    const { root, section } = render();
    section("Export").button("Export package").fire("click");
    expect(root.texts()).toContain("Package written to the box under Import.");
  });

  it("puts Apply and Cancel above the previews, applying the chosen definition", async () => {
    const { root, commit, section, review } = render();
    review(exportPackage(incoming));
    const order = section("Import").all().map((element) => element.text);
    expect(order.indexOf("Apply package")).toBeGreaterThan(-1);
    expect(order.indexOf("Cancel import")).toBeLessThan(order.indexOf("Current dictionary"));
    const choice = section("Import").field("Property status");
    choice.value = "incoming";
    choice.fire("change");
    section("Import").button("Apply package").fire("click");
    await vi.waitFor(() => expect(root.texts()).toContain("Import complete."));
    expect(commit.mock.calls[0][1].properties[0].label).toBe("State");
  });

  it("drops the review on Cancel import", () => {
    const { root, section, review } = render();
    review(exportPackage(incoming));
    section("Import").button("Cancel import").fire("click");
    expect(root.texts()).not.toContain("Apply package");
  });
});
