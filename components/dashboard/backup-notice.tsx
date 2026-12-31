"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { hasStoredMeals } from "@/lib/storage/backup";
import { isStandalone, isStoragePersisted, useIsIosBrowser } from "@/lib/storage/device";

const DISMISSED_KEY = "nutrisnap:backup-notice-dismissed";

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) !== null;
  } catch {
    return false;
  }
}

async function isDataAtRisk(): Promise<boolean> {
  if (wasDismissed() || isStandalone() || (await isStoragePersisted())) return false;
  try {
    return await hasStoredMeals();
  } catch {
    return false;
  }
}

/**
 * Avisa que los datos se pueden perder. Aparece después de cargar, así que va
 * siempre último en la página para no mover nada de lugar.
 */
export function BackupNotice() {
  const [visible, setVisible] = useState(false);
  const isIosBrowser = useIsIosBrowser();

  useEffect(() => {
    let active = true;
    void isDataAtRisk().then((atRisk) => {
      if (active) setVisible(atRisk);
    });
    return () => {
      active = false;
    };
  }, []);

  function handleDismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Sin almacenamiento, el aviso vuelve a aparecer la próxima vez.
    }
  }

  if (!visible) return null;

  return (
    // El margen deja lugar para el botón flotante al final del scroll.
    <Card role="note" aria-labelledby="backup-notice-title" className="mb-20">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <p id="backup-notice-title" className="font-medium">
            Tus comidas están solo en este navegador
          </p>
          <Button
            variant="ghost"
            className="-my-3 -mr-3 size-11 text-muted-foreground"
            aria-label="Descartar aviso"
            onClick={handleDismiss}
          >
            <X />
          </Button>
        </div>
        {isIosBrowser ? (
          <div className="flex flex-col gap-2 text-muted-foreground">
            <p>El navegador puede borrarlas si no abrís la app por una semana. Para protegerlas:</p>
            <ol className="flex list-decimal flex-col gap-1 pl-5">
              <li>Exportá una copia en Tus datos.</li>
              <li>Tocá Compartir y elegí «Agregar a pantalla de inicio».</li>
              <li>Abrí la app instalada, que empieza vacía, e importá la copia.</li>
            </ol>
          </div>
        ) : (
          <p className="text-muted-foreground">
            Si se borran los datos del navegador, se pierden. Agregá la app a la pantalla de inicio
            desde el menú del navegador y guardá una copia cada tanto.
          </p>
        )}
        <Link
          href="/settings#tus-datos"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11")}
        >
          Ir a Tus datos
        </Link>
      </CardContent>
    </Card>
  );
}
