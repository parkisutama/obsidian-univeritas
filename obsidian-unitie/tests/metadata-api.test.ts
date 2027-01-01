import { describe, expect, it, vi } from "vitest";
import { createMetadataApi } from "../src/platform/MetadataApi";
import { emptyDictionary, type Dictionary } from "../src/domain/Model";

function makeDictionary(): Dictionary {
  return {
    ...emptyDictionary(),
    properties: [{
      id: "status",
      key: "status",
      label: "Status",
      storage: "text",
      editor: "select",
      options: [
        { id: "todo", value: "todo", label: "To do" },
        { id: "doing", value: "in-progress", label: "In progress", archived: true },
        { id: "done", value: "done", label: "Done" },
      ],
    }, {
      id: "tags",
      key: "tags",
      label: "Tags",
      storage: "tags",
      editor: "multi-select",
      options: [{ id: "tag-doing", value: "#DoInG" }],
    }],
  };
}

async function loadSnapshot() {
  const bundle = createMetadataApi(async () => makeDictionary());
  const snapshot = await bundle.api.getSnapshot();
  if (!snapshot) throw new Error("Expected a metadata snapshot.");
  return { ...bundle, snapshot };
}

describe("createMetadataApi", () => {
  it("returns an API with version 1 and a frozen snapshot", async () => {
    const { api, dispose, snapshot } = await loadSnapshot();

    expect(api.version).toBe(1);
    expect(snapshot).toBeDefined();
    expect(Object.isFrozen(snapshot)).toBe(true);
    const status = snapshot.getProperty(" STATUS ");
    expect(status).toMatchObject({ key: "status" });
    expect(Object.isFrozen(status)).toBe(true);
    expect(Object.isFrozen(status?.options)).toBe(true);
    expect(Object.isFrozen(status?.options[0])).toBe(true);

    dispose();
  });

  it("resolves getSnapshot() to undefined when the loader returns no dictionary", async () => {
    const { api, dispose } = createMetadataApi(async () => undefined);

    await expect(api.getSnapshot()).resolves.toBeUndefined();

    dispose();
  });

  it("resolves getSnapshot() to undefined when the loader throws", async () => {
    const failingLoader = vi.fn(async () => {
      throw new Error("metadata unavailable");
    });
    const { api, dispose } = createMetadataApi(failingLoader);

    await expect(api.getSnapshot()).resolves.toBeUndefined();
    expect(failingLoader).toHaveBeenCalled();

    dispose();
  });

  it("resolves getSnapshot() to undefined once disposed", async () => {
    const { api, dispose } = createMetadataApi(async () => makeDictionary());

    await expect(api.getSnapshot()).resolves.toBeDefined();

    dispose();

    await expect(api.getSnapshot()).resolves.toBeUndefined();
  });

  it("retains configured option order and includes archived options", async () => {
    const { dispose, snapshot } = await loadSnapshot();

    const options = snapshot.getOptions("status");

    expect(options.map((option) => option.value)).toEqual([
      "todo",
      "in-progress",
      "done",
    ]);
    expect(options[1]).toMatchObject({
      value: "in-progress",
      archived: true,
    });

    dispose();
  });

  it("matches option tags case-insensitively with or without a leading #", async () => {
    const { dispose, snapshot } = await loadSnapshot();

    expect(snapshot.getOption("tags", "#DoInG")).toMatchObject({
      value: "#DoInG",
    });
    expect(snapshot.getOption("tags", "doing")).toMatchObject({
      value: "#DoInG",
    });
    expect(snapshot.getOption("status", "todo")).toMatchObject({
      value: "todo",
    });

    dispose();
  });

  it("returns an idempotent unsubscribe and keeps other subscriptions active", async () => {
    const { api, changed, dispose } = createMetadataApi(async () => makeDictionary());
    const first = vi.fn();
    const second = vi.fn();

    const unsubscribeFirst = api.subscribe(first);
    api.subscribe(second);

    unsubscribeFirst();
    unsubscribeFirst();

    changed();

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);

    dispose();
  });

  it("notifies every listener independently when changed is signalled", async () => {
    const { api, changed, dispose } = createMetadataApi(async () => makeDictionary());
    const first = vi.fn();
    const second = vi.fn(() => {
      throw new Error("listener failure");
    });
    const third = vi.fn();

    const unsubscribeFirst = api.subscribe(first);
    const unsubscribeSecond = api.subscribe(second);
    const unsubscribeThird = api.subscribe(third);

    expect(() => changed()).not.toThrow();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).toHaveBeenCalledTimes(1);

    unsubscribeFirst();
    unsubscribeSecond();
    unsubscribeThird();
    dispose();
  });

  it("signals listeners once on dispose, then clears them", async () => {
    const { api, changed, dispose } = createMetadataApi(async () => makeDictionary());
    const first = vi.fn();
    const second = vi.fn();

    api.subscribe(first);
    api.subscribe(second);

    dispose();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    dispose();
    changed();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
