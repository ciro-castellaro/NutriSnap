import Link from "next/link";
import { Plus } from "lucide-react";

/**
 * Flota sobre la barra de navegación mientras se recorre la página. Es sticky, y no
 * fixed, para que ocupe su propio lugar al final y nunca tape el último contenido.
 */
export function RegisterMealButton() {
  return (
    <Link
      href="/meals/new"
      className="sticky bottom-[calc(var(--bottom-nav-height)+1.25rem)] z-20 mt-auto flex h-14 shrink-0 items-center gap-2 self-center rounded-full bg-primary px-6 text-base font-medium whitespace-nowrap text-primary-foreground shadow-lg shadow-foreground/20 outline-none transition-[scale,background-color] hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95 dark:shadow-black/40"
    >
      <Plus aria-hidden="true" className="size-5 shrink-0" />
      Registrar comida
    </Link>
  );
}
