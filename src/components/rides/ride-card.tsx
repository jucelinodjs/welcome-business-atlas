import type { ReactNode } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, type Ride } from "@/lib/rides";

export function RideCard({
  ride,
  person,
  children,
  highlight = false,
}: {
  ride: Ride;
  person?: string;
  children?: ReactNode;
  highlight?: boolean;
}) {
  return (
    <article
      className={
        highlight
          ? "rounded-2xl bg-primary p-5 text-primary-foreground shadow-lg"
          : "rounded-2xl border bg-card p-5"
      }
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <ol className="min-w-0 space-y-2 text-sm">
          <li className="flex min-w-0 items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
            <span className="truncate">
              <span className="sr-only">Partida: </span>
              {ride.origin}
            </span>
          </li>
          <li className="flex min-w-0 items-center gap-2">
            <span
              className="size-2.5 shrink-0 rounded-sm border-2 border-current"
              aria-hidden="true"
            />
            <span className="truncate font-semibold">
              <span className="sr-only">Destino: </span>
              {ride.destination}
            </span>
          </li>
        </ol>
        <Badge variant={highlight ? "secondary" : "outline"} className="shrink-0">
          {STATUS_LABEL[ride.status]}
        </Badge>
      </div>
      <p className={highlight ? "mt-3 text-xs opacity-80" : "mt-3 text-xs text-muted-foreground"}>
        {person ? `${person} · ` : ""}
        {format(new Date(ride.created_at), "dd/MM 'às' HH:mm", { locale: ptBR })}
      </p>
      {children ? <div className="mt-4 flex flex-wrap gap-2">{children}</div> : null}
    </article>
  );
}
