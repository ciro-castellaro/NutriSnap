import Image from "next/image";
import Link from "next/link";
import { KeyRound, PencilLine, RotateCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export interface AnalysisFailure {
  title: string;
  message: string;
  /** Si se resuelve en Ajustes, con las claves de IA. */
  fixInSettings: boolean;
}

interface AnalysisFailedStepProps {
  imageUrl: string;
  failure: AnalysisFailure;
  onRetry: () => void;
  onManualEntry: () => void;
  onChangePhoto: () => void;
}

export function AnalysisFailedStep({
  imageUrl,
  failure,
  onRetry,
  onManualEntry,
  onChangePhoto,
}: AnalysisFailedStepProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-6 text-center">
      <div className="relative size-48 overflow-hidden rounded-2xl bg-muted">
        <Image src={imageUrl} alt="Tu foto" fill className="object-cover" unoptimized />
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">{failure.title}</h1>
        <p role="alert" className="text-sm text-muted-foreground">
          {failure.message}
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col gap-3">
        {failure.fixInSettings && (
          <Link href="/settings#ai-keys" className={buttonVariants({ size: "lg" })}>
            <KeyRound />
            Ir a mis claves
          </Link>
        )}
        <Button
          size="lg"
          variant={failure.fixInSettings ? "outline" : "default"}
          onClick={onRetry}
        >
          <RotateCw />
          Reintentar con esta foto
        </Button>
        <Button size="lg" variant="outline" onClick={onManualEntry}>
          <PencilLine />
          Cargar a mano
        </Button>
        <Button variant="ghost" onClick={onChangePhoto}>
          Usar otra foto
        </Button>
      </div>
    </div>
  );
}
