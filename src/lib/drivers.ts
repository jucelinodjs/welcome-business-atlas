import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "driver-photos";
const MAX_SIDE = 1280;

/** Uppercase letters and digits only: "abc-1d23" becomes "ABC1D23". */
export function normalizePlate(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

/** Brazilian plates: old format ABC1234 and Mercosul ABC1D23. */
export function isValidPlate(value: string): boolean {
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalizePlate(value));
}

export interface DriverListItem {
  id: string;
  fullName: string;
  plate: string;
  carModel: string;
  carColor: string;
  photoUrl: string | null;
  carPhotoUrl: string | null;
}

/** Registered drivers, by name, with temporary links to their photos. */
export const driversQuery = () =>
  queryOptions({
    queryKey: ["drivers"],
    queryFn: async (): Promise<DriverListItem[]> => {
      const { data, error } = await supabase
        .from("drivers")
        .select("id, full_name, plate, car_model, car_color, photo_path, car_photo_path")
        .order("full_name")
        .order("id")
        .limit(100);
      if (error) throw error;
      const urls = new Map<string, string>();
      const paths = data.flatMap((row) => [row.photo_path, row.car_photo_path]);
      if (paths.length > 0) {
        const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60);
        for (const item of signed.data ?? []) {
          if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
        }
      }
      return data.map((row) => ({
        id: row.id,
        fullName: row.full_name,
        plate: row.plate,
        carModel: row.car_model,
        carColor: row.car_color,
        photoUrl: urls.get(row.photo_path) ?? null,
        carPhotoUrl: urls.get(row.car_photo_path) ?? null,
      }));
    },
    // Photo links last an hour; refresh well before they expire.
    staleTime: 20 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
  });

/** Pix keys of the drivers of the signed-in passenger's rides, by driver id. */
export const ridePixKeysQuery = (driverIds: string[]) =>
  queryOptions({
    queryKey: ["drivers", "ride-pix", driverIds],
    queryFn: async (): Promise<Record<string, string>> => {
      if (driverIds.length === 0) return {};
      const { data, error } = await supabase
        .from("driver_payment_info")
        .select("driver_id, pix_key")
        .in("driver_id", driverIds);
      if (error) throw error;
      return Object.fromEntries(data.map((row) => [row.driver_id, row.pix_key]));
    },
  });

/** The signed-in driver's own Pix key. */
export const myPixKeyQuery = (userId: string) =>
  queryOptions({
    queryKey: ["drivers", "pix", userId],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from("driver_payment_info")
        .select("pix_key")
        .eq("driver_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data?.pix_key ?? null;
    },
  });

async function toJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Não foi possível ler esta foto. Use uma imagem JPG ou PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível preparar a foto.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Não foi possível preparar a foto."))),
      "image/jpeg",
      0.85,
    );
  });
}

/** Shrinks the photo and saves it in the person's own folder; returns its path. */
export async function uploadDriverPhoto(
  userId: string,
  kind: "perfil" | "carro",
  file: File,
): Promise<string> {
  const blob = await toJpeg(file);
  const path = `${userId}/${kind}-${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("Não foi possível enviar a foto. Tente novamente.");
  return path;
}
