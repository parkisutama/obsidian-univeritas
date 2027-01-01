import { describe, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({ renderPropertyPage: vi.fn() }));
vi.mock("../src/ui/PropertyPage", () => page);

import { emptyDictionary } from "../src/domain/Model";
import { renderObjectPage } from "../src/ui/ObjectPage";

class ElementStub {
  children: ElementStub[] = [];
  listeners = new Map<string, (event: unknown) => void>();
  value = "";
  disabled = false;
  hidden = false;
  focused = false;
  dataset: Record<string, string> = {};
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  empty(): void { this.children = []; }
  addEventListener(type: string, listener: (event: unknown) => void): void { this.listeners.set(type, listener); }
  setText(text: string): void { this.text = text; }
  focus(): void { this.focused = true; }
  all(): ElementStub[] { return [this, ...this.children.flatMap((child) => child.all())]; }
  button(text: string): ElementStub { return this.all().find((item) => item.tag === "button" && item.text === text)!; }
}

describe("object page", () => {
  it("opens a property definition from a schema row and returns to the same schema", () => {
    const dictionary = {
      ...emptyDictionary(),
      properties: [{ id: "s", key: "status", label: "Status", storage: "text" as const, editor: "text" as const, options: [] }],
      objects: [{ id: "p", name: "Project", marker: { key: "type", value: "project" }, properties: [{ ref: "s" }] }],
    };
    const root = new ElementStub();
    renderObjectPage(root as unknown as HTMLElement, { revision: "1", payload: dictionary } as never, vi.fn());
    const scope = root.all().find((item) => item.tag === "select")!;
    scope.value = "p";
    scope.listeners.get("change")!({});
    expect(root.all().find((item) => item.tag === "select")!.focused).toBe(true);

    root.button("Open definition").listeners.get("click")!({});

    expect(page.renderPropertyPage).toHaveBeenCalledOnce();
    const [, , property, , back, , backLabel] = page.renderPropertyPage.mock.calls[0];
    expect(property.id).toBe("s");
    expect(backLabel).toBe("Back to Project");

    back();

    expect(root.all().find((item) => item.tag === "h2")!.text).toBe("Project");
    expect(root.button("Open definition").focused).toBe(true);
  });
});
