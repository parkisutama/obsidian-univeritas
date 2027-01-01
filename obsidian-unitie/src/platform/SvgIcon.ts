// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

// Vault SVG files are untrusted, and `addIcon` injects its argument as markup. Nothing from the
// source is passed through: a new tree is written from allowlisted names and checked values.

/** Largest accepted source file, in UTF-8 bytes. */
export const MAX_SVG_BYTES = 32768;

const SVG_NS = "http://www.w3.org/2000/svg";
const FRAME = 100;

const SHAPES = new Set(["path", "circle", "ellipse", "rect", "line", "polyline", "polygon"]);
const METADATA = new Set(["title", "desc", "metadata"]);
const ACTIVE_ELEMENTS = new Set([
	"script",
	"style",
	"foreignobject",
	"image",
	"use",
	"a",
	"animate",
	"animatecolor",
	"animatemotion",
	"animatetransform",
	"set",
	"discard",
	"mpath",
	"handler",
	"listener",
	"iframe",
	"object",
	"embed",
]);
/** Namespaces that drawing tools use for their own data. Their elements are dropped. */
const EDITOR_NAMESPACES = [
	"http://sodipodi.sourceforge.net/",
	"http://www.inkscape.org/",
	"http://ns.adobe.com/",
	"http://www.bohemiancoding.com/",
	"http://www.figma.com/",
	"http://www.serif.com/",
	"http://www.w3.org/1999/02/22-rdf-syntax-ns#",
	"http://purl.org/dc/",
	"http://creativecommons.org/",
];

const NUMBER_TOKEN = "[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?";
const NUMBER = new RegExp(`^\\s*(${NUMBER_TOKEN})(px|%)?\\s*$`);
const DIMENSION = new RegExp(`^\\s*(${NUMBER_TOKEN})(px)?\\s*$`);
const NUMBERS = /^[\d\s,.eE+-]*$/;
const PATH = /^[MmZzLlHhVvCcSsQqTtAaEe\d\s,.+-]*$/;
// Only `[\s,]*` may repeat between functions, so a mismatch cannot backtrack exponentially.
const TRANSFORM =
	/^\s*(?:(?:matrix|translate|scale|rotate|skewX|skewY)\s*\([\d\s,.eE+-]*\)[\s,]*)*$/;
