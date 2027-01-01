import { ItemView, type App, type WorkspaceLeaf } from "obsidian";
import { emptyDictionary, type Dictionary } from "../domain/Model";
import type { Snapshot, Store } from "../platform/Store";
import { routeKey, sectionOf, type PageContext, type PageMemory, type Route } from "./routes";
import { renderShell } from "./Shell";
import { renderOverviewPage } from "./OverviewPage";
import { renderObjectsPage } from "./ObjectsPage";
import { renderObjectPage } from "./ObjectPage";
import { renderDictionary } from "./Dictionary";
import { renderPropertyPage } from "./PropertyPage";
import { renderValuePage } from "./ValuePage";
import { renderVaultPropertyPage } from "./VaultPropertyPage";
import { renderAuditPage } from "./AuditPage";
import { renderCreateDialog } from "./CreateDialog";
import { renderGenerator } from "./Generate";
import { renderExchange } from "./Exchange";

export const WORKSPACE_TYPE = "unitie-workspace";

export class UnitieWorkspace extends ItemView {
  private route: Route = { page: "overview" };
  private renderVersion = 0;
  private pageController?: AbortController;
  /** Memory of the page on screen, so its scroll position is kept when it is left. */
  private rendered?: PageMemory;
  private shell?: ReturnType<typeof renderShell>;

  async showProperty(propertyId: string, optionId?: string): Promise<void> {
    this.shell?.focusTitle();
    await this.show(optionId
      ? { page: "value", propertyId, optionId }
      : { page: "property", id: propertyId });
  }

  constructor(leaf: WorkspaceLeaf, private readonly getStore: () => Store<Dictionary>, private readonly host: App, private readonly directory?: string,
    /** Shared by the plugin's views, so drafts survive closing the tab. */
    private readonly memories = new Map<string, PageMemory>()) {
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
    this.shell = renderShell(this.contentEl, (route, viaCrumb) => void this.show(route, viaCrumb));
    await this.show({ page: "overview" });
  }

  async onClose(): Promise<void> {
    this.renderVersion++;
    this.pageController?.abort();
    this.rendered = undefined;
    this.shell = undefined;
    this.contentEl.empty();
  }

  /** Scroll is restored by a breadcrumb, or when a page renders itself again (the same route object). */
  private async show(route: Route, restoreScroll = route === this.route): Promise<void> {
    const shell = this.shell;
    if (!shell) return;
    this.route = route;
    const version = ++this.renderVersion;
    this.pageController?.abort();
    const controller = new AbortController();
    this.pageController = controller;
    if (this.rendered) this.rendered.scroll = this.contentEl.scrollTop;
    this.rendered = undefined;
    shell.clear();
    try {
      const store = this.getStore();
      const snapshot = await store.load(emptyDictionary());
      if (version !== this.renderVersion) return;
      shell.show(route, snapshot.payload);
      // A fresh element per page: a late save from the previous page renders into a detached one.
      this.renderPage(shell.body.createDiv(), this.createContext(store, snapshot, version, controller.signal), store.commit.bind(store), controller.signal);
      this.rendered = this.memoryOf(route);
      this.contentEl.scrollTop = restoreScroll ? this.rendered.scroll ?? 0 : 0;
    } catch (error) {
      if (version !== this.renderVersion) return;
      // The detail may well exist, so name the section instead. sectionOf never returns a detail page.
      shell.show({ page: sectionOf(route) } as Route, emptyDictionary());
      const message = error instanceof Error ? error.message : String(error);
      shell.body.createEl("p", { text: message, attr: { role: "alert" } });
    }
  }

  private memoryOf(route: Route): PageMemory {
    const key = routeKey(route);
    const memory = this.memories.get(key) ?? {};
    this.memories.set(key, memory);
    return memory;
  }

  /** What one rendered page may do; navigation and the header ignore a page that has been left. */
  private createContext(store: Store<Dictionary>, initial: Snapshot<Dictionary>, version: number,
    signal: AbortSignal): PageContext {
    let snapshot = initial;
    const memory = this.memoryOf(this.route);
    const current = (): boolean => version === this.renderVersion;
    const route = this.route;
    const save = async (base: Snapshot<Dictionary>, candidate: Dictionary): Promise<void> => {
      snapshot = await store.commit(base, candidate);
      // A label or name in the header may have changed.
      if (current()) this.shell?.retitle(this.route, snapshot.payload);
    };
    return {
      app: this.host,
      signal,
      snapshot: () => snapshot,
      save: (candidate) => save(snapshot, candidate),
      update: async (change) => {
        const latest = await store.load(emptyDictionary());
        const candidate = change(latest.payload);
        if (!candidate) return false;
        await save(latest, candidate);
        return true;
      },
      forget: () => { this.memories.delete(routeKey(route)); },
      go: (route) => {
        if (!current()) return;
        // The control that was used is removed with the page.
        this.shell?.focusTitle();
        void this.show(route);
      },
      memory: () => memory,
      action: (text, run) => {
        return current() ? this.shell?.action(text, run) : undefined;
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
      case "objects": renderObjectsPage(page, context); break;
      case "object":
      case "standard": renderObjectPage(page, context, route); break;
      case "quality": renderAuditPage(page, this.host, snapshot, commit, signal, context.action); break;
      case "create": renderCreateDialog(page, this.host, snapshot.payload, context); break;
      case "docs": renderGenerator(page, this.host, this.directory, snapshot.payload, context.action); break;
      case "packages": renderExchange(page, snapshot, commit); break;
      case "property": renderPropertyPage(page, context, route); break;
      case "value": renderValuePage(page, context, route); break;
      case "vaultProperty": renderVaultPropertyPage(page, context, route); break;
      default: renderDictionary(page, context);
    }
  }
}
