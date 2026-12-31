import type { LucideIcon } from "lucide-react";

/** Ícono destacado que encabeza una pantalla o un estado vacío. */
export function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-accent text-primary">
      <Icon aria-hidden="true" className="size-8" strokeWidth={1.75} />
    </span>
  );
}
