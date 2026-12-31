import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/hooks/use-session";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/rides";

type Mode = "entrar" | "criar" | "recuperar";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { modo?: Mode } => {
    const modo = search["modo"];
    return modo === "criar" || modo === "recuperar" ? { modo } : {};
  },
  head: () => ({
    meta: [
      { title: "Entrar | Roda Bem" },
      { name: "description", content: "Entre ou crie sua conta no Roda Bem." },
      { property: "og:title", content: "Entrar | Roda Bem" },
      { property: "og:description", content: "Entre ou crie sua conta no Roda Bem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const TITLES: Record<Mode, string> = {
  entrar: "Entrar",
  criar: "Criar conta",
  recuperar: "Recuperar senha",
};

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]!">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AuthPage() {
  const mode: Mode = Route.useSearch().modo ?? "entrar";
  const navigate = useNavigate();
  const { session } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (session) void navigate({ to: "/app" });
  }, [session, navigate]);

  useEffect(() => setNotice(null), [mode]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error("E-mail ou senha incorretos, ou e-mail ainda não confirmado.");
      } else if (mode === "criar") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setNotice("Enviamos um link de confirmação para o seu e-mail. Abra-o para ativar sua conta.");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Se este e-mail tiver uma conta, você vai receber um link para criar uma nova senha.");
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Não foi possível entrar. Tente novamente.");
      return;
    }
    if (result.redirected) return;
    void navigate({ to: "/app" });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" aria-label="Roda Bem, página inicial">
          <Logo />
        </Link>
        <h1 className="mt-8 font-display text-3xl font-bold">{TITLES[mode]}</h1>

        {notice ? (
          <p role="status" className="mt-6 rounded-xl bg-accent p-4 text-sm text-accent-foreground">
            {notice}
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          {mode !== "recuperar" ? (
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                autoComplete={mode === "criar" ? "new-password" : "current-password"}
              />
            </div>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Aguarde..." : mode === "recuperar" ? "Enviar link" : TITLES[mode]}
          </Button>
        </form>

        {mode !== "recuperar" ? (
          <>
            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              ou
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="space-y-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void oauth("google")}
                className="w-full gap-2.5 border-[#747775] bg-white px-3 text-[#1F1F1F] hover:bg-white/90 hover:text-[#1F1F1F]"
              >
                <GoogleLogo />
                Continuar com Google
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => void oauth("lovable")}
                className="w-full gap-2.5 px-3"
              >
                <LovableMark className="size-[18px]!" />
                Continuar com Lovable
              </Button>
            </div>
          </>
        ) : null}

        <div className="mt-6 space-y-2 text-sm">
          {mode === "entrar" ? (
            <>
              <p>
                Ainda não tem conta?{" "}
                <Link to="/auth" search={{ modo: "criar" }} className="font-semibold underline">
                  Criar conta
                </Link>
              </p>
              <p>
                <Link to="/auth" search={{ modo: "recuperar" }} className="underline">
                  Esqueci minha senha
                </Link>
              </p>
            </>
          ) : (
            <p>
              Já tem conta?{" "}
              <Link to="/auth" className="font-semibold underline">
                Entrar
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
