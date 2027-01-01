export const MIN_PRICE_CENTS = 100;
export const MAX_PRICE_CENTS = 1_000_000;

/** Reads a typed value such as "12,50", "12.5" or "R$ 1.250,00" as centavos; null when it is not a valid price. */
export function parsePriceCents(text: string): number | null {
  let value = text.replace(/R\$/i, "").replace(/\s/g, "");
  // With a comma, dots are thousands separators (pt-BR); without one, a dot is the decimal mark.
  if (value.includes(",")) value = value.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const cents = Math.round(Number(value) * 100);
  return cents >= MIN_PRICE_CENTS && cents <= MAX_PRICE_CENTS ? cents : null;
}

export function formatPrice(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
