import { describe, expect, it } from "vitest";
import { formatAddress, locationErrorMessage } from "@/lib/location";

describe("pickup location", () => {
  it("writes the address as street, number, neighbourhood, city", () => {
    expect(
      formatAddress({
        display_name: "1578, Avenida Paulista, Bela Vista, São Paulo, SP, 01310-200, Brasil",
        address: { road: "Avenida Paulista", house_number: "1578", suburb: "Bela Vista", city: "São Paulo" },
      }),
    ).toBe("Avenida Paulista, 1578, Bela Vista, São Paulo");
  });

  it("falls back to the full name when there is no street, and to null when empty", () => {
    expect(formatAddress({ display_name: "Parque Ibirapuera, São Paulo", address: { city: "São Paulo" } })).toBe(
      "Parque Ibirapuera, São Paulo",
    );
    expect(formatAddress({})).toBeNull();
  });

  it("asks to turn on the GPS when permission is refused", () => {
    expect(locationErrorMessage({ code: 1 })).toBe("Ative o GPS para usar seu local atual, ou digite o endereço");
  });
});
