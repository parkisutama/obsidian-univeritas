import { describe, expect, it, vi } from "vitest";

vi.mock("obsidian", () => ({}));
vi.mock("../src/platform/MetadataIndex", () => ({
  scanMetadata: vi.fn(async () => [{ path: "a.md", frontmatter: { due: "2027-01-01" } }]),
}));

import { emptyDictionary } from "../src/domain/Model";
import { renderAuditPage } from "../src/ui/AuditPage";

class ElementStub {
  children: ElementStub[] = [];
  listeners = new Map<string, () => unknown>();
  disabled = false;
  hidden = false;
  value = "";
  constructor(readonly tag = "div", public text = "") {}
  createEl(tag: string, options?: { text?: string }): ElementStub {
    const element = new ElementStub(tag, options?.text ?? "");
    this.children.push(element);
    return element;
  }
  createDiv(): ElementStub { return this.createEl("div"); }
  empty(): void { this.children = []; }
  setText(text: string): void { this.text = text; }
  addEventListener(type: string, listener: () => unknown): void { this.listeners.set(type, listener); }
  focus(): void {}
  all(): ElementStub[] { return [this, ...this.children.flatMap((child) => child.all())]; }
  button(text: string): ElementStub | undefined { return this.all().find((item) => item.tag === "button" && item.text === text); }
}

describe("audit page", () => {
  it("adds an unknown property to the dictionary and refreshes the findings", async () => {
    const root = new ElementStub();
    const commit = vi.fn(async (_base: unknown, payload: any) => ({ revision: "2", payload }) as never);
    renderAuditPage(root as unknown as HTMLElement, {} as never, { revision: "1", payload: emptyDictionary() } as never,
      commit, new AbortController().signal);
    await root.button("Scan vault")!.listeners.get("click")!();

    await root.button("Add to dictionary")!.listeners.get("click")!();

    expect(commit.mock.calls[0][1].properties[0]).toMatchObject({ key: "due", storage: "date" });
    expect(root.button("Add to dictionary")).toBeUndefined();
    expect(root.all().some((item) => item.text === "Added due to the dictionary.")).toBe(true);
  });
});
