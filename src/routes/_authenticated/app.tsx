import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { DriverView } from "@/components/rides/driver-view";
import { OnboardingForm } from "@/components/rides/onboarding-form";
import { PassengerView } from "@/components/rides/passenger-view";
import { meQuery } from "@/lib/rides";

export const Route = createFileRoute("/_authenticated/app")({
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery(context.userId)),
  head: () => ({
    meta: [{ title: "Minhas corridas | Roda Bem" }, { name: "robots", content: "noindex" }],
  }),
  component: AppPage,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <p role="alert" className="text-destructive">
      Não foi possível carregar seus dados. {error instanceof Error ? error.message : ""}
    </p>
  ),
  notFoundComponent: () => <p>Página não encontrada.</p>,
});

function AppPage() {
  const { userId, metaName } = Route.useRouteContext();
  const { data: me } = useSuspenseQuery(meQuery(userId));

  if (!me.role) return <OnboardingForm userId={userId} initialName={me.fullName || metaName} />;
  if (me.role === "motorista") {
    // Driver accounts need their vehicle details on file before taking rides.
    if (!me.driverRegistered) {
      return (
        <OnboardingForm
          userId={userId}
          initialName={me.fullName || metaName}
          initialPhone={me.phone}
          driverOnly
        />
      );
    }
    return <DriverView userId={userId} />;
  }
  return <PassengerView userId={userId} />;
}
