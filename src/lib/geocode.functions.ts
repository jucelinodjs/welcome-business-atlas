import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { addressFromCoordinates } from "./geocode.server";

const positionSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/** Turns the signed-in person's GPS position into a street address. */
export const reverseGeocode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => positionSchema.parse(data))
  .handler(async ({ data }): Promise<{ address: string | null }> => ({
    address: await addressFromCoordinates(data.lat, data.lng),
  }));
