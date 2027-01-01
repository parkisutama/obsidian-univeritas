export interface Snapshot<T> {
  readonly formatVersion: 1;
  readonly revisionId: string;
  readonly parentRevisionId: string | null;
  readonly payload: T;
}

export interface StoreIo<T> {
  load(): Promise<unknown>;
  save(snapshot: Snapshot<T>): Promise<void>;
  readBackup(revisionId: string): Promise<unknown>;
  /** Atomically create a backup or fail if the name already exists. */
  createBackup(snapshot: Snapshot<T>): Promise<void>;
  isNewInstallation(): Promise<boolean>;
  onVerifiedWrite?(): void;
}

type StoreFailure = "reload" | "conflict" | "invalid" | "backup" | "write";

export class StoreError extends Error {
  constructor(readonly code: StoreFailure, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "StoreError";
  }
}

function orderedJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return item;
    return Object.fromEntries(Object.entries(item).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0));
  });
}

function same(left: unknown, right: unknown): boolean {
  return orderedJson(left) === orderedJson(right);
}

export class Store<T> {
  private tail = Promise.resolve();
  private epoch = 0;
  private ready = false;

  constructor(
    private readonly io: StoreIo<T>,
    private readonly parsePayload: (raw: unknown) => T,
    private readonly newRevisionId = () => globalThis.crypto.randomUUID() as string,
  ) {}

  invalidate(): void {
    this.ready = false;
    this.epoch++;
  }

  load(initialPayload: T): Promise<Snapshot<T>> {
    const epoch = this.epoch;
    return this.enqueue(async () => {
      this.ready = false;
      const current = await this.io.load();
      let snapshot: Snapshot<T>;
      if (current === null && await this.io.isNewInstallation()) {
        snapshot = this.createSnapshot(initialPayload, null);
        if (await this.io.load() !== null) {
          throw new StoreError("conflict", "Data appeared during initialization.");
        }
        this.assertEpoch(epoch);
        snapshot = await this.writeVerified(snapshot, null);
      } else {
        snapshot = this.parseSnapshot(current);
      }
      this.assertEpoch(epoch);
      this.ready = true;
      if (current === null) this.notifyWrite();
      return snapshot;
    });
  }

  commit(base: Snapshot<T>, candidatePayload: T): Promise<Snapshot<T>> {
    const epoch = this.epoch;
    const inputBase = structuredClone(base);
    const inputPayload = structuredClone(candidatePayload);
    return this.enqueue(async () => {
      this.assertEpoch(epoch);
      if (!this.ready) throw new StoreError("reload", "Load the store before editing.");
      const current = await this.checkBase(inputBase);
      this.assertEpoch(epoch);
      const payload = this.parsePayload(inputPayload);
      if (same(current.payload, payload)) return current;
      const next = this.createSnapshot(payload, current.revisionId);
      await this.ensureBackup(current);
      await this.checkBase(current);
      this.assertEpoch(epoch);
      const verified = await this.writeVerified(next, current);
      this.assertEpoch(epoch);
      this.notifyWrite();
      return verified;
    });
  }

  private notifyWrite(): void {
    try {
      this.io.onVerifiedWrite?.();
    } catch {
      // A verified write remains successful if an observer fails.
    }
  }

  private enqueue<R>(operation: () => Promise<R>): Promise<R> {
    const result = this.tail.then(operation);
    this.tail = result.then(() => undefined, () => undefined);
    return result;
  }

  private assertEpoch(epoch: number): void {
    if (this.epoch !== epoch) throw new StoreError("reload", "Storage changed. Reload before editing.");
  }

  private createSnapshot(payload: T, parentRevisionId: string | null): Snapshot<T> {
    return this.parseSnapshot({ formatVersion: 1, revisionId: this.newRevisionId(), parentRevisionId, payload });
  }

  private parseSnapshot(raw: unknown): Snapshot<T> {
    try {
      if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Expected an object.");
      const { formatVersion, revisionId, parentRevisionId, payload } = raw as Record<string, unknown>;
      if (formatVersion !== 1 || !this.validRevisionId(revisionId) ||
          (parentRevisionId !== null && !this.validRevisionId(parentRevisionId)) ||
          parentRevisionId === revisionId || !Object.hasOwn(raw, "payload")) {
        throw new Error("Invalid version or revision metadata.");
      }
      const snapshot: Snapshot<T> = { formatVersion, revisionId, parentRevisionId, payload: structuredClone(this.parsePayload(structuredClone(payload))) };
      if (!same(raw, snapshot)) throw new Error("Snapshot contains unsupported data.");
      return snapshot;
    } catch (cause) {
      throw new StoreError("invalid", "Invalid or unsupported snapshot.", { cause });
    }
  }

  private validRevisionId(id: unknown): id is string {
    return typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
  }

  private async checkBase(base: Snapshot<T>): Promise<Snapshot<T>> {
    try {
      const raw = await this.io.load();
      const current = this.parseSnapshot(raw);
      if (!same(raw, base)) throw new StoreError("conflict", "The stored snapshot differs from the editor's base.");
      return current;
    } catch (error) {
      this.ready = false;
      throw error;
    }
  }

  private async ensureBackup(snapshot: Snapshot<T>): Promise<void> {
    try {
      const existing = await this.io.readBackup(snapshot.revisionId);
      if (existing === null) await this.io.createBackup(snapshot);
      const saved = await this.io.readBackup(snapshot.revisionId);
      this.parseSnapshot(saved);
      if (!same(saved, snapshot)) throw new Error("The backup differs from its revision.");
    } catch (cause) {
      throw new StoreError("backup", "Could not verify the backup.", { cause });
    }
  }

  private async writeVerified(next: Snapshot<T>, base: Snapshot<T> | null): Promise<Snapshot<T>> {
    let writeFailed = false;
    let writeError: unknown;
    try {
      await this.io.save(next);
    } catch (error) {
      writeFailed = true;
      writeError = error;
    }

    let raw: unknown;
    try {
      raw = await this.io.load();
    } catch (cause) {
      this.ready = false;
      throw new StoreError("write", "Could not read the snapshot after saving.", { cause });
    }
    if (same(raw, next)) return this.parseSnapshot(raw);
    if (same(raw, base)) {
      throw new StoreError("write", writeFailed ? "The save failed and the previous data remains." : "The saved data did not change.", { cause: writeError });
    }

    this.ready = false;
    this.parseSnapshot(raw);
    throw new StoreError("conflict", "Another snapshot was found after saving.");
  }
}
