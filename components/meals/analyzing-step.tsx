import Image from "next/image";
import { Loader2, PencilLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnalysisRetry } from "@/lib/ai/types";

interface AnalyzingStepProps {
  imageUrl: string;
  /** null durante el primer intento. */
  retry: AnalysisRetry | null;
  onCancel: () => void;
  onManualEntry: () => void;
}

export function AnalyzingStep({
  imageUrl,
  retry,
  onCancel,
  onManualEntry,
}: AnalyzingStepProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-6 text-center">
      <div className="relative size-48 overflow-hidden rounded-2xl">
        <Image src={imageUrl} alt="Comida a analizar" fill className="object-cover" unoptimized />
        <div className="absolute inset-0 flex items-center justify-center bg-black/40">
          <Loader2 className="size-10 animate-spin text-white" />
        </div>
      </div>

      {/* Sin aria-atomic, en cada reintento se anuncia solo el texto que cambió. */}
      <div aria-live="polite" className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">
          {retry ? retry.reason : "Analizando tu comida..."}
        </h1>
        {retry && (
          <p className="text-sm font-medium tabular-nums">
            {`Reintento ${retry.retry} de ${retry.maxRetries}…`}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {retry
            ? "Tu foto está bien: el problema es del proveedor de IA. Seguimos probando."
            : "Detectando alimentos y estimando porciones. Con una conexión lenta puede tardar más de un minuto."}
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        <Button size="lg" variant="outline" onClick={onManualEntry}>
          <PencilLine />
          Cargar a mano
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
