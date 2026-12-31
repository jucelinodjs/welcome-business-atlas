import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Car, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, type AppRole } from "@/lib/rides";
import { cn } from "@/lib/utils";

const OPTIONS: { role: AppRole; title: string; text: string; icon: typeof Car }[] = [
  { role: "passageiro", title: "Sou passageiro", text: "Quero pedir corridas.", icon: UserRound },
  { role: "motorista", title: "Sou motorista", text: "Quero aceitar corridas.", icon: Car },
];

export function OnboardingForm({ userId, initialName }: { userId: string; initialName: string }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<AppRole | null>(null);

  const save = useMutation({
    mutationFn: async (chosen: AppRole) => {
      const { error } = await supabase.rpc("complete_profile", {
        _full_name: name,
        _phone: phone,
        _role: chosen,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["me", userId] }),
    onError: (error) => toast.error(errorMessage(error)),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!role) {
      toast.error("Escolha se você é passageiro ou motorista.");
      return;
    }
    save.mutate(role);
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Complete seu cadastro</h1>
        <p className="mt-2 text-muted-foreground">Só mais alguns dados para começar a rodar.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="name">Nome completo</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={2}
          maxLength={100}
          autoComplete="name"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Telefone</Label>
        <Input
          id="phone"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          minLength={8}
          maxLength={20}
          autoComplete="tel"
          placeholder="(00) 00000-0000"
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Como você vai usar o Roda Bem?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((option) => (
            <button
              key={option.role}
              type="button"
              aria-pressed={role === option.role}
              onClick={() => setRole(option.role)}
              className={cn(
                "cursor-pointer rounded-2xl border-2 bg-card p-4 text-left transition-colors",
                role === option.role ? "border-primary bg-accent" : "border-border hover:bg-accent/50",
              )}
            >
              <option.icon className="size-6" aria-hidden="true" />
              <span className="mt-2 block font-semibold">{option.title}</span>
              <span className="block text-sm text-muted-foreground">{option.text}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Essa escolha não pode ser alterada depois.</p>
      </fieldset>
      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Salvando..." : "Começar"}
      </Button>
    </form>
  );
}
