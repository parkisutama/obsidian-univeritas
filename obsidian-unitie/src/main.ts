import { Notice, Plugin } from "obsidian";
import { createValueDecorator, setPropertyValue } from "./ui/PropertyValues";
import { UnitieWorkspace, WORKSPACE_TYPE } from "./ui/Workspace";
import type { PageMemory } from "./ui/routes";

import { parseDictionary, type Dictionary } from "./domain/Model";
import { createObsidianStoreIO } from "./platform/ObsidianStoreIO";
import { Store } from "./platform/Store";

export default class UnitiePlugin extends Plugin {
  private openingWorkspace?: Promise<void>;

  private store?: Store<Dictionary>;
  private values?: ReturnType<typeof createValueDecorator>;
  /** Per page, for this session: unsaved typing outlives the tab. */
  private readonly memories = new Map<string, PageMemory>();

  onload(): void {
    this.registerView(WORKSPACE_TYPE, (leaf) => new UnitieWorkspace(leaf, () => this.getStore(), this.app, this.manifest.dir, this.memories));
    this.registerObsidianProtocolHandler("unitie", async (params) => {
      await this.openWorkspace();
      const view = this.app.workspace.getLeavesOfType(WORKSPACE_TYPE)[0]?.view;
      if (view instanceof UnitieWorkspace && params.property) {
        await view.showProperty(params.property, params.option);
      }
    });
    this.addCommand({
      id: "open-unitie",
      name: "Open Unitie",
      callback: () => this.openWorkspace(),
    });
    this.decorateProperties();
  }

  private decorateProperties(): void {
    const values = this.values = createValueDecorator(this.app, () => this.readDictionary());
    this.register(() => values.destroy());
    const { workspace } = this.app;
    for (const event of [
      workspace.on("layout-change", () => values.attach()),
      workspace.on("file-open", () => values.attach()),
      workspace.on("active-leaf-change", () => values.attach()),
      workspace.on("window-open", () => values.attach()),
    ]) this.registerEvent(event);
    workspace.onLayoutReady(() => void values.reload());
    this.addCommand({
      id: "set-property-value",
      name: "Set property value",
      checkCallback: (checking) => {
        const file = workspace.getActiveFile();
        if (file?.extension !== "md") return false;
        if (!checking) {
          void this.readDictionary().catch(() => undefined).then((dictionary) => {
            if (dictionary) setPropertyValue(this.app, dictionary, file);
            else new Notice("Unitie: the dictionary could not be loaded.");
          });
        }
        return true;
      },
    });
  }

  /** Read only: unlike Store.load, this never initialises or writes the data file. */
  private async readDictionary(): Promise<Dictionary | undefined> {
    const snapshot = await this.loadData() as { payload?: unknown } | null;
    return snapshot ? parseDictionary(snapshot.payload) : undefined;
  }

  onExternalSettingsChange(): void {
    this.store?.invalidate();
    void this.values?.reload();
  }

  private getStore(): Store<Dictionary> {
    if (this.store) return this.store;
    const io = createObsidianStoreIO<Dictionary>(this);
    return this.store = new Store({
      ...io,
      // Every dictionary change is written here, so open notes follow it.
      save: async (snapshot) => {
        await io.save(snapshot);
        void this.values?.reload();
      },
    }, parseDictionary);
  }

  private openWorkspace(): Promise<void> {
    this.openingWorkspace ??= this.showWorkspace().finally(() => {
      this.openingWorkspace = undefined;
    });
    return this.openingWorkspace;
  }

  private async showWorkspace(): Promise<void> {
    const { workspace } = this.app;
    const existingLeaf = workspace.getLeavesOfType(WORKSPACE_TYPE)[0];
    if (existingLeaf) {
      await workspace.revealLeaf(existingLeaf);
      return;
    }

    const leaf = workspace.getLeaf("tab");
    await leaf.setViewState({ type: WORKSPACE_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
}
