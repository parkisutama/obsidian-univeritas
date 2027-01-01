import { Plugin } from "obsidian";
import { UnitieWorkspace, WORKSPACE_TYPE } from "./ui/Workspace";
import type { PageMemory } from "./ui/routes";

import { parseDictionary, type Dictionary } from "./domain/Model";
import { createObsidianStoreIO } from "./platform/ObsidianStoreIO";
import { Store } from "./platform/Store";

export default class UnitiePlugin extends Plugin {
  private openingWorkspace?: Promise<void>;

  private store?: Store<Dictionary>;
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
  }

  onExternalSettingsChange(): void {
    this.store?.invalidate();
  }

  private getStore(): Store<Dictionary> {
    return this.store ??= new Store(createObsidianStoreIO<Dictionary>(this), parseDictionary);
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
