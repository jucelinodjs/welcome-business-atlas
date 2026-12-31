/** What to show when the phone cannot give its position. */
export function locationErrorMessage(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
  if (code === 1) return "Permita o acesso à localização para usar seu local atual.";
  if (code === 3) return "Demorou demais para achar sua localização. Tente de novo.";
  return "Não foi possível obter sua localização. Digite o local de partida.";
}

/** Asks the phone's GPS for the current position. */
export function currentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(new Error("Geolocation unavailable"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  });
}

/** Fallback text for the pickup field when no street address is found. */
export const coordinatesText = (lat: number, lng: number) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
