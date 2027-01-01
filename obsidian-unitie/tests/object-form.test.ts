// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { describe, expect, it, vi } from "vitest";
import type { ObjectDefinition } from "../src/domain/Model";
import { renderObjectForm } from "../src/ui/ObjectForm";
import { at, must } from "./helpers/must";

class ElementStub {
	children: ElementStub[] = [];
	listeners = new Map<string, (event: { preventDefault(): void }) => void>();
	value = "";
	disabled = false;
	text = "";
	attributes: Record<string, string> = {};

	createEl(tag: string, options?: { text?: string; attr?: Record<string, string> }): ElementStub {
		const element = new ElementStub();
		element.tag = tag;
		element.text = options?.text ?? "";
		element.attributes = options?.attr ?? {};
		this.children.push(element);
		return element;
	}

	createDiv(options?: { attr?: Record<string, string> }): ElementStub {
		return this.createEl("div", options);
	}

	tag = "";
	addEventListener(type: string, listener: (event: { preventDefault(): void }) => void): void {
		this.listeners.set(type, listener);
	}
	reset(): void {}
	setText(text: string): void {
		this.text = text;
	}
	find(name: string): ElementStub | undefined {
		if (this.attributes.name === name) return this;
		return this.children.map((child) => child.find(name)).find(Boolean);
	}
	findButton(label: string): ElementStub | undefined {
		if (this.tag === "button" && this.text === label) return this;
		return this.children.map((child) => child.findButton(label)).find(Boolean);
	}
}

function object(id: string, key: string, value: string): ObjectDefinition {
	return { id, name: id, marker: { key, value }, properties: [] };
}

describe("object form", () => {
	it("rejects duplicate type markers ignoring case and NFC differences", async () => {
		const root = new ElementStub();
		const save = vi.fn(async () => {});
		renderObjectForm(
			root as unknown as HTMLElement,
			undefined,
			[object("project", "kind", "Café")],
			save,
		);
		const form = root.children[0];
		must(form).find("name")!.value = "Task";
		must(form).find("marker-key")!.value = "KIND";
		must(form).find("marker-value")!.value = "Cafe\u0301";

		await must(form).listeners.get("submit")!({ preventDefault() {} });

		expect(save).not.toHaveBeenCalled();
		expect(
			must(form).children.some(
				(child) => child.text === "An object already uses this type marker.",
			),
		).toBe(true);
	});

	it("preserves edit values and restores them when Cancel resets the form", () => {
		const root = new ElementStub();
		const existing = {
			...object("project", "kind", "project"),
			name: "Project",
			guidance: "Track work.",
		};
		renderObjectForm(
			root as unknown as HTMLElement,
			existing,
			[existing],
			vi.fn(async () => {}),
		);
		const form = root.children[0];
		must(form).find("name")!.value = "Changed";
		must(form).find("guidance")!.value = "Changed guidance";

		must(form).findButton("Cancel")!.listeners.get("click")!({ preventDefault() {} });

		expect(must(form).find("name")!.value).toBe("Project");
		expect(must(form).find("guidance")!.value).toBe("Track work.");
		expect(must(form).find("marker-key")!.value).toBe("kind");
	});

	it("ignores Cancel while a save is in flight", async () => {
		const root = new ElementStub();
		let finish = () => {};
		const save = vi.fn(
			() =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);
		const cancelled = vi.fn();
		renderObjectForm(root as unknown as HTMLElement, undefined, [], save, cancelled);
		const form = root.children[0];
		must(form).find("name")!.value = "Task";
		must(form).find("marker-value")!.value = "task";
		must(form).find("marker-key")!.value = "type";
		const submitted = must(form).listeners.get("submit")!({ preventDefault() {} });

		must(form).findButton("Cancel")!.listeners.get("click")!({ preventDefault() {} });

		expect(cancelled).not.toHaveBeenCalled();
		expect(must(form).find("name")!.value).toBe("Task");
		finish();
		await submitted;
		must(form).findButton("Cancel")!.listeners.get("click")!({ preventDefault() {} });
		expect(cancelled).toHaveBeenCalledOnce();
	});

	it("saves a new object with its configured marker and guidance", async () => {
		const root = new ElementStub();
		const save = vi.fn(async () => {});
		renderObjectForm(root as unknown as HTMLElement, undefined, [], save);
		const form = root.children[0];
		must(form).find("name")!.value = "Task";
		must(form).find("guidance")!.value = "Work item";
		must(form).find("marker-key")!.value = "unit";
		must(form).find("marker-value")!.value = "task";

		await must(form).listeners.get("submit")!({ preventDefault() {} });

		expect(save).toHaveBeenCalledWith(
			expect.objectContaining({
				name: "Task",
				guidance: "Work item",
				marker: { key: "unit", value: "task" },
				properties: [],
			}),
		);
	});

	it("keeps the existing description on save, without restoring cleared guidance", async () => {
		const root = new ElementStub();
		const save = vi.fn(async (_object: ObjectDefinition) => {});
		const existing = {
			...object("project", "kind", "project"),
			description: "A body of work.",
			guidance: "Track work.",
		};
		renderObjectForm(root as unknown as HTMLElement, existing, [existing], save);
		const form = root.children[0];
		must(form).find("guidance")!.value = "";

		await must(form).listeners.get("submit")!({ preventDefault() {} });

		expect(at(save.mock.calls, 0)[0].description).toBe("A body of work.");
		expect(at(save.mock.calls, 0)[0]).not.toHaveProperty("guidance");
	});
});
