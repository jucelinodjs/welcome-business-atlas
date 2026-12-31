import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, isActive, myRidesQuery, openRidesQuery } from "@/lib/rides";
import { RideCard } from "./ride-card";

type Action = "accept_ride" | "start_ride" | "finish_ride" | "cancel_ride";

export function DriverView({ userId }: { userId: string }) {
  const queryClient = useQueryClient();
  const mine = useQuery(myRidesQuery(userId, "motorista"));
  const open = useQuery(openRidesQuery());

  const act = useMutation({
    mutationFn: async ({ action, rideId }: { action: Action; rideId: string }) => {
      const { error } = await supabase.rpc(action, { _ride_id: rideId });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["rides"] }),
    onError: (error) => {
      toast.error(errorMessage(error));
      return queryClient.invalidateQueries({ queryKey: ["rides"] });
    },
  });

  const list = mine.data ?? [];
  const active = list.find((ride) => isActive(ride.status));
  const history = list.filter((ride) => !isActive(ride.status));
  const requests = open.data ?? [];

  return (
    <div className="space-y-10">
      {active ? (
        <section aria-labelledby="current">
          <h1 id="current" className="font-display text-3xl font-bold">
            Sua corrida atual
          </h1>
          <div className="mt-4">
            <RideCard ride={active} highlight person={`Passageiro: ${active.passenger_name}`}>
              {active.status === "aceita" ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => act.mutate({ action: "start_ride", rideId: active.id })}
                    disabled={act.isPending}
                  >
                    Iniciar viagem
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => act.mutate({ action: "cancel_ride", rideId: active.id })}
                    disabled={act.isPending}
                  >
                    Desistir
                  </Button>
                </>
              ) : (
                <Button
                  variant="secondary"
                  onClick={() => act.mutate({ action: "finish_ride", rideId: active.id })}
                  disabled={act.isPending}
                >
                  Finalizar viagem
                </Button>
              )}
            </RideCard>
          </div>
        </section>
      ) : (
        <section aria-labelledby="requests">
          <h1 id="requests" className="font-display text-3xl font-bold">
            Corridas disponíveis
          </h1>
          <div className="mt-4 space-y-3">
            {open.isPending ? (
              <p className="text-muted-foreground">Carregando...</p>
            ) : requests.length === 0 ? (
              <p className="rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
                Nenhum pedido no momento. Novos pedidos aparecem aqui sozinhos.
              </p>
            ) : (
              requests.map((ride) => (
                <RideCard key={ride.id} ride={ride} person={`Passageiro: ${ride.passenger_name}`}>
                  <Button
                    onClick={() => act.mutate({ action: "accept_ride", rideId: ride.id })}
                    disabled={act.isPending}
                  >
                    Aceitar corrida
                  </Button>
                </RideCard>
              ))
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="history">
        <h2 id="history" className="font-display text-xl font-bold">
          Corridas anteriores
        </h2>
        <div className="mt-4 space-y-3">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Suas corridas vão aparecer aqui.</p>
          ) : (
            history.map((ride) => (
              <RideCard key={ride.id} ride={ride} person={`Passageiro: ${ride.passenger_name}`} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
