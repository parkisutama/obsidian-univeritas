import { vi } from "vitest";
import { parseDictionary, type Dictionary } from "../../src/domain/Model";
import type { PageContext, PageMemory } from "../../src/ui/routes";
import { ElementStub } from "./dom";

/** A PageContext over an in-memory dictionary, recording what the page did. */
export function fakeContext(initial: Dictionary, memory: PageMemory = {}) {
  let payload = initial;
  const actions = new Map<string, () => void>();
  const save = vi.fn(async (candidate: Dictionary) => { payload = parseDictionary(candidate); });
  const go = vi.fn();
  const context: PageContext = {
    app: {} as PageContext["app"],
    snapshot: () => ({ formatVersion: 1, revisionId: "1", parentRevisionId: null, payload }),
    save, go,
    memory: () => memory,
    action: (text, run) => {
      actions.set(text, run);
      return header.createEl("button", { text }) as unknown as HTMLElement;
    },
  };
  const root = new ElementStub();
  const header = new ElementStub();
  return {
    context, save, go, memory, actions, root, header,
    element: root as unknown as HTMLElement,
    payload: () => payload,
    run: (text: string) => actions.get(text)!(),
  };
}
