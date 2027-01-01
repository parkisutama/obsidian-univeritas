import { describe, expect, it, vi } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import { renderExchange } from "../src/ui/Exchange";

class ElementStub {
  children: ElementStub[] = [];
  value = "";
  rows = 0;
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  addEventListener(): void {}
}

describe("package page", () => {
  it("keeps the actions directly below a roomy editor, above any preview", () => {
    const root = new ElementStub();
    renderExchange(root as unknown as HTMLElement, { revision: "1", payload: emptyDictionary() } as never, vi.fn());
    const order = root.children.map((child) => child.text || child.tag);

    expect(order).toEqual(["Unitie package JSON", "select", "Export package", "Review import", "div", "div"]);
    expect(root.children[0].children[0].rows).toBe(12);
  });
});
