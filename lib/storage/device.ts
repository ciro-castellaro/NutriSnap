"use client";

import { useSyncExternalStore } from "react";

/** La app se abrió desde la pantalla de inicio y no desde una pestaña. */
export function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    // Propiedad propia de iOS, anterior a display-mode.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    // iPadOS se presenta como una Mac.
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

/** El navegador se comprometió a no borrar los datos por su cuenta. */
export async function isStoragePersisted(): Promise<boolean> {
  try {
    return await navigator.storage.persisted();
  } catch {
    return false;
  }
}

function subscribe() {
  return () => {};
}

/**
 * En iOS la app instalada no comparte los datos con el navegador: empieza vacía.
 * Es false mientras se hidrata, porque el servidor no conoce el dispositivo.
 */
export function useIsIosBrowser(): boolean {
  return useSyncExternalStore(subscribe, () => isIos() && !isStandalone(), () => false);
}
