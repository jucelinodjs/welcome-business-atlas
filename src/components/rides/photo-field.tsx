import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function PhotoField({
  id,
  label,
  file,
  onChange,
  shape,
}: {
  id: string;
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  shape: "round" | "wide";
}) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "grid items-center gap-3",
          shape === "round" ? "grid-cols-[auto_minmax(0,1fr)]" : "grid-cols-1",
        )}
      >
        <div
          className={cn(
            "grid place-items-center overflow-hidden border bg-muted text-muted-foreground",
            shape === "round" ? "size-20 rounded-full" : "aspect-video w-full rounded-2xl",
          )}
        >
          {preview ? (
            <img src={preview} alt="" className="size-full object-cover" />
          ) : (
            <Camera className="size-7" aria-hidden="true" />
          )}
        </div>
        <Input
          id={id}
          type="file"
          accept="image/*"
          required
          className="min-w-0"
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
        />
      </div>
    </div>
  );
}