const VIEWBOX_SEPARATOR = "(?:[\\t\\n\\r ]+|[\\t\\n\\r ]*,[\\t\\n\\r ]*)";
const VIEWBOX = new RegExp(
	`^\\s*${NUMBER_TOKEN}${VIEWBOX_SEPARATOR}${NUMBER_TOKEN}${VIEWBOX_SEPARATOR}${NUMBER_TOKEN}${VIEWBOX_SEPARATOR}${NUMBER_TOKEN}\\s*$`,
);
// Color names are letters only, which also covers `none` and `currentColor`.
const PAINT = /^([a-z]+|#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl)a?\([\d\s,.%/+-]*\))$/i;
const FILL_RULE = /^(nonzero|evenodd)$/;

const PRESENTATION: [string, RegExp][] = [
	["fill", PAINT],
	["stroke", PAINT],
	["stroke-width", NUMBER],
	["stroke-linecap", /^(butt|round|square)$/],
	["stroke-linejoin", /^(miter|miter-clip|round|bevel|arcs)$/],
	["stroke-miterlimit", NUMBER],
	["stroke-dasharray", /^(none|[\d\s,.eE+%-]*)$/],
	["stroke-dashoffset", NUMBER],
	["stroke-opacity", NUMBER],
	["fill-opacity", NUMBER],
	["opacity", NUMBER],
	["fill-rule", FILL_RULE],
	["clip-rule", FILL_RULE],
];
const ROOT_ATTRIBUTES = new Map(PRESENTATION);
ROOT_ATTRIBUTES.set("transform", TRANSFORM);
const ATTRIBUTES = new Map<string, RegExp>([
	...PRESENTATION,
	["transform", TRANSFORM],
	["d", PATH],
	["points", NUMBERS],
	...["x", "y", "width", "height", "cx", "cy", "r", "rx", "ry", "x1", "y1", "x2", "y2"].map(
		(name): [string, RegExp] => [name, NUMBER],
	),
]);
const NUMERIC_ATTRIBUTES = new Set([
	"transform",
	"d",
	"points",
	"stroke-width",
	"stroke-miterlimit",
	"stroke-dasharray",
	"stroke-dashoffset",
	"stroke-opacity",
	"fill-opacity",
	"opacity",
	"x",
	"y",
	"width",
	"height",
	"cx",
	"cy",
	"r",
	"rx",
	"ry",
	"x1",
	"y1",
	"x2",
	"y2",
]);

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

function attribute(name: string, value: string): string {
	return ` ${name}="${value.replace(/[&<>"]/g, (character) => ESCAPES[character] ?? "")}"`;
}

/** Reject numeric tokens whose magnitude cannot be represented as a finite JavaScript number. */
function hasOnlyFiniteNumbers(value: string): boolean {
	return Array.from(value.matchAll(new RegExp(NUMBER_TOKEN, "g")), ([token]) =>
		Number.isFinite(Number(token)),
	).every(Boolean);
}

/** The allowlisted attributes of one element. Throws on active content. */
function allowedValues(element: Element, allowed: Map<string, RegExp>): Map<string, string> {
	const values = new Map<string, string>();
	for (const { name, value, namespaceURI } of Array.from(element.attributes)) {
		if (name === "xmlns" || name.startsWith("xmlns:")) continue;
		const local = name.slice(name.indexOf(":") + 1).toLowerCase();
		if (local.startsWith("on") || local === "href" || local === "style")
			throw new Error(`The SVG has an active attribute: ${name}.`);
		const pattern = namespaceURI || name.includes(":") ? undefined : allowed.get(name);
		if (!pattern) continue;
		if (!pattern.test(value) || (NUMERIC_ATTRIBUTES.has(local) && !hasOnlyFiniteNumbers(value)))
			throw new Error(`The SVG has an unsupported value in ${name}.`);
		values.set(name, value);
	}
	return values;
}

function serialize(values: Map<string, string>): string {
	let output = "";
	for (const [name, value] of values) output += attribute(name, value);
	return output;
}

function attributes(element: Element, allowed: Map<string, RegExp>): string {
	return serialize(allowedValues(element, allowed));
}

/** Serialize the drawable children of an element and count the shapes among them. */
function children(parent: Element): { markup: string; shapes: number } {
	let markup = "";
	let shapes = 0;
	for (const element of Array.from(parent.children)) {
		const { localName: name, namespaceURI } = element;
		if (EDITOR_NAMESPACES.some((prefix) => namespaceURI?.startsWith(prefix))) {
			inspectDiscarded(element);
			continue;
		}
		if (namespaceURI === SVG_NS && METADATA.has(name)) {
			inspectDiscarded(element);
			continue;
		}
		if (namespaceURI !== SVG_NS || !(name === "g" || SHAPES.has(name)))
			throw new Error(`The SVG has an unsupported element: ${element.nodeName}.`);
		const inner = children(element);
		markup += `<${name}${attributes(element, ATTRIBUTES)}>${inner.markup}</${name}>`;
		shapes += inner.shapes + (SHAPES.has(name) ? 1 : 0);
	}
	return { markup, shapes };
}

/** Check discarded subtrees for active content before omitting their otherwise harmless data. */
function inspectDiscarded(element: Element): void {
	if (ACTIVE_ELEMENTS.has(element.localName.toLowerCase()))
		throw new Error(`The SVG has an active element: ${element.nodeName}.`);
	allowedValues(element, new Map());
	for (const child of Array.from(element.children)) inspectDiscarded(child);
}

/** The source viewBox, or one built from a numeric width and height. */
function sourceViewBox(root: Element): [number, number, number, number] {
	const source = root.getAttribute("viewBox");
	if (source !== null) {
		const parts = source
			.trim()
			.split(/[\t\n\r ,]+/)
			.map(Number);
		const [minX, minY, width, height] = parts;
		if (
			!VIEWBOX.test(source) ||
			parts.length !== 4 ||
			minX === undefined ||
			minY === undefined ||
			width === undefined ||
			height === undefined ||
			!parts.every(Number.isFinite) ||
			width <= 0 ||
			height <= 0
		)
			throw new Error("The SVG has an invalid viewBox.");
		return [minX, minY, width, height];
	}
	const [width, height] = ["width", "height"].map((name) => {
		const match = DIMENSION.exec(root.getAttribute(name) ?? "");
		return match ? Number(match[1]) : Number.NaN;
	});
	if (
		width === undefined ||
		height === undefined ||
		!Number.isFinite(width) ||
		!Number.isFinite(height) ||
		width <= 0 ||
		height <= 0
	)
		throw new Error("The SVG needs a viewBox or a numeric width and height.");
	return [0, 0, width, height];
}

function precise(value: number): string {
	if (!Number.isFinite(value)) throw new Error("The SVG has an unsupported size.");
	return Number(value.toPrecision(10)).toString();
}

/** Map the source viewBox proportionally into Obsidian's 100-unit icon frame. */
function mapping(box: [number, number, number, number]): string {
	const [minX, minY, width, height] = box;
	const scale = Math.min(FRAME / width, FRAME / height);
	const x = (FRAME - width * scale) / 2 - minX * scale;
	const y = (FRAME - height * scale) / 2 - minY * scale;
	if (!Number.isFinite(scale) || scale <= 0) throw new Error("The SVG has an unsupported size.");
	return `translate(${precise(x)} ${precise(y)}) scale(${precise(scale)})`;
}

/** Turn an untrusted SVG file into markup that is safe for `addIcon`, or throw with the reason. */
export function sanitizeSvg(source: string): string {
	if (new TextEncoder().encode(source).length > MAX_SVG_BYTES)
		throw new Error(`The SVG is larger than ${MAX_SVG_BYTES} bytes.`);
	if (/<!(doctype|entity)/i.test(source))
		throw new Error("The SVG has a DOCTYPE or entity declaration.");
	const parsed = new DOMParser().parseFromString(source, "image/svg+xml");
	const root = parsed.documentElement;
	if (parsed.getElementsByTagName("parsererror").length > 0)
		throw new Error("The SVG is not valid XML.");
	if (root.localName !== "svg" || root.namespaceURI !== SVG_NS)
		throw new Error("The file is not an SVG image.");
	const rootValues = allowedValues(root, ROOT_ATTRIBUTES);
	const rootTransform = rootValues.get("transform")?.trim();
	rootValues.delete("transform");
	const presentation = serialize(rootValues);
	const { markup, shapes } = children(root);
	if (shapes === 0) throw new Error("The SVG has nothing to draw.");
	// A transform belongs to the source root, so it applies after the viewBox is mapped to the frame.
	const transform = [rootTransform, mapping(sourceViewBox(root))].filter(Boolean).join(" ");
	return `<svg xmlns="${SVG_NS}" viewBox="0 0 ${FRAME} ${FRAME}" width="${FRAME}" height="${FRAME}"${presentation}><g transform="${transform}">${markup}</g></svg>`;
}
