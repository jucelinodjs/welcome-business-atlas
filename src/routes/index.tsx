import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Car, MapPin, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { DRIVER_INTENT_KEY } from "@/components/rides/onboarding-form";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";

const DESCRIPTION =
  "O Roda Bem conecta motoristas e passageiros. Peça uma corrida em segundos ou dirija e aceite pedidos perto de você.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Roda Bem | Corridas que conectam motoristas e passageiros" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Roda Bem | Corridas que conectam motoristas e passageiros" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  { icon: MapPin, title: "Diga para onde vai", text: "Informe a partida e o destino e peça sua corrida." },
  { icon: Car, title: "Um motorista aceita", text: "Motoristas veem seu pedido na hora e vão até você." },
  { icon: ShieldCheck, title: "Acompanhe a viagem", text: "Veja cada etapa, do aceite até a chegada." },
];

function Index() {
  const { session } = useSession();
  const navigate = useNavigate();

  // Signed-in people go straight to their rides.
  useEffect(() => {
    if (session) void navigate({ to: "/app" });
  }, [session, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <Logo />
        <Button asChild variant="outline">
          {session ? <Link to="/app">Abrir o app</Link> : <Link to="/auth">Entrar</Link>}
        </Button>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 pt-10 pb-16 sm:pt-20">
          <p className="inline-block rounded-full bg-brand px-3 py-1 text-sm font-semibold text-brand-foreground">
            Transporte por aplicativo
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-5xl leading-[1.05] font-extrabold tracking-tight sm:text-7xl">
            Quem precisa ir encontra quem quer levar.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">{DESCRIPTION}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link
                to="/auth"
                search={{ modo: "criar" }}
                onClick={() => {
                  try {
                    window.localStorage.removeItem(DRIVER_INTENT_KEY);
                  } catch {
                    // Nothing to clear.
                  }
                }}
              >
                Quero pedir corridas
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link
                to="/auth"
                search={{ modo: "criar" }}
                onClick={() => {
                  try {
                    window.localStorage.setItem(DRIVER_INTENT_KEY, "1");
                  } catch {
                    // Without storage the person picks "Sou motorista" by hand.
                  }
                }}
              >
                Quero dirigir
              </Link>
            </Button>
          </div>
        </section>

        <div className="road-stripe h-3" aria-hidden="true" />

        <section className="bg-primary text-primary-foreground">
          <div className="mx-auto max-w-5xl px-4 py-16">
            <h2 className="font-display text-3xl font-bold">Como funciona</h2>
            <ol className="mt-8 grid gap-6 sm:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-2xl bg-primary-foreground/10 p-6">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-full bg-brand text-brand-foreground">
                      <step.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold opacity-70">Passo {index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1 text-sm opacity-80">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-sm text-muted-foreground">
        © {new Date().getFullYear()} Roda Bem
      </footer>
    </div>
  );
}
