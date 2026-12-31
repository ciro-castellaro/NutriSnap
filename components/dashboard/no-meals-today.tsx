import Link from "next/link";
import { KeyRound, PencilLine } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

export function NoMealsToday({ hasKey }: { hasKey: boolean }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 py-1">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold">
            {hasKey ? "¿Qué comiste hoy?" : "Empezá a registrar"}
          </h2>
          <p className="text-muted-foreground">
            {hasKey
              ? "Todavía no registraste nada. Sacale una foto a tu plato y calculamos las calorías."
              : "Con una clave de IA calculamos las calorías desde una foto. Si preferís, cargá la comida a mano: no hace falta ninguna clave."}
          </p>
        </div>

        {!hasKey && (
          <div className="grid grid-cols-2 gap-2">
            <Link href="/settings#ai-keys" className={buttonVariants()}>
              <KeyRound aria-hidden="true" />
              Agregar clave
            </Link>
            <Link href="/meals/new?manual=1" className={buttonVariants({ variant: "outline" })}>
              <PencilLine aria-hidden="true" />
              Cargar a mano
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
