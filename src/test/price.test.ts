import { describe, expect, it } from "vitest";
import { formatPrice, parsePriceCents } from "@/lib/price";

describe("ride price", () => {
  it("reads typed values as centavos", () => {
    expect(parsePriceCents("12,50")).toBe(1250);
    expect(parsePriceCents("12.5")).toBe(1250);
    expect(parsePriceCents("20")).toBe(2000);
    expect(parsePriceCents("R$ 1.250,00")).toBe(125000);
  });

  it("rejects values outside R$ 1,00 to R$ 10.000,00 and anything that is not a price", () => {
    expect(parsePriceCents("0,99")).toBeNull();
    expect(parsePriceCents("10000,01")).toBeNull();
    expect(parsePriceCents("")).toBeNull();
    expect(parsePriceCents("abc")).toBeNull();
    expect(parsePriceCents("-5")).toBeNull();
  });

  it("shows centavos as reais", () => {
    expect(formatPrice(1250).replace(/\s/g, " ")).toBe("R$ 12,50");
  });
});
