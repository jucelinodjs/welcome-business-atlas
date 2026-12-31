import { describe, expect, it } from "vitest";
import { isValidPlate, normalizePlate } from "@/lib/drivers";

describe("vehicle plate", () => {
  it("normalizes to uppercase letters and digits", () => {
    expect(normalizePlate("abc-1d23")).toBe("ABC1D23");
  });

  it("accepts the old and the Mercosul formats and rejects others", () => {
    expect(isValidPlate("ABC-1234")).toBe(true);
    expect(isValidPlate("abc1d23")).toBe(true);
    expect(isValidPlate("AB12345")).toBe(false);
    expect(isValidPlate("ABCD123")).toBe(false);
    expect(isValidPlate("")).toBe(false);
  });
});
