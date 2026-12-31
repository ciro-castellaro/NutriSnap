import type { Metadata } from "next";
import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { IconTile } from "@/components/icon-tile";
import { TopBar } from "@/components/layout/top-bar";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página no encontrada — NutriSnap",
};

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col">
      <TopBar />
      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <IconTile icon={UtensilsCrossed} />
          <h1 className="text-2xl font-semibold tracking-tight">Acá no hay nada servido</h1>
          <p className="text-muted-foreground">
            La página que buscás no existe o cambió de lugar. Tus comidas siguen guardadas en este
            dispositivo.
          </p>
        </div>
        <Link href="/" className={buttonVariants({ size: "lg", className: "w-full max-w-xs" })}>
          Volver a Hoy
        </Link>
      </main>
    </div>
  );
}
