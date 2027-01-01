import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type RideStatus = Database["public"]["Enums"]["ride_status"];

const RIDE_COLUMNS =
  "id, passenger_id, passenger_name, driver_id, driver_name, origin, destination, status, price_cents, created_at, finished_at";

export interface Ride {
  id: string;
  passenger_id: string;
  passenger_name: string;
  driver_id: string | null;
  driver_name: string | null;
  origin: string;
  destination: string;
  status: RideStatus;
  /** Price offered by the passenger, in centavos; null on rides from before prices existed. */
  price_cents: number | null;
  created_at: string;
  finished_at: string | null;
}

export const STATUS_LABEL: Record<RideStatus, string> = {
  solicitada: "Procurando motorista",
  aceita: "Motorista a caminho",
  em_andamento: "Em viagem",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

const ACTIVE: RideStatus[] = ["solicitada", "aceita", "em_andamento"];

export function isActive(status: RideStatus): boolean {
  return ACTIVE.includes(status);
}

export const meQuery = (userId: string) =>
  queryOptions({
    queryKey: ["me", userId],
    queryFn: async () => {
      const [profile, role, driver] = await Promise.all([
        supabase.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle(),
        supabase.from("user_roles").select("role").eq("user_id", userId).limit(1).maybeSingle(),
        supabase.from("drivers").select("id").eq("id", userId).maybeSingle(),
      ]);
      if (profile.error) throw profile.error;
      if (role.error) throw role.error;
      if (driver.error) throw driver.error;
      return {
        fullName: profile.data?.full_name ?? "",
        phone: profile.data?.phone ?? "",
        role: role.data?.role ?? null,
        driverRegistered: driver.data !== null,
      };
    },
  });

/** The signed-in person's own rides, newest first. */
export const myRidesQuery = (userId: string, role: AppRole) =>
  queryOptions({
    queryKey: ["rides", "mine", userId, role],
    queryFn: async (): Promise<Ride[]> => {
      const { data, error } = await supabase
        .from("rides")
        .select(RIDE_COLUMNS)
        .eq(role === "motorista" ? "driver_id" : "passenger_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(20);
      if (error) throw error;
      return data;
    },
    refetchInterval: 4000,
  });

/** Requests still waiting for a driver, oldest first. */
export const openRidesQuery = () =>
  queryOptions({
    queryKey: ["rides", "open"],
    queryFn: async (): Promise<Ride[]> => {
      const { data, error } = await supabase
        .from("rides")
        .select(RIDE_COLUMNS)
        .eq("status", "solicitada")
        .order("created_at", { ascending: true })
        .order("id")
        .limit(30);
      if (error) throw error;
      return data;
    },
    refetchInterval: 4000,
  });

export function errorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return "Algo deu errado. Tente novamente.";
}
