// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { beforeEach, describe, expect, it, vi } from "vitest";
import { at } from "./helpers/must";

const obsidian = vi.hoisted(() => ({
	normalizePath: (path: string) => path,
	Notice: class {
		static messages: string[] = [];
		constructor(message: string) {
			(obsidian.Notice as unknown as { messages: string[] }).messages.push(message);
		}
	},
	FuzzySuggestModal: class {},
	Modal: class {},
	AbstractInputSuggest: class {},
	TFolder: class {},
	PluginSettingTab: class {},
	Plugin: class {
		app: unknown;
		manifest: unknown;

		constructor(app: unknown, manifest: unknown) {
			this.app = app;
			this.manifest = manifest;
		}

		data: unknown = null;
		loadData = vi.fn(async () => this.data);
		saveData = vi.fn(async (data: unknown) => {
			this.data = data;
		});
		registerObsidianProtocolHandler = vi.fn();
		addSettingTab = vi.fn();
		addCommand = vi.fn();
		register = vi.fn();
		registerEvent = vi.fn();
	},
}));

vi.mock("obsidian", () => obsidian);

import UnitiePlugin from "../src/main";

describe("Unitie settings command", () => {
	let plugin: UnitiePlugin;
	const open = vi.fn();
	const openTabById = vi.fn();
	const getLeaf = vi.fn();
	let command: { id: string; callback: () => void };

	beforeEach(() => {
		vi.clearAllMocks();
		const app = {
			vault: { adapter: { exists: vi.fn(async () => false) } },
			setting: { open, openTabById },
			metadataCache: { on: vi.fn() },
			workspace: {
				getLeaf,
				on: vi.fn(),
				onLayoutReady: vi.fn(),
				getActiveFile: vi.fn(() => null),
			},
		};
		plugin = new UnitiePlugin(
			app as never,
			{ id: "unitie", dir: ".obsidian/plugins/unitie" } as never,
		);
		plugin.onload();
		command = at((plugin.addCommand as unknown as ReturnType<typeof vi.fn>).mock.calls, 0)[0];
	});

	it("registers one native settings panel and keeps the existing command ID", () => {
		expect(plugin.addSettingTab).toHaveBeenCalledTimes(1);
		expect(plugin.addCommand).toHaveBeenCalledTimes(4);
		expect(command.id).toBe("open-unitie");
	});

	const valueCommand = () =>
		(plugin.addCommand as unknown as ReturnType<typeof vi.fn>).mock.calls.find(
			([entry]) => entry.id === "set-property-value",
		)![0];

	it("offers Set property value only for an active note", () => {
		const value = valueCommand();
		expect(value.id).toBe("set-property-value");
		expect(value.checkCallback(true)).toBe(false);
		(plugin.app.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue({
			extension: "md",
		});
		expect(value.checkCallback(true)).toBe(true);
	});

	it.each([
		[
			"rejects",
			async () => {
				throw new Error("broken");
			},
		],
		["is invalid", async () => ({ payload: 1 })],
		["is missing", async () => null],
	])("says so when the command's dictionary %s", async (_, loadData) => {
		const messages = (obsidian.Notice as unknown as { messages: string[] }).messages;
		messages.length = 0;
		(plugin.app.workspace.getActiveFile as ReturnType<typeof vi.fn>).mockReturnValue({
			extension: "md",
		});
		(plugin as unknown as { loadData: unknown }).loadData = loadData;
		valueCommand().checkCallback(false);
		await vi.waitFor(() =>
			expect(messages).toEqual(["Unitie: the dictionary could not be loaded."]),
		);
	});

	it("opens Unitie in Obsidian Settings", () => {
		command.callback();
		expect(open).toHaveBeenCalledOnce();
		expect(openTabById).toHaveBeenCalledWith("unitie");
		expect(getLeaf).not.toHaveBeenCalled();
	});

	it("routes an Obsidian property link through Settings", async () => {
		const settings = at(
			(plugin.addSettingTab as unknown as ReturnType<typeof vi.fn>).mock.calls,
			0,
		)[0];
		const show = vi.spyOn(settings, "showProperty");
		const handler = at(
			(plugin.registerObsidianProtocolHandler as unknown as ReturnType<typeof vi.fn>).mock.calls,
			0,
		)[1];
		await handler({ property: "status", option: "queued" });
		expect(openTabById).toHaveBeenCalledWith("unitie");
		expect(show).toHaveBeenCalledWith("status", "queued");
		expect(getLeaf).not.toHaveBeenCalled();
	});
});
