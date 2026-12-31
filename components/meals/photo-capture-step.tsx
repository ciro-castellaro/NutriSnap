"use client";

import { Camera, ImageIcon, PencilLine } from "lucide-react";
import { IconTile } from "@/components/icon-tile";
import { Button, buttonVariants } from "@/components/ui/button";

interface PhotoCaptureStepProps {
  onPhotoSelected: (file: File) => void;
  onManualEntry: () => void;
}

export function PhotoCaptureStep({ onPhotoSelected, onManualEntry }: PhotoCaptureStepProps) {
  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onPhotoSelected(file);
    event.target.value = "";
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <IconTile icon={Camera} />
        <h1 className="text-2xl font-semibold tracking-tight">Analizar comida</h1>
        <p className="text-sm text-muted-foreground">
          Sacá una foto de tu plato o elegí una imagen de la galería para estimar
          calorías y macronutrientes.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <label className={buttonVariants({ size: "lg", className: "cursor-pointer" })}>
          <Camera />
          Sacar foto
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleChange}
          />
        </label>

        <label
          className={buttonVariants({
            size: "lg",
            variant: "outline",
            className: "cursor-pointer",
          })}
        >
          <ImageIcon />
          Elegir de la galería
          <input type="file" accept="image/*" className="hidden" onChange={handleChange} />
        </label>

        <Button size="lg" variant="ghost" onClick={onManualEntry}>
          <PencilLine />
          Cargar a mano
        </Button>
      </div>
    </div>
  );
}
