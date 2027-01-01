import { describe, expect, it, vi } from "vitest";
import { emptyDictionary } from "../src/domain/Model";
import { renderPropertyPage } from "../src/ui/PropertyPage";

class ElementStub {
  children: ElementStub[] = [];
  value = "";
  focused = false;
  listeners = new Map<string, (event: unknown) => unknown>();
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  empty(): void { this.children = []; }
  addEventListener(type: string, listener: (event: unknown) => unknown): void { this.listeners.set(type, listener); }
  setText(text: string): void { this.text = text; }
  all(): ElementStub[] { return [this, ...this.children.flatMap((child) => child.all())]; }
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

  it("edits and saves the property description", async () => {
    const property = { id: "s", key: "status", label: "Status", description: "Old.", storage: "text" as const, editor: "text" as const, options: [] };
    const dictionary = { ...emptyDictionary(), properties: [property] };
    const root = new ElementStub();
    const commit = vi.fn(async () => {});
    renderPropertyPage(root as unknown as HTMLElement, dictionary, property, commit, vi.fn());
    const field = root.all().find((item) => item.tag === "label" && item.text === "Description")!.children[0];
    expect(field.value).toBe("Old.");
    field.value = "Stage of the work.";

    const form = root.all().find((item) => item.tag === "form")!;
    await form.listeners.get("submit")!({ preventDefault() {} });

    expect(commit).toHaveBeenCalledWith(expect.objectContaining({
      properties: [expect.objectContaining({ description: "Stage of the work." })],
    }));
  });
});
