"use client";

import { useSyncExternalStore } from "react";
import { AI_PROVIDERS, type AiProviderId } from "@/lib/ai/providers/info";

export type AiKeys = Partial<Record<AiProviderId, string>>;

const STORAGE_KEY = "nutrisnap:ai-keys";
const NO_KEYS: AiKeys = {};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedKeys: AiKeys = NO_KEYS;

// La clave viaja en un header HTTP: un espacio o un carácter raro (típico al
// copiar y pegar) haría fallar el fetch con un error que parece de conexión.
export function isValidKeyFormat(key: string): boolean {
  return /^[\x21-\x7e]+$/.test(key);
}

function parseKeys(raw: string | null): AiKeys {
  if (!raw) return NO_KEYS;
  try {
    const stored: unknown = JSON.parse(raw);
    if (typeof stored !== "object" || stored === null) return NO_KEYS;

    const keys: AiKeys = {};
    for (const { id } of AI_PROVIDERS) {
      const key = (stored as Record<string, unknown>)[id];
      if (typeof key === "string" && isValidKeyFormat(key)) keys[id] = key;
    }
    return keys;
  } catch {
    return NO_KEYS;
  }
}

/** Devuelve siempre el mismo objeto mientras no cambie lo guardado. */
export function readAiKeys(): AiKeys {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // El navegador bloquea el almacenamiento: es como no tener claves.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedKeys = parseKeys(raw);
  }
  return cachedKeys;
}

function writeAiKeys(keys: AiKeys): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

/** Devuelve false si el navegador no permite guardar en el dispositivo. */
export function saveAiKey(id: AiProviderId, key: string): boolean {
  return writeAiKeys({ ...readAiKeys(), [id]: key });
}

/** Devuelve false si el navegador no permite guardar en el dispositivo. */
export function removeAiKey(id: AiProviderId): boolean {
  const keys = { ...readAiKeys() };
  delete keys[id];
  return writeAiKeys(keys);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // "storage" avisa de los cambios hechos en otras pestañas.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Claves guardadas, o null mientras se hidrata (el servidor no las conoce). */
export function useAiKeys(): AiKeys | null {
  return useSyncExternalStore<AiKeys | null>(subscribe, readAiKeys, () => null);
}
