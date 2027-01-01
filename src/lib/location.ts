/** What to show when the device cannot give its position. */
export function locationErrorMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  if (code === 3) return "Demorou demais para achar seu local. Tente de novo ou digite o endereço.";
  return "Ative o GPS para usar seu local atual, ou digite o endereço";
}

function readPosition(options: PositionOptions): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      reject,
      options,
    );
  });
}

/** Asks the phone's or computer's location service for the current position. */
export async function currentPosition(): Promise<{ lat: number; lng: number }> {
  if (!("geolocation" in navigator)) throw new Error("Geolocation unavailable");
  try {
    return await readPosition({ enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 });
  } catch (error) {
    // Permission refused: asking again changes nothing.
    if (typeof error === "object" && error !== null && "code" in error && error.code === 1) throw error;
    // Computers often have no GPS chip: fall back to the network-based position.
    return readPosition({ enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 });
  }
}

/** Fallback text for the pickup field when no street address is found. */
export const coordinatesText = (lat: number, lng: number) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

export type NominatimResult = {
  display_name?: string;
  address?: Record<string, string | undefined>;
};

/** Short pt-BR address ("Rua, número, bairro, cidade") from a Nominatim answer, or null. */
export function formatAddress(result: NominatimResult): string | null {
  const a = result.address ?? {};
  const street = a["road"] ?? a["pedestrian"] ?? a["footway"] ?? a["residential"];
  const parts = [
    street,
    street ? a["house_number"] : undefined,
    a["suburb"] ?? a["neighbourhood"] ?? a["city_district"],
    a["city"] ?? a["town"] ?? a["village"] ?? a["municipality"],
  ].filter((part): part is string => Boolean(part));
  const text = street && parts.length > 1 ? parts.join(", ") : (result.display_name ?? parts.join(", "));
  return text ? text.slice(0, 200) : null;
}

/** Street address for a position from OpenStreetMap's free Nominatim service, or null. */
export async function addressFromCoordinates(lat: number, lng: number): Promise<string | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.search = new URLSearchParams({
      format: "jsonv2",
      lat: String(lat),
      lon: String(lng),
      zoom: "18",
      addressdetails: "1",
      "accept-language": "pt-BR",
    }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return null;
    return formatAddress((await response.json()) as NominatimResult);
  } catch {
    return null;
  }
}
