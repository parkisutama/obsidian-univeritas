import { MarkdownView, Notice, Plugin, type App } from "obsidian";
import { createBasesDecorator } from "./ui/BasesDecorator";
import { createValueDecorator, setPropertyValue } from "./ui/PropertyValues";
import { UnitieSettings } from "./ui/Settings";
import { openObjectLinkPicker } from "./ui/ObjectLinkPicker";
import { registerObjectTrigger } from "./ui/ObjectTrigger";

import { emptyDictionary, parseDictionary, type Dictionary } from "./domain/Model";
import { createObsidianStoreIO } from "./platform/ObsidianStoreIO";
import { Store } from "./platform/Store";
import { createMetadataApi, type UnitieMetadataApiV1 } from "./platform/MetadataApi";

// Obsidian exposes registration publicly, but not programmatic navigation to a settings tab.
type SettingsNavigator = {
  open?(): void;
  openTabById?(id: string): void;
  close?(): void;
};

function settingsOf(app: App): SettingsNavigator | undefined {
  return (app as App & { setting?: SettingsNavigator }).setting;
}

export default class UnitiePlugin extends Plugin {
  private metadata?: ReturnType<typeof createMetadataApi>;

  get api(): UnitieMetadataApiV1 | undefined {
    return this.metadata?.api;
  }

  private store?: Store<Dictionary>;
  private objectDictionary?: Dictionary;
  private objectRead = 0;
  private values?: ReturnType<typeof createValueDecorator>;
  private bases?: ReturnType<typeof createBasesDecorator>;

  onload(): void {
    const metadata = this.metadata = createMetadataApi(() => this.readDictionary());
    this.register(() => {
      this.metadata = undefined;
      metadata.dispose();
      this.app.workspace.trigger?.("unitie:metadata-api-changed");
    });
    const settings = new UnitieSettings(this, () => this.getStore(), () => settingsOf(this.app)?.close?.());
    this.addSettingTab(settings);
    this.register(() => settings.hide());
    this.registerObsidianProtocolHandler("unitie", async (params) => {
      if (this.openSettings() && params.property) {
        await settings.showProperty(params.property, params.option);
      }
    });
    this.addCommand({
      id: "open-unitie",
      name: "Open Unitie settings",
      callback: () => { this.openSettings(); },
    });
    this.decorateProperties();
    this.registerObjectTools();
    void this.reloadObjects();
    this.app.workspace.trigger?.("unitie:metadata-api-changed");
  }

  private registerObjectTools(): void {
    const lifecycle = new AbortController();
    this.addCommand({
      id: "link-or-create-object",
      name: "Link or create object",
      editorCallback: (editor, view) => {
        if (!(view instanceof MarkdownView)) return;
        const dictionary = this.objectDictionary;
        if (!dictionary?.objects.length) {
          new Notice("Unitie: define an object in Settings first.");
          return;
        }
        openObjectLinkPicker(this.app, dictionary, editor, view, undefined, undefined, lifecycle.signal);
      },
    });
    registerObjectTrigger(this.app, () => this.objectDictionary ?? emptyDictionary(),
      () => this.objectDictionary?.objectTrigger, lifecycle.signal);
    this.register(() => {
      lifecycle.abort();
      this.objectRead++;
      this.objectDictionary = undefined;
    });
  }

  private async reloadObjects(): Promise<void> {
    const read = ++this.objectRead;
    const dictionary = await this.readDictionary().catch(() => undefined);
    if (read === this.objectRead) this.objectDictionary = dictionary;
  }

  private decorateProperties(): void {
    const values = this.values = createValueDecorator(this.app, () => this.readDictionary());
    const bases = this.bases = createBasesDecorator(this.app, () => this.readDictionary());
    this.register(() => {
      values.destroy();
      bases.destroy();
    });
    this.addCommand({
      id: "toggle-hidden-properties",
      name: "Reveal or hide hidden properties",
      callback: () => { values.toggleHiddenProperties(); },
    });
    const { workspace, metadataCache } = this.app;
    const attach = (): void => {
      values.attach();
      bases.attach();
    };
    for (const event of [
      workspace.on("layout-change", attach),
      workspace.on("file-open", attach),
      workspace.on("active-leaf-change", attach),
      workspace.on("window-open", attach),
      metadataCache.on("changed", () => bases.refresh()),
    ]) this.registerEvent(event);
    workspace.onLayoutReady(() => {
      void values.reload();
      void bases.reload();
    });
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
    this.refreshMetadata();
  }

  private getStore(): Store<Dictionary> {
    if (this.store) return this.store;
    const io = createObsidianStoreIO<Dictionary>(this);
    return this.store = new Store({
      ...io,
      onVerifiedWrite: () => this.refreshMetadata(),
    }, parseDictionary);
  }

  private refreshMetadata(): void {
    this.metadata?.changed();
    void this.values?.reload();
    void this.bases?.reload();
    void this.reloadObjects();
  }

  private openSettings(): boolean {
    const settings = settingsOf(this.app);
    if (typeof settings?.open !== "function" || typeof settings.openTabById !== "function") {
      new Notice("Open Settings → Unitie to configure the plugin.");
      return false;
    }
    settings.open();
    settings.openTabById(this.manifest.id);
    return true;
  }
}
