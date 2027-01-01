import { beforeEach, describe, expect, it, vi } from "vitest";

const obsidian = vi.hoisted(() => ({
  normalizePath: (path: string) => path,
  Notice: class {
    static messages: string[] = [];
    constructor(message: string) { (obsidian.Notice as unknown as { messages: string[] }).messages.push(message); }
  },
  FuzzySuggestModal: class {},
  Modal: class {},
  AbstractInputSuggest: class {},
  TFolder: class {},
  ItemView: class {},
  Plugin: class {
    app: unknown;
    manifest: unknown;

    constructor(app: unknown, manifest: unknown) {
      this.app = app;
      this.manifest = manifest;
    }

    data: unknown = null;
    loadData = vi.fn(async () => this.data);
    saveData = vi.fn(async (data: unknown) => { this.data = data; });
    registerObsidianProtocolHandler = vi.fn();
    registerView = vi.fn();
    addCommand = vi.fn();
    register = vi.fn();
    registerEvent = vi.fn();
  },
}));

vi.mock("obsidian", () => obsidian);

import UnitiePlugin from "../src/main";

type Leaf = {
  setViewState: ReturnType<typeof vi.fn>;
};

describe("Unitie workspace command", () => {
  let plugin: UnitiePlugin;
  let leaves: Leaf[];
  let getLeaf: ReturnType<typeof vi.fn>;
  let revealLeaf: ReturnType<typeof vi.fn>;
  let command: { id: string; callback: () => Promise<void> | void };

  beforeEach(async () => {
    leaves = [];
    const newLeaf = (): Leaf => ({ setViewState: vi.fn() });
    getLeaf = vi.fn(() => {
      const leaf = newLeaf();
      leaves.push(leaf);
      return leaf;
    });
    revealLeaf = vi.fn();
    const app = {
      vault: { adapter: { exists: vi.fn(async () => false) } },
      workspace: {
        getLeavesOfType: vi.fn(() => leaves),
        getLeaf,
        revealLeaf,
        on: vi.fn(),
        onLayoutReady: vi.fn(),
        getActiveFile: vi.fn(() => null),
      },
    };

    plugin = new UnitiePlugin(app as never, { id: "unitie", dir: ".obsidian/plugins/unitie" } as never);
    await plugin.onload();
    command = (plugin.addCommand as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0][0];
  });

  it("registers the workspace view and open command once per load", () => {
    expect(plugin.registerView).toHaveBeenCalledTimes(1);
    expect(plugin.registerView).toHaveBeenCalledWith(
      "unitie-workspace",
      expect.any(Function),
    );
    expect(plugin.addCommand).toHaveBeenCalledTimes(2);
    expect(command.id).toBe("open-unitie");
  });

  it("offers Set property value only for an active note", () => {
    const value = (plugin.addCommand as unknown as ReturnType<typeof vi.fn>).mock.calls[1][0];
    expect(value.id).toBe("set-property-value");
    expect(value.checkCallback(true)).toBe(false);
    (plugin.app.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue({ extension: "md" });
    expect(value.checkCallback(true)).toBe(true);
  });

  it.each([
    ["rejects", async () => { throw new Error("broken"); }],
    ["is invalid", async () => ({ payload: 1 })],
    ["is missing", async () => null],
  ])("says so when the command's dictionary %s", async (_, loadData) => {
    const messages = (obsidian.Notice as unknown as { messages: string[] }).messages;
    messages.length = 0;
    (plugin.app.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue({ extension: "md" });
    (plugin as unknown as { loadData: unknown }).loadData = loadData;
    (plugin.addCommand as unknown as ReturnType<typeof vi.fn>).mock.calls[1][0].checkCallback(false);
    await vi.waitFor(() => expect(messages).toEqual(["Unitie: the dictionary could not be loaded."]));
  });

  it("opens a new tab when there is no Unitie leaf", async () => {
    await command.callback();

    expect(getLeaf).toHaveBeenCalledOnce();
    expect(getLeaf).toHaveBeenCalledWith("tab");
    expect(leaves[0].setViewState).toHaveBeenCalledWith({
      type: "unitie-workspace",
      active: true,
    });
    expect(revealLeaf).toHaveBeenCalledWith(leaves[0]);
  });

  it("reuses an existing leaf and reveals it", async () => {
    const existingLeaf: Leaf = { setViewState: vi.fn() };
    leaves.push(existingLeaf);

    await command.callback();

    expect(getLeaf).not.toHaveBeenCalled();
    expect(existingLeaf.setViewState).not.toHaveBeenCalled();
    expect(revealLeaf).toHaveBeenCalledWith(existingLeaf);
  });

  it("reuses the same tab on subsequent command runs", async () => {
    await command.callback();
    const firstLeaf = leaves[0];
    await command.callback();

    expect(getLeaf).toHaveBeenCalledOnce();
    expect(leaves).toHaveLength(1);
    expect(firstLeaf.setViewState).toHaveBeenCalledOnce();
    expect(revealLeaf).toHaveBeenCalledTimes(2);
  });
});

describe("Unitie view drafts", () => {
  it("gives every view the plugin's page memory", async () => {
    const plugin = new UnitiePlugin({ workspace: { on: vi.fn(), onLayoutReady: vi.fn() } } as never, { dir: "d" } as never);
    await plugin.onload();
    const factory = (plugin.registerView as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(factory({}).memories).toBeInstanceOf(Map);
    expect(factory({}).memories).toBe(factory({}).memories);
  });
});
