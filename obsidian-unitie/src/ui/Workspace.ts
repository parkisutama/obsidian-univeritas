import { ItemView, type App, type WorkspaceLeaf } from "obsidian";
import { emptyDictionary, type Dictionary } from "../domain/Model";
import type { Store } from "../platform/Store";
import { renderObjectPage } from "./ObjectPage";
import { renderDictionary } from "./Dictionary";

import { renderAuditPage } from "./AuditPage";
import { renderCreateDialog } from "./CreateDialog";
import { renderGenerator } from "./Generate";
import { renderExchange } from "./Exchange";

export const WORKSPACE_TYPE = "unitie-workspace";

export class UnitieWorkspace extends ItemView {
  private renderVersion = 0;
  private pageController?: AbortController;
  private showPage?: (index: number, target?: { propertyId: string; optionId?: string }) => Promise<void>;

  async showProperty(propertyId: string, optionId?: string): Promise<void> {
    await this.showPage?.(0, { propertyId, optionId });
  }

  constructor(leaf: WorkspaceLeaf, private readonly getStore: () => Store<Dictionary>, private readonly host: App, private readonly directory?: string) {
    super(leaf);
  }

  getViewType(): string {
    return WORKSPACE_TYPE;
  }

  getDisplayText(): string {
    return "Unitie";
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.addClass("unitie-view");
    this.contentEl.createEl("h1", { text: "Unitie" });
    const nav = this.contentEl.createEl("nav", { attr: { "aria-label": "Unitie sections" } });
    const sections = ["Properties", "Objects", "Data quality", "Create note", "Packages", "Documentation"] as const;
    const buttons = sections.map((section) => nav.createEl("button", { text: section }));
    const page = this.contentEl.createDiv();
    const show = async (index: number, target?: { propertyId: string; optionId?: string }): Promise<void> => {
      const version = ++this.renderVersion;
      this.pageController?.abort();
      const controller = new AbortController();
      this.pageController = controller;
      buttons.forEach((button, position) => button.setAttribute("aria-pressed", String(index === position)));
      page.empty();
      try {
        const store = this.getStore();
        const snapshot = await store.load(emptyDictionary());
        if (version !== this.renderVersion) return;
        const commit = store.commit.bind(store);
        switch (sections[index]) {
          case "Properties": renderDictionary(page, snapshot, commit, target); break;
          case "Objects": renderObjectPage(page, snapshot, commit); break;
          case "Data quality": renderAuditPage(page, this.host, snapshot, commit, controller.signal); break;
          case "Create note": renderCreateDialog(page, this.host, snapshot.payload); break;
          case "Documentation": renderGenerator(page, this.host, this.directory, snapshot.payload); break;
          case "Packages": renderExchange(page, snapshot, commit); break;
        }
      } catch (error) {
        if (version !== this.renderVersion) return;
        const message = error instanceof Error ? error.message : String(error);
        page.createEl("p", { text: message, attr: { role: "alert" } });
      }
    };
    this.showPage = show;
    buttons.forEach((button, index) => button.addEventListener("click", () => void show(index)));
    await show(0);
  }

  async onClose(): Promise<void> {
    this.renderVersion++;
    this.pageController?.abort();
    this.showPage = undefined;
    this.contentEl.empty();
  }
}
