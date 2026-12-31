const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

/** Street address for a GPS position, or null when the maps service is unavailable. */
export async function addressFromCoordinates(lat: number, lng: number): Promise<string | null> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) {
    console.error("Reverse geocoding skipped: Google Maps connection is not configured");
    return null;
  }

  const response = await fetch(
    `${GATEWAY_URL}/maps/api/geocode/json?latlng=${lat},${lng}&language=pt-BR&region=br`,
    { headers: { Authorization: `Bearer ${lovableKey}`, "X-Connection-Api-Key": mapsKey } },
  );
  if (response.status === 403) {
    // A restricted server key: only the key's owner can fix it, so never retry.
    console.error(`Google Maps denied reverse geocoding [403]: ${await response.text()}`);
    return null;
  }
  if (!response.ok) {
    console.error(`Reverse geocoding failed [${response.status}]: ${await response.text()}`);
    return null;
  }

  const body = (await response.json()) as {
    status?: string;
    error_message?: string;
    results?: { formatted_address?: string }[];
  };
  if (body.status !== "OK") {
    if (body.status !== "ZERO_RESULTS") {
      console.error(`Reverse geocoding status ${body.status ?? "?"}: ${body.error_message ?? ""}`);
    }
    return null;
  }
  const address = body.results?.[0]?.formatted_address?.replace(/, Brasil$/, "").trim();
  return address ? address.slice(0, 200) : null;
}
