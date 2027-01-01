import { ItemView, type App, type WorkspaceLeaf } from "obsidian";
import { emptyDictionary, type Dictionary } from "../domain/Model";
import type { Snapshot, Store } from "../platform/Store";
import { routeKey, sectionOf, type PageContext, type PageMemory, type Route } from "./routes";
import { renderShell } from "./Shell";
import { renderOverviewPage } from "./OverviewPage";
import { renderObjectPage } from "./ObjectPage";
import { renderDictionary } from "./Dictionary";
import { renderAuditPage } from "./AuditPage";
import { renderCreateDialog } from "./CreateDialog";
import { renderGenerator } from "./Generate";
import { renderExchange } from "./Exchange";

export const WORKSPACE_TYPE = "unitie-workspace";

export class UnitieWorkspace extends ItemView {
  private route: Route = { page: "overview" };
  private readonly memories = new Map<string, PageMemory>();
  private renderVersion = 0;
  private pageController?: AbortController;
  private shell?: ReturnType<typeof renderShell>;

  async showProperty(propertyId: string, optionId?: string): Promise<void> {
    await this.show(optionId
      ? { page: "value", propertyId, optionId }
      : { page: "property", id: propertyId });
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
    this.shell = renderShell(this.contentEl, (route) => void this.show(route));
    await this.show({ page: "overview" });
  }

  async onClose(): Promise<void> {
    this.renderVersion++;
    this.pageController?.abort();
    this.shell = undefined;
    this.contentEl.empty();
  }

  private async show(route: Route): Promise<void> {
    const shell = this.shell;
    if (!shell) return;
    this.route = route;
    const version = ++this.renderVersion;
    this.pageController?.abort();
    const controller = new AbortController();
    this.pageController = controller;
    shell.clear();
    try {
      const store = this.getStore();
      const snapshot = await store.load(emptyDictionary());
      if (version !== this.renderVersion) return;
      shell.show(route, snapshot.payload);
      // A fresh element per page: a late save from the previous page renders into a detached one.
      this.renderPage(shell.body.createDiv(), this.createContext(store, snapshot, version), store.commit.bind(store), controller.signal);
    } catch (error) {
      if (version !== this.renderVersion) return;
      // The detail may well exist, so name the section instead. sectionOf never returns a detail page.
      shell.show({ page: sectionOf(route) } as Route, emptyDictionary());
      const message = error instanceof Error ? error.message : String(error);
      shell.body.createEl("p", { text: message, attr: { role: "alert" } });
    }
  }

  /** What one rendered page may do; navigation and the header ignore a page that has been left. */
  private createContext(store: Store<Dictionary>, initial: Snapshot<Dictionary>, version: number): PageContext {
    let snapshot = initial;
    const key = routeKey(this.route);
    const memory = this.memories.get(key) ?? {};
    this.memories.set(key, memory);
    const current = (): boolean => version === this.renderVersion;
    return {
      snapshot: () => snapshot,
      save: async (candidate) => {
        snapshot = await store.commit(snapshot, candidate);
      },
      go: (route) => {
        if (!current()) return;
        // The control that was used is removed with the page.
        this.shell?.focusTitle();
        void this.show(route);
      },
      memory: () => memory,
      action: (text, run) => {
        if (current()) this.shell?.action(text, run);
      },
    };
  }

  private renderPage(
    page: HTMLElement,
    context: PageContext,
    // These renderers keep their own snapshot, so they get a commit rather than context.save.
    commit: Store<Dictionary>["commit"],
    signal: AbortSignal,
  ): void {
    const route = this.route;
    const snapshot = context.snapshot();
    switch (route.page) {
      case "overview": renderOverviewPage(page, context); break;
      case "objects":
      case "object": renderObjectPage(page, snapshot, commit); break;
      case "quality": renderAuditPage(page, this.host, snapshot, commit, signal); break;
      case "create": renderCreateDialog(page, this.host, snapshot.payload); break;
      case "docs": renderGenerator(page, this.host, this.directory, snapshot.payload); break;
      case "packages": renderExchange(page, snapshot, commit); break;
      case "property": renderDictionary(page, snapshot, commit, { propertyId: route.id }); break;
      case "value": renderDictionary(page, snapshot, commit, { propertyId: route.propertyId, optionId: route.optionId }); break;
      default: renderDictionary(page, snapshot, commit);
    }
  }
}
