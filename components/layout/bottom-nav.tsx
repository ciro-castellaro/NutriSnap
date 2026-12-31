"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, History, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

// Registrar una comida (/meals/new) no pertenece a ninguna sección.
const NAV_ITEMS = [
  { href: "/", label: "Hoy", icon: Home, paths: ["/"] },
  { href: "/meals", label: "Historial", icon: History, paths: ["/meals", "/meals/detail"] },
  { href: "/settings", label: "Ajustes", icon: Settings, paths: ["/settings"] },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch">
        {NAV_ITEMS.map(({ href, label, icon: Icon, paths }) => {
          const active = paths.includes(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex flex-1 flex-col items-center justify-center gap-1 text-xs outline-none transition-colors",
                active ? "font-semibold text-primary" : "font-medium text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-14 items-center justify-center rounded-full transition-[background-color,scale] group-focus-visible:ring-3 group-focus-visible:ring-ring group-active:scale-95",
                  active && "bg-accent"
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
