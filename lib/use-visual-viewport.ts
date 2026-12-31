"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

// Con zoom, la parte visible es más chica pero no porque la tape el teclado.
function getUnzoomedViewport() {
  const viewport = window.visualViewport;
  return viewport && viewport.scale <= 1.01 ? viewport : null;
}

/**
 * La parte de la pantalla que deja libre el teclado, en píxeles, o null si no se sabe.
 * Los elementos fijos y las unidades dvh no lo tienen en cuenta.
 */
export function useVisualViewport(): { top: number; height: number } | null {
  const top = useSyncExternalStore(
    subscribe,
    () => Math.round(getUnzoomedViewport()?.offsetTop ?? 0),
    () => 0
  );
  const height = useSyncExternalStore(
    subscribe,
    () => Math.round(getUnzoomedViewport()?.height ?? 0),
    () => 0
  );
  return height > 0 ? { top, height } : null;
}
