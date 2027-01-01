import { describe, expect, it, vi } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import { renderDictionary } from "../src/ui/Dictionary";

class ElementStub {
  children: ElementStub[] = [];
  value = "";
  dataset: Record<string, string> = {};
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  empty(): void { this.children = []; }
  addEventListener(): void {}
  texts(): string[] { return [this.text, ...this.children.flatMap((child) => child.texts())].filter(Boolean); }
}

function render(payload: ReturnType<typeof emptyDictionary>): string[] {
  const root = new ElementStub();
  renderDictionary(root as unknown as HTMLElement, { revision: "1", payload } as never, vi.fn());
  return root.texts();
}

const status = {
  id: "s", key: "status", label: "Status", guidance: "Stage of the work.", storage: "text" as const, editor: "select" as const,
  options: [
    { id: "1", value: "planned", label: "Planned" }, { id: "2", value: "On hold" },
    { id: "3", value: "Old", archived: true }, { id: "4", value: "Doing" }, { id: "5", value: "Done" },
  ],
};

describe("property search results", () => {
  it("show meaning, example values and the objects that use a property", () => {
    const object = (id: string, name: string, uses: boolean) =>
      ({ id, name, marker: { key: "type", value: id }, properties: uses ? [{ ref: "s" }] : [] });
    const texts = render({ ...emptyDictionary(), properties: [status],
      objects: [object("p", "Project", true), object("t", "Task", true), object("b", "Book", false)] });

    expect(texts).toContain("Stage of the work.");
    expect(texts).toContain("Values: Planned, On hold, Doing, …");
    expect(texts).toContain("Used by: Project, Task");
  });

  it("say when a property has no meaning or users yet", () => {
    const texts = render({ ...emptyDictionary(), properties: [{ ...status, guidance: "", options: [] }] });

    expect(texts).toContain("No description yet.");
    expect(texts).toContain("No objects use this property.");
    expect(texts.some((text) => text.startsWith("Values:"))).toBe(false);
  });
});
