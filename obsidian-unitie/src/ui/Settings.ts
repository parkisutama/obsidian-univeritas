// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type Plugin, PluginSettingTab } from "obsidian";
import { type Dictionary, emptyDictionary } from "../domain/Model";
import { EMPTY_ICON_REPORT, type IconReport } from "../platform/IconFolder";
import type { Snapshot, Store } from "../platform/Store";
import { renderAuditPage } from "./AuditPage";
import { renderCreateDialog } from "./CreateDialog";
import { renderDictionary } from "./Dictionary";
import { renderExchange } from "./Exchange";
import { renderGenerator } from "./Generate";
import { renderObjectPage } from "./ObjectPage";
import { renderObjectsPage } from "./ObjectsPage";
import { renderOverviewPage } from "./OverviewPage";
import { renderPropertyPage } from "./PropertyPage";
import { type PageContext, type PageMemory, type Route, routeKey, sectionOf } from "./routes";
import { renderShell } from "./Shell";
import { renderValuePage } from "./ValuePage";
import { renderVaultPropertyPage } from "./VaultPropertyPage";

export class UnitieSettings extends PluginSettingTab {
	private route: Route = { page: "overview" };
	private renderVersion = 0;
	private pageController?: AbortController;
	/** Memory of the page on screen, so its scroll position is kept when it is left. */
	private rendered?: PageMemory;
	private shell?: ReturnType<typeof renderShell>;

	async showProperty(propertyId: string, optionId?: string): Promise<void> {
		this.shell?.focusTitle();
		await this.show(
			optionId ? { page: "value", propertyId, optionId } : { page: "property", id: propertyId },
		);
	}

	constructor(
		private readonly plugin: Plugin,
		private readonly getStore: () => Store<Dictionary>,
		private readonly closeSettings: () => void = () => {},
		private readonly getIcons: () => IconReport = () => EMPTY_ICON_REPORT,
		private readonly syncIcons?: () => Promise<void>,
	) {
		super(plugin.app, plugin);
	}

	private readonly memories = new Map<string, PageMemory>();

	private get scrollEl(): HTMLElement {
		return this.containerEl.closest<HTMLElement>(".vertical-tab-content") ?? this.containerEl;
	}

	override display(): void {
		this.hide();
		this.containerEl.addClass("unitie-view");
		this.shell = renderShell(
			this.containerEl,
			(route, viaCrumb) => void this.show(route, viaCrumb),
		);
		void this.show(this.route, true);
	}

	override hide(): void {
		this.renderVersion++;
		this.pageController?.abort();
		this.pageController = undefined;
		if (this.rendered) this.rendered.scroll = this.scrollEl.scrollTop;
		this.rendered = undefined;
		this.shell = undefined;
		this.containerEl.empty();
	}

	/** Scroll is restored by the back button, or when a page renders itself again (the same route object). */
	private async show(route: Route, restoreScroll = route === this.route): Promise<void> {
		if (route.page === "properties" && route.filter) {
			// Applied once, over what was searched or chosen before; later choices stay.
			Object.assign(this.memoryOf(route), {
				filter: route.filter,
				query: undefined,
				focus: undefined,
			});
			route = { page: "properties" };
		}
		this.route = route;
		const shell = this.shell;
		if (!shell) return;
		const version = ++this.renderVersion;
		this.pageController?.abort();
		const controller = new AbortController();
		this.pageController = controller;
		if (this.rendered) this.rendered.scroll = this.scrollEl.scrollTop;
		this.rendered = undefined;
		shell.clear();
		try {
			const store = this.getStore();
			const snapshot = await store.load(emptyDictionary());
			if (version !== this.renderVersion) return;
			shell.show(route, snapshot.payload);
			// A fresh element per page: a late save from the previous page renders into a detached one.
			const context = this.createContext(store, snapshot, version, controller.signal);
			this.renderPage(shell.body.createDiv(), context, store.commit.bind(store), controller.signal);
			this.rendered = this.memoryOf(route);
			this.scrollEl.scrollTop = restoreScroll ? (this.rendered.scroll ?? 0) : 0;
		} catch (error) {
			if (version !== this.renderVersion) return;
			// The detail may well exist, so name the section instead. sectionOf never returns a detail page.
			shell.show({ page: sectionOf(route) } as Route, emptyDictionary());
			const message = error instanceof Error ? error.message : String(error);
			shell.body.createEl("p", { text: message, attr: { role: "alert" } });
		}
	}

	private memoryOf(route: Route): PageMemory {
		const key = routeKey(route);
		const memory = this.memories.get(key) ?? {};
		this.memories.set(key, memory);
		return memory;
	}

	/** What one rendered page may do; navigation and the header ignore a page that has been left. */
	private createContext(
		store: Store<Dictionary>,
		initial: Snapshot<Dictionary>,
		version: number,
		signal: AbortSignal,
	): PageContext {
		let snapshot = initial;
		const memory = this.memoryOf(this.route);
		const current = (): boolean => version === this.renderVersion;
		const route = this.route;
		const save = async (base: Snapshot<Dictionary>, candidate: Dictionary): Promise<void> => {
			snapshot = await store.commit(base, candidate);
			// A label or name in the header may have changed.
			if (current()) this.shell?.retitle(this.route, snapshot.payload);
		};
		return {
			app: this.app,
			closeSettings: () => {
				if (current()) this.closeSettings();
			},
			icons: () => this.getIcons(),
			syncIcons: this.syncIcons,
			signal,
			snapshot: () => snapshot,
			save: (candidate) => save(snapshot, candidate),
			update: async (change) => {
				const latest = await store.load(emptyDictionary());
				const candidate = change(latest.payload);
				if (!candidate) return false;
				await save(latest, candidate);
				return true;
			},
			forget: () => {
				this.memories.delete(routeKey(route));
			},
			go: (route) => {
				if (!current()) return;
				// The control that was used is removed with the page.
				this.shell?.focusTitle();
				void this.show(route);
			},
			memory: () => memory,
			secondaryAction: (text, run) =>
				current() ? this.shell?.secondaryAction(text, run) : undefined,
			action: (text, run) => {
				return current() ? this.shell?.action(text, run) : undefined;
			},
		};
	}

	private renderPage(
		page: HTMLElement,
		context: PageContext,
		// These renderers keep their own snapshot, so they get a commit rather than context.save.
		commit: Store<Dictionary>["commit"],
		signal: AbortSignal,
	): void {
		const route = this.route;
		const snapshot = context.snapshot();
		switch (route.page) {
			case "overview":
				renderOverviewPage(page, context);
				break;
			case "objects":
				renderObjectsPage(page, context);
				break;
			case "object":
			case "standard":
				renderObjectPage(page, context, route);
				break;
			case "quality":
				renderAuditPage(
					page,
					this.app,
					snapshot,
					commit,
					signal,
					context.action,
					context.closeSettings,
					context.go,
				);
				break;
			case "create":
				renderCreateDialog(page, this.app, snapshot.payload, context);
				break;
			case "docs":
				renderGenerator(page, this.app, this.plugin.manifest.dir, snapshot.payload, context);
				break;
			case "packages":
				renderExchange(page, snapshot, commit);
				break;
			case "property":
				renderPropertyPage(page, context, route);
				break;
			case "value":
				renderValuePage(page, context, route);
				break;
			case "vaultProperty":
				renderVaultPropertyPage(page, context, route);
				break;
			default:
				renderDictionary(page, context);
		}
	}
}
