import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { ridePixKeysQuery } from "@/lib/drivers";
import { reverseGeocode } from "@/lib/geocode.functions";
import { coordinatesText, currentPosition, locationErrorMessage } from "@/lib/location";
import { errorMessage, isActive, myRidesQuery } from "@/lib/rides";
import { RideCard } from "./ride-card";

export function PassengerView({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const rides = useQuery(myRidesQuery(userId, "passageiro"));
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["rides"] });

  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("request_ride", {
        _origin: origin,
        _destination: destination,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setOrigin("");
      setDestination("");
      toast.success("Corrida pedida! Procurando motorista.");
      return refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const findAddress = useServerFn(reverseGeocode);
  const locate = useMutation({
    mutationFn: async () => {
      const position = await currentPosition();
      try {
        const { address } = await findAddress({ data: position });
        return { ...position, address };
      } catch {
        // The GPS position is still useful without a street name.
        return { ...position, address: null };
      }
    },
    onSuccess: ({ lat, lng, address }) => {
      setOrigin(address ?? coordinatesText(lat, lng));
      if (!address) toast.info("Usamos as coordenadas do GPS. Confira ou complete o endereço.");
    },
    onError: (error) => toast.error(locationErrorMessage(error)),
  });

  const cancel = useMutation({
    mutationFn: async (rideId: string) => {
      const { error } = await supabase.rpc("cancel_ride", { _ride_id: rideId });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (error) => toast.error(errorMessage(error)),
  });

  const list = rides.data ?? [];
  const active = list.find((ride) => isActive(ride.status));
  const history = list.filter((ride) => !isActive(ride.status));
  // Pix keys of drivers who accepted this passenger's rides (not shown for cancelled ones).
  const driverIds = [
    ...new Set(
      list.flatMap((ride) => (ride.driver_id && ride.status !== "cancelada" ? [ride.driver_id] : [])),
    ),
  ].sort();
  const pixKeys = useQuery(ridePixKeysQuery(driverIds)).data ?? {};
  const pixFor = (ride: (typeof list)[number]) => {
    const key = ride.driver_id && ride.status !== "cancelada" ? pixKeys[ride.driver_id] : undefined;
    return key ? { pixKey: key } : {};
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    request.mutate();
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="current">
        <h1 id="current" className="font-display text-3xl font-bold">
          {active ? "Sua corrida" : "Para onde vamos?"}
        </h1>
        <div className="mt-4">
          {rides.isPending ? (
            <p className="text-muted-foreground">Carregando...</p>
          ) : active ? (
            <RideCard
              ride={active}
              highlight
              {...(active.driver_name ? { person: `Motorista: ${active.driver_name}` } : {})}
              {...pixFor(active)}
            >
              {active.status !== "em_andamento" ? (
                <Button
                  variant="secondary"
                  onClick={() => cancel.mutate(active.id)}
                  disabled={cancel.isPending}
                >
                  Cancelar corrida
                </Button>
              ) : null}
            </RideCard>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border bg-card p-5">
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => locate.mutate()}
                  disabled={locate.isPending}
                >
                  {locate.isPending ? "Buscando sua localização..." : "📍 Usar meu local atual"}
                </Button>
                <Label htmlFor="origin">Local de partida</Label>
                <Input
                  id="origin"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Rua, número, bairro"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="destination">Destino</Label>
                <Input
                  id="destination"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  required
                  minLength={3}
                  maxLength={200}
                  placeholder="Para onde você vai?"
                />
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={request.isPending}>
                {request.isPending ? "Pedindo..." : "Pedir corrida"}
              </Button>
            </form>
          )}
        </div>
      </section>

      <section aria-labelledby="history">
        <h2 id="history" className="font-display text-xl font-bold">
          Corridas anteriores
        </h2>
        <div className="mt-4 space-y-3">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Suas corridas vão aparecer aqui.</p>
          ) : (
            history.map((ride) => (
              <RideCard
                key={ride.id}
                ride={ride}
                {...(ride.driver_name ? { person: `Motorista: ${ride.driver_name}` } : {})}
                {...pixFor(ride)}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
