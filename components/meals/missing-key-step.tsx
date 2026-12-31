import Link from "next/link";
import { KeyRound, PencilLine } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MissingKeyStepProps {
  onManualEntry: () => void;
}

export function MissingKeyStep({ onManualEntry }: MissingKeyStepProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 text-center">
      <div className="flex flex-col items-center gap-2">
        <span className="text-6xl">🔑</span>
        <h1 className="text-2xl font-semibold">Falta tu clave de IA</h1>
        <p className="text-sm text-muted-foreground">
          Para analizar tus fotos, NutriSnap usa tu propia clave de un proveedor de IA.
          Con una sola alcanza: la más simple de conseguir es la de Gemini. Si
          preferís, cargá la comida a mano: no hace falta ninguna clave.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <Link
          href="/settings#ai-keys"
          className={cn(buttonVariants({ size: "lg" }), "h-14 text-base")}
        >
          <KeyRound className="size-5" />
          Agregar mi clave
        </Link>
        <Button size="lg" variant="outline" className="h-14 text-base" onClick={onManualEntry}>
          <PencilLine className="size-5" />
          Cargar a mano
        </Button>
      </div>
    </div>
  );
}
