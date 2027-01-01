// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { vi } from "vitest";
import { type Dictionary, parseDictionary } from "../../src/domain/Model";
import type { IconReport } from "../../src/platform/IconFolder";
import type { PageContext, PageMemory } from "../../src/ui/routes";
import { ElementStub } from "./dom";

/** A PageContext over an in-memory dictionary, recording what the page did. */
export function fakeContext(
	initial: Dictionary,
	memory: PageMemory = {},
	icons: () => IconReport = () => ({ icons: [], skipped: [] }),
	extra: Partial<Pick<PageContext, "app">> = {},
) {
	let payload = initial;
	const actions = new Map<string, () => void>();
	const save = vi.fn(async (candidate: Dictionary) => {
		payload = parseDictionary(candidate);
	});
	const go = vi.fn();
	// What the store holds; a test changes it to stand in for another writer.
	const replace = (next: Dictionary): void => {
		payload = next;
	};
	const update = vi.fn(async (change: (latest: Dictionary) => Dictionary | undefined) => {
		const candidate = change(payload);
		if (!candidate) return false;
		await save(candidate);
		return true;
	});
	const forget = vi.fn();
	const left = new AbortController();
	const context: PageContext = {
		app:
			extra.app ??
			({
				vault: { getMarkdownFiles: () => [], getAbstractFileByPath: () => null },
			} as unknown as PageContext["app"]),
		icons,
		update,
		forget,
		signal: left.signal,
		snapshot: () => ({ formatVersion: 1, revisionId: "1", parentRevisionId: null, payload }),
		save,
		go,
		memory: () => memory,
		action: (text, run) => {
			actions.set(text, run);
			const button = header.createEl("button", { text });
			button.addEventListener("click", run);
			return button as unknown as HTMLElement;
		},
	};
	const root = new ElementStub();
	const header = new ElementStub();
	return {
		context,
		save,
		update,
		forget,
		replace,
		leave: () => left.abort(),
		go,
		memory,
		actions,
		root,
		header,
		element: root as unknown as HTMLElement,
		payload: () => payload,
		run: (text: string) => actions.get(text)!(),
	};
}
