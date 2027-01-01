// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

import { at, must } from "./must";

/** A minimal stand-in for Obsidian's element helpers, enough for the UI tests. */
export interface ElementOptions {
	text?: string;
	cls?: string;
	value?: string;
	attr?: Record<string, string>;
}

export class ElementStub {
	children: ElementStub[] = [];
	attrs: Record<string, string> = {};
	classes: string[] = [];
	dataset: Record<string, string> = {};
	value = "";
	disabled = false;
	hidden = false;
	focused = false;
	checked = false;
	readOnly = false;
	scrollTop = 0;
	rows = 0;
	style: Record<string, string> = Object.defineProperties({} as Record<string, string>, {
		setProperty: {
			value(this: Record<string, string>, name: string, value: string) {
				this[name] = value;
			},
		},
		removeProperty: {
			value(this: Record<string, string>, name: string) {
				delete this[name];
			},
		},
	});
	parentElement?: ElementStub;
	private listeners: Record<string, ((event: unknown) => unknown)[]> = {};

	constructor(
		readonly tag = "div",
		public text = "",
	) {}

	createEl(tag: string, options: ElementOptions = {}): ElementStub {
		const element = new ElementStub(tag, options.text ?? "");
		element.attrs = { ...options.attr };
		element.value = options.value ?? "";
		if (options.cls) element.classes = options.cls.split(" ");
		element.parentElement = this;
		this.children.push(element);
		return element;
	}
	appendChild(child: ElementStub): void {
		if (child.parentElement)
			child.parentElement.children = child.parentElement.children.filter(
				(entry) => entry !== child,
			);
		child.parentElement = this;
		this.children.push(child);
	}
	prepend(child: ElementStub): void {
		this.appendChild(child);
		this.children.unshift(this.children.pop()!);
	}
	readonly nodeType = 1;
	/** Set on a root that stands for the page. */
	isPage = false;
	get isConnected(): boolean {
		return this.isPage || (this.parentElement?.isConnected ?? false);
	}
	height = 0;
	getBoundingClientRect(): { height: number } {
		return { height: this.height };
	}
	createDiv(options?: ElementOptions): ElementStub {
		return this.createEl("div", options);
	}
	createSpan(options?: ElementOptions): ElementStub {
		return this.createEl("span", options);
	}
	empty(): void {
		this.children = [];
	}
	setText(text: string): void {
		this.children = [];
		this.text = text;
	}
	addClass(name: string): void {
		this.classes.push(name);
	}
	removeClass(name: string): void {
		this.classes = this.classes.filter((entry) => entry !== name);
	}
	addEventListener(type: string, listener: (event: unknown) => unknown): void {
		const listeners = this.listeners[type] ?? [];
		listeners.push(listener);
		this.listeners[type] = listeners;
	}
	setAttribute(name: string, value: string): void {
		this.attrs[name] = value;
	}
	removeAttribute(name: string): void {
		delete this.attrs[name];
	}
	getAttribute(name: string): string | null {
		return this.attrs[name] ?? null;
	}
	get textContent(): string {
		return this.text + this.children.map((child) => child.textContent).join("");
	}
	removeEventListener(type: string, listener: (event: unknown) => unknown): void {
		this.listeners[type] = (this.listeners[type] ?? []).filter((entry) => entry !== listener);
	}
	/** Comma-separated compounds of .class, [attr] and [attr="value"]; no combinators. */
	matches(selector: string): boolean {
		return selector
			.split(",")
			.some((compound) =>
				[...compound.trim().matchAll(/\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g)].every(
					([, name, attr, value]) =>
						name
							? this.classes.includes(name)
							: must(attr) in this.attrs &&
								(value === undefined || this.attrs[must(attr)] === value),
				),
			);
	}
	querySelectorAll(selector: string): ElementStub[] {
		return this.all()
			.slice(1)
			.filter((element) => element.matches(selector));
	}
	querySelector(selector: string): ElementStub | null {
		return this.querySelectorAll(selector)[0] ?? null;
	}
	closest(selector: string): ElementStub | null {
		return this.matches(selector) ? this : (this.parentElement?.closest(selector) ?? null);
	}
	/** Only what pages read of the document: the element focused last. */
	static document: { activeElement?: ElementStub } = {};
	get ownerDocument(): { activeElement?: ElementStub } {
		return ElementStub.document;
	}
	focus(): void {
		this.focused = true;
		ElementStub.document.activeElement = this;
	}
	reset(): void {}
	dispatchEvent(event: { type: string }): void {
		this.fire(event.type);
	}
	requestSubmit(): void {
		this.fire("submit");
	}
	get options(): ElementStub[] | undefined {
		return this.tag === "select"
			? this.children.filter((child) => child.tag === "option")
			: undefined;
	}
	get type(): string {
		return this.attrs.type ?? "";
	}
	remove(): void {
		if (this.parentElement)
			this.parentElement.children = this.parentElement.children.filter((entry) => entry !== this);
		this.parentElement = undefined;
	}
	scrolled = false;
	scrollIntoView(): void {
		this.scrolled = true;
	}
	select(): void {}
	click(): void {
		this.fire("click");
	}
	appendText(text: string): void {
		this.text += text;
	}

	/** This element and all its descendants, in document order. */
	all(): ElementStub[] {
		return [this, ...this.children.flatMap((child) => child.all())];
	}
	texts(): string[] {
		return this.all()
			.map((element) => element.text)
			.filter(Boolean);
	}
	button(text: string): ElementStub {
		const found = this.all().find(
			(element) => element.tag === "button" && element.texts().includes(text),
		);
		if (!found) throw new Error(`No button "${text}".`);
		return found;
	}
	/** The control inside the label with this text. */
	field(label: string): ElementStub {
		const found = this.all().find((element) => element.tag === "label" && element.text === label);
		if (!found) throw new Error(`No field "${label}".`);
		return at(found.children, 0);
	}
	fire(type: string, extra: Record<string, unknown> = {}): void {
		for (const listener of this.listeners[type] ?? []) {
			listener({ preventDefault() {}, stopPropagation() {}, currentTarget: this, ...extra });
		}
	}
}
