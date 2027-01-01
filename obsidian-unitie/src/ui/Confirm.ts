// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { type App, Modal } from "obsidian";

class ConfirmModal extends Modal {
	private confirmed = false;

	constructor(
		app: App,
		private readonly title: string,
		private readonly text: string,
		private readonly verb: string,
		private readonly done: (confirmed: boolean) => void,
	) {
		super(app);
	}

	override onOpen(): void {
		this.titleEl.setText(this.title);
		this.contentEl.createEl("p", { text: this.text });
		const buttons = this.contentEl.createDiv({ cls: "modal-button-container" });
		const cancel = buttons.createEl("button", { text: "Cancel", attr: { type: "button" } });
		// The class rather than ButtonComponent.setDestructive(), which is newer than minAppVersion.
		const confirm = buttons.createEl("button", {
			text: this.verb,
			cls: this.verb === "Delete" ? "mod-warning" : "mod-cta",
			attr: { type: "button" },
		});
		cancel.addEventListener("click", () => this.close());
		confirm.addEventListener("click", () => {
			this.confirmed = true;
			this.close();
		});
		cancel.focus();
	}

	override onClose(): void {
		this.contentEl.empty();
		this.done(this.confirmed);
	}
}

/** Asks before deleting or changing. Only the named button answers true; leaving the page closes the dialog. */
export function confirmDelete(
	app: App,
	title: string,
	text: string,
	signal: AbortSignal,
	verb = "Delete",
): Promise<boolean> {
	return new Promise((resolve) => {
		const cancel = (): void => modal.close();
		const modal: ConfirmModal = new ConfirmModal(app, title, text, verb, (confirmed) => {
			signal.removeEventListener("abort", cancel);
			resolve(confirmed && !signal.aborted);
		});
		signal.addEventListener("abort", cancel);
		modal.open();
	});
}
