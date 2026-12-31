import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Car, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { isValidPlate, normalizePlate, uploadDriverPhoto } from "@/lib/drivers";
import { errorMessage, type AppRole } from "@/lib/rides";
import { cn } from "@/lib/utils";
import { PhotoField } from "./photo-field";

/** Set by the "Quero dirigir" button on the home page, read once here. */
export const DRIVER_INTENT_KEY = "rodabem:quero-dirigir";

const OPTIONS: { role: AppRole; title: string; text: string; icon: typeof Car }[] = [
  { role: "passageiro", title: "Sou passageiro", text: "Quero pedir corridas.", icon: UserRound },
  { role: "motorista", title: "Sou motorista", text: "Quero aceitar corridas.", icon: Car },
];

function initialRole(): AppRole | null {
  try {
    return window.localStorage.getItem(DRIVER_INTENT_KEY) ? "motorista" : null;
  } catch {
    return null;
  }
}

export function OnboardingForm({
  userId,
  initialName,
  initialPhone = "",
  driverOnly = false,
}: {
  userId: string;
  initialName: string;
  initialPhone?: string;
  /** For driver accounts that have not sent their vehicle details yet. */
  driverOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [role, setRole] = useState<AppRole | null>(() => (driverOnly ? "motorista" : initialRole()));
  const [plate, setPlate] = useState("");
  const [carModel, setCarModel] = useState("");
  const [carColor, setCarColor] = useState("");
  const [pixKey, setPixKey] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [carPhoto, setCarPhoto] = useState<File | null>(null);

  const save = useMutation({
    mutationFn: async (chosen: AppRole) => {
      if (chosen === "passageiro") {
        const { error } = await supabase.rpc("complete_profile", {
          _full_name: name,
          _phone: phone,
          _role: chosen,
        });
        if (error) throw error;
        return;
      }
      if (!photo) throw new Error("Envie a foto do motorista.");
      if (!carPhoto) throw new Error("Envie a foto do carro.");
      if (!isValidPlate(plate)) throw new Error("Informe uma placa válida, como ABC1D23.");
      const [photoPath, carPhotoPath] = await Promise.all([
        uploadDriverPhoto(userId, "perfil", photo),
        uploadDriverPhoto(userId, "carro", carPhoto),
      ]);
      const { error } = await supabase.rpc("register_driver", {
        _full_name: name,
        _phone: phone,
        _plate: normalizePlate(plate),
        _car_model: carModel,
        _car_color: carColor,
        _pix_key: pixKey,
        _photo_path: photoPath,
        _car_photo_path: carPhotoPath,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, chosen) => {
      try {
        window.localStorage.removeItem(DRIVER_INTENT_KEY);
      } catch {
        // Storage can be unavailable; nothing depends on it.
      }
      if (chosen === "motorista") toast.success("Cadastro de motorista salvo!");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["me", userId] }),
        queryClient.invalidateQueries({ queryKey: ["drivers"] }),
      ]);
    },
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

  const isDriver = role === "motorista";

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">
          {driverOnly ? "Cadastro de motorista" : "Complete seu cadastro"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {driverOnly
            ? "Envie seus dados e os do seu carro para começar a aceitar corridas."
            : "Só mais alguns dados para começar a rodar."}
        </p>
      </div>

      {driverOnly ? null : (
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
      )}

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

      {isDriver ? (
        <PhotoField id="photo" label="Foto do motorista" file={photo} onChange={setPhoto} shape="round" />
      ) : null}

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

      {isDriver ? (
        <>
          <div className="space-y-2">
            <Label htmlFor="plate">Placa do veículo</Label>
            <Input
              id="plate"
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              required
              maxLength={8}
              autoCapitalize="characters"
              autoComplete="off"
              placeholder="ABC1D23"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="car-model">Modelo do carro</Label>
              <Input
                id="car-model"
                value={carModel}
                onChange={(e) => setCarModel(e.target.value)}
                required
                minLength={2}
                maxLength={60}
                placeholder="Ex.: Onix 1.0"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="car-color">Cor do carro</Label>
              <Input
                id="car-color"
                value={carColor}
                onChange={(e) => setCarColor(e.target.value)}
                required
                minLength={2}
                maxLength={30}
                placeholder="Ex.: Prata"
              />
            </div>
          </div>
          <PhotoField id="car-photo" label="Foto do carro" file={carPhoto} onChange={setCarPhoto} shape="wide" />
          <div className="space-y-2">
            <Label htmlFor="pix">Chave Pix</Label>
            <Input
              id="pix"
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              required
              minLength={5}
              maxLength={140}
              autoComplete="off"
              placeholder="CPF, telefone, e-mail ou chave aleatória"
            />
            <p className="text-xs text-muted-foreground">Aparece só para o passageiro de uma corrida que você aceitou.</p>
          </div>
        </>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Salvando..." : isDriver ? "Salvar cadastro" : "Começar"}
      </Button>
    </form>
  );
}
