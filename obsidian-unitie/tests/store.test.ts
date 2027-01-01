import { describe, expect, it, vi } from "vitest";
import { Store, type Snapshot, type StoreIo } from "../src/platform/Store";

function parseCount(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw)) throw new Error("Expected a count.");
  return raw;
}

class MemoryIo implements StoreIo<number> {
  disk: unknown = null;
  newInstallation = true;
  saves = 0;
  backups = new Map<string, unknown>();
  saveOverride?: (snapshot: Snapshot<number>) => Promise<void>;
  afterBackup?: () => void;
  onVerifiedWrite?: () => void;

  async load(): Promise<unknown> {
    return structuredClone(this.disk);
  }

  async save(snapshot: Snapshot<number>): Promise<void> {
    this.saves++;
    if (this.saveOverride) return this.saveOverride(snapshot);
    this.disk = structuredClone(snapshot);
  }

  async readBackup(revisionId: string): Promise<unknown> {
    return structuredClone(this.backups.get(revisionId) ?? null);
  }

  async createBackup(snapshot: Snapshot<number>): Promise<void> {
    if (this.backups.has(snapshot.revisionId)) throw new Error("Backup already exists.");
    this.backups.set(snapshot.revisionId, structuredClone(snapshot));
    this.afterBackup?.();
  }

  async isNewInstallation(): Promise<boolean> {
    return this.newInstallation && this.backups.size === 0;
  }
}

function setup() {
  let nextId = 0;
  const io = new MemoryIo();
  const newStore = () => new Store(io, parseCount, () => `r${nextId++}`);
  return { io, newStore, store: newStore() };
}

describe("Store", () => {
  it("creates, commits, restores after restart, and skips an identical save", async () => {
    const { io, newStore, store } = setup();
    const base = await store.load(0);
    const next = await store.commit(base, 1);
    expect(next).toEqual({ formatVersion: 1, revisionId: "r1", parentRevisionId: "r0", payload: 1 });
    expect(await io.readBackup(base.revisionId)).toEqual(base);
    const reopened = newStore();
    expect(await reopened.load(7)).toEqual(next);
    expect(await reopened.commit(next, 1)).toEqual(next);
    expect(io.saves).toBe(2);
  });

  it("notifies only when a written snapshot has been verified", async () => {
    const { io, store } = setup();
    const seen = vi.fn(() => io.disk);
    io.onVerifiedWrite = seen;
    const initial = await store.load(0);
    expect(seen.mock.results.map(({ value }) => value)).toEqual([initial]);
    await store.commit(initial, 0);
    io.saveOverride = async () => { throw new Error("Write failed"); };
    await expect(store.commit(initial, 1)).rejects.toMatchObject({ code: "write" });
    expect(seen).toHaveBeenCalledOnce();
    io.saveOverride = undefined;
    const saved = await store.commit(initial, 1);
    expect(seen.mock.results.map(({ value }) => value)).toEqual([initial, saved]);
  });

  it("queues commits and rejects a stale editor base", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    const results = await Promise.allSettled([store.commit(base, 1), store.commit(base, 2)]);
    expect(results).toMatchObject([
      { status: "fulfilled", value: { payload: 1 } },
      { status: "rejected", reason: { code: "conflict" } },
    ]);
    expect(io.disk).toMatchObject({ payload: 1 });
    expect(io.saves).toBe(2);
  });

  it("rejects a changed payload even when its revision ID matches", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    io.disk = { ...base, payload: 12 };
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "conflict" });
    expect(io.saves).toBe(1);
  });

  it("preserves an inconsistent backup and aborts before saving", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    io.backups.set(base.revisionId, { ...base, payload: 4 });
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "backup" });
    expect(await io.readBackup(base.revisionId)).toMatchObject({ payload: 4 });
    expect(io.disk).toEqual(base);
  });

  it("checks the base again after backing it up", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    const external = { ...base, revisionId: "external", payload: 8 };
    io.afterBackup = () => { io.disk = external; };
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "conflict" });
    expect(io.disk).toEqual(external);
  });

  it("retains the base after an unsuccessful save and allows a retry", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    io.saveOverride = async () => { throw new Error("Disk full"); };
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "write" });
    expect(io.disk).toEqual(base);
    io.saveOverride = undefined;
    await expect(store.commit(base, 1)).resolves.toMatchObject({ payload: 1 });
  });

  it("accepts a fully written candidate when the save reports failure", async () => {
    const { io, store, newStore } = setup();
    const base = await store.load(0);
    io.saveOverride = async (snapshot) => {
      io.disk = snapshot;
      throw new Error("Write acknowledgement lost");
    };
    const committed = await store.commit(base, 1);
    expect(await newStore().load(2)).toEqual(committed);
  });

  it("keeps the backup and refuses to reinitialize after an interrupted write", async () => {
    const { io, store, newStore } = setup();
    const base = await store.load(0);
    io.saveOverride = async () => {
      io.disk = null;
      throw new Error("Interrupted write");
    };
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "invalid" });
    expect(await io.readBackup(base.revisionId)).toEqual(base);
    await expect(newStore().load(2)).rejects.toMatchObject({ code: "invalid" });
    expect(io.disk).toBeNull();
  });

  it.each([{ formatVersion: 2 }, { invalid: true }, null])("refuses existing invalid or missing data %j", async (raw) => {
    const { store, io } = setup();
    io.newInstallation = false;
    io.disk = raw;
    await expect(store.load(0)).rejects.toMatchObject({ code: "invalid" });
    expect(io.saves).toBe(0);
  });

  it("requires reloading after external invalidation", async () => {
    const { io, store } = setup();
    const base = await store.load(0);
    io.afterBackup = () => store.invalidate();
    await expect(store.commit(base, 1)).rejects.toMatchObject({ code: "reload" });
    expect(io.disk).toEqual(base);
    expect(await store.load(9)).toEqual(base);
    await expect(store.commit(base, 1)).resolves.toMatchObject({ payload: 1 });
  });

  it("can lose a cross-device update between the final read and write", async () => {
    const { io, store, newStore } = setup();
    const base = await store.load(0);
    const otherStore = newStore();
    await otherStore.load(0);
    await io.createBackup(base);
    let entryCount = 0;
    let release = () => {};
    const bothWriting = new Promise<void>((resolve) => { release = resolve; });
    io.saveOverride = async (snapshot) => {
      entryCount++;
      if (entryCount === 2) release();
      await bothWriting;
      io.disk = snapshot;
    };
    const result = await Promise.allSettled([store.commit(base, 1), otherStore.commit(base, 2)]);
    expect(entryCount).toBe(2);
    expect(result.filter((outcome) => outcome.status === "fulfilled")).toHaveLength(1);
    expect(io.disk).toMatchObject({ parentRevisionId: base.revisionId });
  });
});
