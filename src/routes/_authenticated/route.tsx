import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

// The session lives in the browser, so everything behind sign-in renders client-side.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) throw redirect({ to: "/auth" });
    const meta = user.user_metadata as Record<string, unknown>;
    const name = meta["full_name"] ?? meta["name"];
    return {
      userId: user.id,
      email: user.email ?? "",
      metaName: typeof name === "string" ? name : "",
    };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { email } = Route.useRouteContext();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto grid max-w-2xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <Logo />
          <div className="flex min-w-0 items-center gap-2">
            <span className="hidden truncate text-sm text-muted-foreground sm:block">{email}</span>
            <Button variant="outline" size="sm" onClick={() => void handleSignOut()}>
              <LogOut aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
        <nav aria-label="Principal" className="mx-auto flex max-w-2xl gap-1 px-4 pb-2 text-sm font-medium">
          <Link
            to="/app"
            className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/60"
            activeProps={{ className: "bg-accent text-accent-foreground" }}
          >
            Corridas
          </Link>
          <Link
            to="/motoristas"
            className="rounded-full px-3 py-1.5 text-muted-foreground hover:bg-accent/60"
            activeProps={{ className: "bg-accent text-accent-foreground" }}
          >
            Motoristas
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
