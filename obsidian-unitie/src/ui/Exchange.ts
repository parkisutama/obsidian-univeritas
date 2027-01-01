// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { exportPackage } from "../domain/Export";
import { type ImportDecision, mergePackage, parsePackage } from "../domain/Import";
import type { Dictionary } from "../domain/Model";
import type { Snapshot } from "../platform/Store";

export function renderExchange(
	container: HTMLElement,
	initial: Snapshot<Dictionary>,
	commit: (base: Snapshot<Dictionary>, candidate: Dictionary) => Promise<Snapshot<Dictionary>>,
): void {
	let snapshot = initial;
	const exporting = container.createEl("section");
	exporting.createEl("h3", { text: "Export" });
	exporting.createEl("p", {
		text: "A package is a JSON copy of definitions to share or back up.",
		cls: "unitie-hint",
	});
	const exportRow = exporting.createDiv({ cls: "unitie-inline-form" });
	const selection = exportRow
		.createEl("label", { text: "Export scope" })
		.createEl("select", { cls: "dropdown" });
	selection.createEl("option", { text: "Entire dictionary", value: "" });
	for (const item of snapshot.payload.objects)
		selection.createEl("option", { text: item.name, value: item.id });
	const exportButton = exportRow.createEl("button", { text: "Export package" });
	const exported = exporting.createDiv({ cls: "unitie-stack" });
	exported.hidden = true;
	const packageText = exported.createEl("label", { text: "Exported package" }).createEl("textarea");
	packageText.rows = 8;
	packageText.readOnly = true;
	const copyButton = exported.createEl("button", { text: "Copy" });
	const exportStatus = exporting.createDiv({ attr: { role: "status" } });
	const importing = container.createEl("section");
	importing.createEl("h3", { text: "Import" });
	importing.createEl("p", {
		text: "Paste a package and review it before anything changes.",
		cls: "unitie-hint",
	});
	const output = importing.createEl("label", { text: "Unitie package JSON" }).createEl("textarea");
	output.rows = 8;
	const reviewButton = importing.createEl("button", { text: "Review import" });
	const review = importing.createDiv({ cls: "unitie-review" });
	const status = importing.createDiv({ attr: { role: "status" } });
	output.addEventListener("input", () => {
		review.empty();
		status.setText("");
	});
	selection.addEventListener("change", () => {
		exported.hidden = true;
		exportStatus.setText("");
	});
	exportButton.addEventListener("click", () => {
		packageText.value = exportPackage(
			snapshot.payload,
			selection.value ? [selection.value] : undefined,
		);
		exported.hidden = false;
		exportStatus.setText("");
	});
	copyButton.addEventListener("click", () => {
		void (async () => {
			try {
				await navigator.clipboard.writeText(packageText.value);
				exportStatus.setText("Copied.");
			} catch (error) {
				packageText.select();
				exportStatus.setText(error instanceof Error ? error.message : String(error));
			}
		})();
	});
	reviewButton.addEventListener("click", () => {
		review.empty();
		status.setText("");
		try {
			const incoming = parsePackage(output.value);
			const choices = new Map<string, ImportDecision>();
			const plan = mergePackage(snapshot.payload, incoming, (key) => choices.get(key), true);
			for (const conflict of plan.conflicts) {
				const choice = review
					.createEl("label", { text: conflict })
					.createEl("select", { cls: "dropdown" });
				choice.createEl("option", { text: "Keep local", value: "local" });
				choice.createEl("option", { text: "Use package definition", value: "incoming" });
				const newKey = review.createEl("input", {
					attr: { type: "text", "aria-label": "New property key" },
				});
				newKey.hidden = true;
				if (conflict.startsWith("Property "))
					choice.createEl("option", { text: "Create separate property", value: "separate" });
				function selectResolution(): void {
					newKey.hidden = choice.value !== "separate";
					choices.set(
						conflict,
						choice.value === "separate"
							? { separateKey: newKey.value }
							: choice.value === "incoming"
								? "incoming"
								: "local",
					);
				}
				choice.addEventListener("change", selectResolution);
				newKey.addEventListener("input", selectResolution);
			}
			const buttons = review.createDiv({ cls: "unitie-buttons" });
			const apply = buttons.createEl("button", { text: "Apply package", cls: "mod-cta" });
			buttons
				.createEl("button", { text: "Cancel import" })
				.addEventListener("click", () => review.empty());
			const current = review.createEl("details");
			current.createEl("summary", { text: "Current dictionary" });
			current.createEl("pre", { text: exportPackage(snapshot.payload) });
			const proposed = review.createEl("details", { attr: { open: "" } });
			proposed.createEl("summary", { text: "Incoming dictionary" });
			proposed.createEl("pre", { text: exportPackage(incoming) });
			apply.addEventListener("click", () => {
				void (async () => {
					if (apply.disabled) return;
					apply.disabled = true;
					try {
						const { candidate } = mergePackage(snapshot.payload, incoming, (key) =>
							choices.get(key),
						);
						snapshot = await commit(snapshot, candidate);
						review.empty();
						// The exported text is of the dictionary as it was.
						exported.hidden = true;
						packageText.value = "";
						exportStatus.setText("");
						status.setText("Import complete.");
					} catch (error) {
						status.setText(error instanceof Error ? error.message : String(error));
					} finally {
						apply.disabled = false;
					}
				})();
			});
		} catch (error) {
			status.setText(error instanceof Error ? error.message : String(error));
		}
	});
}
