import { describe, expect, it, vi } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import { renderPropertyPage } from "../src/ui/PropertyPage";

class ElementStub {
  children: ElementStub[] = [];
  value = "";
  focused = false;
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  empty(): void { this.children = []; }
  addEventListener(): void {}
  focus(): void { this.focused = true; }
}

describe("property page", () => {
  it("moves keyboard focus to the back button when it opens", () => {
    const property = { id: "s", key: "status", label: "Status", storage: "text" as const, editor: "text" as const, options: [] };
    const root = new ElementStub();

    renderPropertyPage(root as unknown as HTMLElement, emptyDictionary(), property, vi.fn(), vi.fn());

    expect(root.children[0].text).toBe("Back to properties");
    expect(root.children[0].focused).toBe(true);
  });
});
