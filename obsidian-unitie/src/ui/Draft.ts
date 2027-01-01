// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import type { PageMemory } from "./routes";

export type DraftValues = Readonly<Record<string, string>>;

const CHANGED = "The stored value changed since you typed this.";

/** Whether a kept field would now cover a stored value its typing never saw. */
function outdated(
	kept: DraftValues | undefined,
	base: DraftValues | undefined,
	stored: DraftValues,
): boolean {
	return Object.entries(kept ?? {}).some(
		([name, value]) => value !== stored[name] && base?.[name] !== stored[name],
	);
}

/** The base of each kept field: what it was first typed over. */
function basesOf(
	values: [string, string][],
	previous: DraftValues | undefined,
	stored: DraftValues,
) {
	return Object.fromEntries(
		values.flatMap(([name]): [string, string][] => {
			const base = previous?.[name] ?? stored[name];
			return base === undefined ? [] : [[name, base]];
		}),
	);
}

/**
 * Keeps unsaved field values in page memory, so leaving a page loses nothing. Only fields that
 * differ from the stored value are held, so restoring one never covers newer stored data in another.
 * Restoring only fills fields; nothing is written.
 */
export function renderDraft(
	container: HTMLElement,
	memory: PageMemory,
	/** The values as stored, read back from the fields. */
	stored: DraftValues,
	read: () => DraftValues,
	discard: () => void,
): {
	update(): void;
	/** Call after these values were written. */
	saved(submitted: DraftValues): void;
} {
	const line = container.createDiv({ cls: "unitie-draft" });
	line.createSpan({ text: "Unsaved changes" });
	const warning = line.createSpan({ text: CHANGED, cls: "unitie-draft-warning" });
	line
		.createEl("button", { text: "Discard changes", attr: { type: "button" } })
		.addEventListener("click", () => {
			memory.draft = memory.draftBase = undefined;
			line.hidden = true;
			discard();
		});

	let baseline = stored;
	const owner = Symbol();
	memory.draftOwner = owner;

	function keep(values: [string, string][]): void {
		memory.draftBase = values.length ? basesOf(values, memory.draftBase, baseline) : undefined;
		memory.draft = values.length ? Object.fromEntries(values) : undefined;
	}

	function show(): void {
		line.hidden = !memory.draft;
		warning.hidden = !outdated(memory.draft, memory.draftBase, baseline);
	}

	function update(): void {
		keep(Object.entries(read()).filter(([name, value]) => value !== baseline[name]));
		show();
	}

	show();
	return {
		update,
		saved(submitted) {
			baseline = submitted;
			// What is still unsaved was typed over what has just been written.
			memory.draftBase = undefined;
			if (memory.draftOwner === owner) update();
			// A late save from a page that was left: its fields are stale, so only drop what it wrote.
			else
				keep(
					Object.entries(memory.draft ?? {}).filter(([name, value]) => value !== submitted[name]),
				);
		},
	};
}

type FormField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Keeps what is typed into a form in page memory until it is saved or cancelled, and puts it back
 * when the form is rendered again. Only changed fields are held, as for renderDraft.
 */
export function keepForm(
	memory: PageMemory,
	name: string,
	fields: Readonly<Record<string, FormField>>,
	/** Where to warn that kept typing now covers a newer stored value. */
	notice: HTMLElement,
): {
	read(): DraftValues;
	clear(): void;
	/** Call after these values were written. */
	saved(submitted: DraftValues): void;
} {
	const checkbox = (field: FormField): field is HTMLInputElement =>
		(field as HTMLInputElement).type === "checkbox";
	const value = (field: FormField): string =>
		checkbox(field) ? String(field.checked) : field.value;
	const write = (field: FormField, text: string): void => {
		if (checkbox(field)) field.checked = text === "true";
		else field.value = text;
	};
	/** A kept choice may have been removed since it was made. */
	const offered = (field: FormField, text: string): boolean => {
		const { options } = field as Partial<HTMLSelectElement>;
		return !options || Array.from(options).some((option) => option.value === text);
	};
	const read = (): DraftValues =>
		Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, value(field)]));
	const initial = read();
	let stored = initial;
	const keep = (values: [string, string][]): void => {
		if (values.length) {
			memory.formBases ??= {};
			memory.formBases[name] = basesOf(values, memory.formBases[name], stored);
			memory.forms ??= {};
			memory.forms[name] = Object.fromEntries(values);
		} else {
			delete memory.forms?.[name];
			delete memory.formBases?.[name];
		}
	};
	const kept = Object.entries(memory.forms?.[name] ?? {}).flatMap(([key, text]) => {
		const field = fields[key];
		return field && text !== initial[key] && offered(field, text) ? [{ key, field, text }] : [];
	});
	keep(kept.map(({ key, text }) => [key, text]));
	for (const { field, text } of kept) write(field, text);
	for (const field of Object.values(fields)) {
		for (const type of ["input", "change"]) {
			field.addEventListener(type, () =>
				keep(Object.entries(read()).filter(([key, typed]) => typed !== stored[key])),
			);
		}
	}

	let line: HTMLElement | undefined;
	if (outdated(memory.forms?.[name], memory.formBases?.[name], initial)) {
		line = notice.createDiv({ cls: "unitie-draft" });
		line.createSpan({ text: CHANGED, cls: "unitie-draft-warning" });
		line
			.createEl("button", { text: "Discard changes", attr: { type: "button" } })
			.addEventListener("click", () => {
				for (const [key, field] of Object.entries(fields)) {
					const before = initial[key];
					if (before !== undefined) write(field, before);
				}
				keep([]);
				line?.remove();
				Object.values(fields)[0]?.focus();
			});
	}

	return {
		read,
		clear: () => {
			keep([]);
			line?.remove();
		},
		saved(submitted) {
			stored = submitted;
			delete memory.formBases?.[name];
			keep(
				Object.entries(memory.forms?.[name] ?? {}).filter(
					([key, typed]) => typed !== submitted[key],
				),
			);
			line?.remove();
		},
	};
}

/** Enter in a text input presses the page's Save button. */
export function saveOnEnter(input: HTMLElement, button: HTMLElement | undefined): void {
	input.addEventListener("keydown", (event) => {
		// While composing, Enter picks the candidate.
		// keyCode 229 is how some browsers mark that Enter, with isComposing already false.
		if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
		event.preventDefault();
		button?.click();
	});
}
