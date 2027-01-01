// @ts-expect-error The project has no Node types.
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { renderColorPicker } from "../src/ui/ColorPicker";
import { ElementStub } from "./helpers/dom";

const NAMES = ["red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];

function render(current = "") {
  const root = new ElementStub();
  const change = vi.fn();
  const picker = renderColorPicker(root as unknown as HTMLElement, current, change);
  const swatch = (name: string) => root.all().find((element) => element.attrs.title === name)!;
  const pressed = () => root.all().filter((element) => element.attrs["aria-pressed"] === "true")
    .map((element) => element.attrs.title ?? element.text);
  const custom = () => root.field("Custom color");
  return { root, change, picker, swatch, pressed, custom };
}

describe("colour picker", () => {
  it("offers named swatch buttons, No color and a native custom colour", () => {
    const { root, swatch, custom, picker, pressed } = render();
    for (const name of NAMES) {
      expect(swatch(name).tag).toBe("button");
      expect(swatch(name).attrs.type).toBe("button");
      expect(swatch(name).style.backgroundColor).toBe(`var(--color-${name})`);
    }
    expect(root.button("No color").attrs.type).toBe("button");
    expect(custom().attrs.type).toBe("color");
    expect(picker.value).toBe("");
    expect(pressed()).toEqual(["No color"]);
  });

  it("picks a swatch, marks it pressed and reports it", () => {
    const { swatch, change, picker, pressed } = render("red");
    expect(pressed()).toEqual(["red"]);
    swatch("blue").fire("click");
    expect(picker.value).toBe("blue");
    expect(change).toHaveBeenCalledWith("blue");
    expect(pressed()).toEqual(["blue"]);
  });

  it("clears the colour", () => {
    const { root, change, picker } = render("red");
    root.button("No color").fire("click");
    expect(picker.value).toBe("");
    expect(change).toHaveBeenCalledWith("");
  });

  it("takes a custom colour", () => {
    const { custom, picker, root, pressed } = render("red");
    custom().value = "#112233";
    custom().fire("input");
    expect(picker.value).toBe("#112233");
    expect(pressed()).toEqual([]);
    expect(root.texts()).toContain("Current color: #112233");
  });

  it.each(["teal", "#336699"])("keeps %s and shows it as text until another is picked", (stored) => {
    const { root, swatch, picker, pressed } = render(stored);
    expect(picker.value).toBe(stored);
    expect(pressed()).toEqual([]);
    expect(root.texts()).toContain(`Current color: ${stored}`);
    swatch("green").fire("click");
    expect(root.texts()).not.toContain(`Current color: ${stored}`);
  });

  it("shows a stored hex in the native input", () => {
    expect(render("#336699").custom().value).toBe("#336699");
  });
});

describe("black and forced colours", () => {
  it("starts the native input away from black, so choosing black is a change", () => {
    const { custom, picker, swatch, root } = render();
    expect(custom().value).toBe("#808080");
    custom().value = "#000000";
    custom().fire("change");
    expect(picker.value).toBe("#000000");
    swatch("red").fire("click");
    expect(custom().value).toBe("#808080");
    root.button("No color").fire("click");
    expect(custom().value).toBe("#808080");
  });

  it("keeps swatches painted and the choice marked in forced-colours mode", () => {
    const css: string = readFileSync("styles.css", "utf8");
    const forced = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(forced).toMatch(/unitie-swatch[^}]*forced-color-adjust: none/s);
    expect(forced).toMatch(/aria-pressed="true"\][^}]*outline/s);
  });
});
