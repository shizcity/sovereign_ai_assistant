import { describe, expect, it } from "vitest";
import { parseSentinelStringArray } from "./sentinels-db";

describe("parseSentinelStringArray", () => {
  it("returns a string array for valid persisted JSON", () => {
    expect(parseSentinelStringArray('["Analytical", "Creative"]')).toEqual([
      "Analytical",
      "Creative",
    ]);
  });

  it("filters non-string JSON values", () => {
    expect(parseSentinelStringArray('["Strategic", 42, null, true]')).toEqual([
      "Strategic",
    ]);
  });

  it("returns an empty array for null, empty, or malformed values", () => {
    expect(parseSentinelStringArray(null)).toEqual([]);
    expect(parseSentinelStringArray("")).toEqual([]);
    expect(parseSentinelStringArray("not-json")).toEqual([]);
    expect(parseSentinelStringArray('{"trait":"Analytical"}')).toEqual([]);
  });
});
