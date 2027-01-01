// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Parkis Utama

// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { MAX_SVG_BYTES, sanitizeSvg } from "../src/platform/SvgIcon";

const NS = "http://www.w3.org/2000/svg";
const DOT = '<path d="M0 0h1"/>';
const svg = (body: string, attributes = 'viewBox="0 0 24 24"') =>
	`<svg xmlns="${NS}" ${attributes}>${body}</svg>`;
const frame = (transform: string, body: string, root = "") =>
	`<svg xmlns="${NS}" viewBox="0 0 100 100" width="100" height="100"${root}>` +
	`<g transform="${transform}">${body}</g></svg>`;
const FRAME_24 = "translate(0 0) scale(4.166666667)";

describe("sanitizeSvg", () => {
	it("keeps drawing elements", () => {
		const paint =
			'transform="translate(1 2) rotate(45)" fill="#abc" stroke="rgb(0, 10%, 5)" stroke-width="1.5" ' +
			'stroke-linecap="round" stroke-linejoin="bevel" stroke-miterlimit="4" stroke-dasharray="2, 1" ' +
			'stroke-dashoffset="-1" stroke-opacity=".5" fill-opacity="50%" opacity="0.8" fill-rule="evenodd" clip-rule="nonzero"';
		const body = [
			`<g ${paint}><path d="M1 2L3,4a1 1 0 0 1-1.5e1 2Z"/></g>`,
			'<circle cx="12" cy="12" r="10"></circle>',
			'<ellipse cx="1" cy="2" rx="3" ry="4"></ellipse>',
			'<rect x="1" y="2" width="3" height="4" rx="1" ry="1"></rect>',
			'<line x1="1" y1="2" x2="3" y2="4"></line>',
			'<polyline points="1,2 3,4"></polyline>',
			'<polygon points="1,2 3,4 5,6" fill="currentColor" stroke="none"></polygon>',
		].join("");
		expect(sanitizeSvg(svg(body))).toBe(frame(FRAME_24, body.replace('Z"/>', 'Z"></path>')));
	});

	it("keeps the presentation attributes of the root", () => {
		const root = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"';
		expect(sanitizeSvg(svg(DOT, `viewBox="0 0 24 24" width="24" height="24" ${root}`))).toBe(
			frame(FRAME_24, '<path d="M0 0h1"></path>', ` ${root}`),
		);
	});

	it("maps the original viewBox proportionally into the 100-unit frame", () => {
		const output = sanitizeSvg(svg(DOT, 'viewBox="-2 -2 28.5,28" width="512" height="512"'));
		expect(output).toBe(
			frame("translate(7.01754386 7.894736842) scale(3.50877193)", '<path d="M0 0h1"></path>'),
		);
	});

	it("applies a root transform after mapping into the frame", () => {
		const output = sanitizeSvg(svg(DOT, 'viewBox="0 0 24 24" transform="rotate(10 50 50)"'));
		expect(output).toBe(frame(`rotate(10 50 50) ${FRAME_24}`, '<path d="M0 0h1"></path>'));
	});

	it("builds the source viewBox from numeric width and height", () => {
		expect(sanitizeSvg(svg(DOT, 'width="16" height="32px"'))).toBe(
			frame("translate(25 0) scale(3.125)", '<path d="M0 0h1"></path>'),
		);
		expect(sanitizeSvg(svg(DOT, 'width=" 1.6e1px " height="32.0"'))).toBe(
			frame("translate(25 0) scale(3.125)", '<path d="M0 0h1"></path>'),
		);
	});

	it.each(["0,0,24,24", "0\t0\n24\r24", " 0 , 0 24 , 24 "])(
		"accepts viewBox separators: %j",
		(viewBox) => {
			expect(sanitizeSvg(svg(DOT, `viewBox="${viewBox}"`))).toBe(
				frame(FRAME_24, '<path d="M0 0h1"></path>'),
			);
		},
	);

	it.each([
		"",
		'width="16"',
		'width="100%" height="100%"',
		'width="0" height="16"',
		'width="16em" height="32"',
		'width="16pt" height="32"',
		'width="16PX" height="32"',
		'width="16 px" height="32"',
		'width="1e309" height="32"',
		'width="16" height="-32"',
		'viewBox="0 0 24" width="24" height="24"',
		'viewBox="0 0 0 24"',
		'viewBox="0 0 -24 24"',
		'viewBox="0 0 24 -24"',
		'viewBox="0 0 24 24 1"',
		'viewBox="0 0 24px 24"',
		'viewBox="0,,0,24,24"',
		'viewBox="0 0 24 24,"',
		'viewBox="0 0 1e309 24"',
		'viewBox="a b c d"',
	])("throws without a usable size: %s", (attributes) => {
		expect(() => sanitizeSvg(svg(DOT, attributes))).toThrow(/viewBox/);
	});

	it.each([
		"<script>alert(1)</script>",
		"<style>path{fill:red}</style>",
		"<foreignObject/>",
		'<image width="1" height="1"/>',
		"<use/>",
		"<a><path d='M0'/></a>",
		'<animate attributeName="d"/>',
		'<set attributeName="d"/>',
		"<svg/>",
		'<path d="M0"><animate attributeName="d"/></path>',
		'<path d="M0" onload="alert(1)"/>',
		'<path d="M0" OnClick="alert(1)"/>',
		'<path d="M0" href="https://x.test"/>',
		'<path d="M0" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#a"/>',
		'<path d="M0" style="fill:red"/>',
		'<path d="M0" fill="url(https://x.test)"/>',
		'<path d="M0" stroke="URL(#a)"/>',
		'<path d="M0" fill="var(--a)"/>',
		'<h:script xmlns:h="http://www.w3.org/1999/xhtml">1</h:script>',
		'<path xmlns="urn:other" d="M0"/>',
	])("rejects active content: %s", (body) => {
		expect(() => sanitizeSvg(svg(DOT + body))).toThrow(Error);
	});

	it.each(['onload="a()"', 'href="https://x.test"', 'style="fill:red"'])(
		"rejects an active root attribute: %s",
		(attribute) => {
			expect(() => sanitizeSvg(svg(DOT, `viewBox="0 0 1 1" ${attribute}`))).toThrow(
				/active attribute/,
			);
		},
	);

	it("rejects an invalid root transform", () => {
		expect(() =>
			sanitizeSvg(svg(DOT, 'viewBox="0 0 1 1" transform="translate(1) url(x)"')),
		).toThrow(/value/);
	});

	it.each([
		["metadata with a script", "<metadata><script>alert(1)</script></metadata>"],
		["metadata with foreignObject", "<metadata><foreignObject/></metadata>"],
		["nested metadata with an animation", "<metadata><g><animate/></g></metadata>"],
		["title with a script", "<title><script>alert(1)</script></title>"],
		["description with a link", '<desc><a href="#a"/></desc>'],
		["metadata with an event handler", '<metadata><x onload="a()"/></metadata>'],
		["metadata with a reference", '<metadata><x href="#a"/></metadata>'],
		["metadata with inline style", '<metadata><x style="fill:red"/></metadata>'],
		["editor namespace with an event handler", '<sodipodi:namedview onload="a()"/>'],
		[
			"editor namespace with a nested script",
			'<sodipodi:namedview><h:script xmlns:h="http://www.w3.org/1999/xhtml">1</h:script></sodipodi:namedview>',
		],
	])("rejects active content inside discarded %s", (_, body) => {
		const source =
			`<svg xmlns="${NS}" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.0.dtd" ` +
			`viewBox="0 0 24 24">${DOT}${body}</svg>`;
		expect(() => sanitizeSvg(source)).toThrow(Error);
	});

	it.each([
		'd="M0&quot;&gt;&lt;script&gt;"',
		'd="M0" transform="translate(1) url(x)"',
		'd="M0" stroke-width="1;x"',
		'd="M0" stroke-linecap="&lt;"',
		'points="1,2&lt;"',
	])("rejects a value that is not plain: %s", (attributes) => {
		expect(() => sanitizeSvg(svg(`<path ${attributes}/>`))).toThrow(/value/);
	});

	it("fails fast on a long transform that does not match", () => {
		const transform = `${"scale(1)  ".repeat(3000)}x`;
		expect(() => sanitizeSvg(svg(`<path d="M0" transform="${transform}"/>`))).toThrow(/value/);
	});

	it("drops harmless metadata", () => {
		const source = `<?xml version="1.0"?>
			<!-- made by an editor -->
			<svg xmlns="${NS}" viewBox="0 0 24 24" id="a" class="b" version="1.1" data-name="x"
				xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
				xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.0.dtd"
				inkscape:version="1.3" xml:space="preserve">
				<title>Coffee</title><desc>A cup</desc>
				<metadata><anything/></metadata>
				<sodipodi:namedview id="view"/>
				<!-- layer -->
				<g id="layer" class="c" inkscape:label="L" aria-hidden="true">text<title>T</title>${DOT}</g>
			</svg>`;
		expect(sanitizeSvg(source)).toBe(frame(FRAME_24, '<g><path d="M0 0h1"></path></g>'));
	});

	it.each([
		["not XML", "hello"],
		["an unclosed tag", `<svg xmlns="${NS}" viewBox="0 0 1 1"><g>${DOT}</svg>`],
		["a second root", svg(DOT) + svg(DOT)],
		["a non-SVG root", `<html xmlns="${NS}">${DOT}</html>`],
		["a root outside the SVG namespace", `<svg viewBox="0 0 1 1">${DOT}</svg>`],
		["a DOCTYPE", `<!DOCTYPE svg>${svg(DOT)}`],
		["an entity declaration", `<!doctype svg [<!ENTITY a "b">]>${svg(DOT)}`],
		["a lone entity declaration", `<!ENTITY a "b">${svg(DOT)}`],
		["no drawing element", svg("<g><title>empty</title></g>")],
	])("rejects %s", (_, source) => {
		expect(() => sanitizeSvg(source)).toThrow(Error);
	});

	it("limits the size in UTF-8 bytes", () => {
		const padded = (bytes: number, unit = "a") => {
			const room = bytes - new TextEncoder().encode(svg(`${DOT}<!---->`)).length;
			const width = new TextEncoder().encode(unit).length;
			return svg(
				`${DOT}<!--${unit.repeat(Math.floor(room / width))}${"a".repeat(room % width)}-->`,
			);
		};
		expect(MAX_SVG_BYTES).toBe(32768);
		expect(sanitizeSvg(padded(MAX_SVG_BYTES))).toContain("<path");
		expect(() => sanitizeSvg(padded(MAX_SVG_BYTES + 1))).toThrow(/32768/);
		expect(() => sanitizeSvg(padded(MAX_SVG_BYTES + 1, "é"))).toThrow(/32768/);
	});
});
