import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { Car, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { driversQuery, myPixKeyQuery } from "@/lib/drivers";

export const Route = createFileRoute("/_authenticated/motoristas")({
  loader: ({ context }) => context.queryClient.ensureQueryData(driversQuery()),
  head: () => ({
    meta: [{ title: "Motoristas | Roda Bem" }, { name: "robots", content: "noindex" }],
  }),
  component: DriversPage,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-destructive">
      Não foi possível carregar os motoristas. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: () => <p>Página não encontrada.</p>,
});

function DriversPage() {
  const { userId } = Route.useRouteContext();
  const { data: drivers } = useSuspenseQuery(driversQuery());
  const isListed = drivers.some((driver) => driver.id === userId);
  const pix = useQuery({ ...myPixKeyQuery(userId), enabled: isListed });

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Motoristas</h1>
      <p className="mt-2 text-muted-foreground">Quem está cadastrado para dirigir no Roda Bem.</p>

      {drivers.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
          Nenhum motorista cadastrado ainda.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {drivers.map((driver) => (
            <li key={driver.id} className="overflow-hidden rounded-2xl border bg-card">
              <div className="grid aspect-video place-items-center bg-muted text-muted-foreground">
                {driver.carPhotoUrl ? (
                  <img
                    src={driver.carPhotoUrl}
                    alt={`Carro de ${driver.fullName}: ${driver.carModel}, ${driver.carColor}`}
                    loading="lazy"
                    className="size-full object-cover"
                  />
                ) : (
                  <Car className="size-8" aria-hidden="true" />
                )}
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 p-4">
                <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border bg-muted text-muted-foreground">
                  {driver.photoUrl ? (
                    <img
                      src={driver.photoUrl}
                      alt={`Foto de ${driver.fullName}`}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  ) : (
                    <UserRound className="size-6" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">
                    {driver.fullName}
                    {driver.id === userId ? " (você)" : ""}
                  </h2>
                  <p className="truncate text-sm text-muted-foreground">
                    {driver.carModel} · {driver.carColor}
                  </p>
                  <Badge variant="outline" className="mt-1 font-mono">
                    {driver.plate}
                  </Badge>
                </div>
              </div>
              {driver.id === userId && pix.data ? (
                <p className="border-t px-4 py-3 text-sm break-words">
                  <span className="text-muted-foreground">Sua chave Pix (só seus passageiros veem): </span>
                  {pix.data}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
