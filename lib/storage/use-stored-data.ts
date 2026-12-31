"use client";

import { useEffect, useState } from "react";
import { getDayKey } from "@/lib/nutrition/dates";

const DAY_CHECK_INTERVAL_MS = 30_000;

export type StoredData<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

interface UseStoredDataOptions {
  /** Vuelve a leer cuando la app pasa a primer plano o cambia el día. */
  keepFresh?: boolean;
}

/** Lee datos del dispositivo. `load` tiene que ser una referencia estable. */
export function useStoredData<T>(
  load: () => Promise<T>,
  { keepFresh = false }: UseStoredDataOptions = {}
): StoredData<T> {
  const [state, setState] = useState<StoredData<T>>({ status: "loading" });

  useEffect(() => {
    // Solo cuenta la última lectura: una anterior que termine tarde se ignora.
    let latestRead = 0;
    let loadedDay = "";

    async function refresh() {
      const read = ++latestRead;
      loadedDay = getDayKey(new Date());
      let next: StoredData<T>;
      try {
        next = { status: "ready", data: await load() };
      } catch (error) {
        next = {
          status: "error",
          message: error instanceof Error ? error.message : "No pudimos leer tus datos.",
        };
      }
      if (read === latestRead) setState(next);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") void refresh();
    }

    void refresh();

    let dayCheck: ReturnType<typeof setInterval> | undefined;
    if (keepFresh) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
      dayCheck = setInterval(() => {
        if (getDayKey(new Date()) !== loadedDay) void refresh();
      }, DAY_CHECK_INTERVAL_MS);
    }

    return () => {
      latestRead++;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearInterval(dayCheck);
    };
  }, [load, keepFresh]);

  return state;
}
