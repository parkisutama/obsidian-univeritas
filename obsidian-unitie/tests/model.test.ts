import { describe, expect, it } from "vitest";
import { parseDictionary } from "../src/domain/Model";
import { exportPackage } from "../src/domain/Export";
import { parsePackage } from "../src/domain/Import";
import { invalid } from "./fixtures/invalid";
import { work } from "./fixtures/work";

describe("Unitie snapshot payload", () => {
  it("preserves the configured dictionary across a JSON round trip", () => {
    expect(parseDictionary(JSON.parse(JSON.stringify(work)))).toEqual(work);
  });

  it("rejects a broken property reference", () => {
    expect(() => parseDictionary(invalid)).toThrow("Invalid Unitie property reference");
  });

  it("preserves optional presentation settings and rejects unknown formats", () => {
    const configured = { ...work, properties: work.properties.map((property, index) => index === 0
      ? { ...property, presentation: { dateFormat: "iso", visibility: "hide-empty" } }
      : property) };
    expect(parseDictionary(JSON.parse(JSON.stringify(configured)))).toEqual(configured);
    expect(() => parseDictionary({ ...configured, properties: [
      { ...configured.properties[0], presentation: { dateFormat: "made-up" } }, ...configured.properties.slice(1),
    ] })).toThrow("Invalid Unitie property presentation");
  });

  it("round-trips presentation settings through Unitie packages", () => {
    const configured = { ...work, properties: work.properties.map((property, index) => index === 0
      ? { ...property, presentation: { dateFormat: "iso" as const, visibility: "hidden" as const } }
      : property) };
    expect(parsePackage(exportPackage(configured)).properties[0].presentation).toEqual(configured.properties[0].presentation);
  });
});
