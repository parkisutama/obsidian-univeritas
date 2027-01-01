import { describe, expect, it } from "vitest";
import { parseDictionary } from "../src/domain/Model";
import { invalid } from "./fixtures/invalid";
import { work } from "./fixtures/work";

describe("Unitie snapshot payload", () => {
  it("preserves the configured dictionary across a JSON round trip", () => {
    expect(parseDictionary(JSON.parse(JSON.stringify(work)))).toEqual(work);
  });

  it("rejects a broken property reference", () => {
    expect(() => parseDictionary(invalid)).toThrow("Invalid Unitie property reference");
  });
});
