"use client";

import { useEffect, useState } from "react";
import { getDayKey } from "@/lib/nutrition/dates";

const DAY_CHECK_INTERVAL_MS = 30_000;

export type StoredData<T> =
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string; retry: () => void };

interface UseStoredDataOptions {
  /**
   * Vuelve a leer cuando la app pasa a primer plano o cambia el día. Si falla,
   * se siguen mostrando los datos ya leídos, salvo que sean de otro día.
   */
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
    let lastReadDay = "";
    let shownDataDay: string | null = null;

    async function refresh() {
      const read = ++latestRead;
      const day = getDayKey(new Date());
      lastReadDay = day;
      try {
        const data = await load();
        if (read !== latestRead) return;
        shownDataDay = day;
        setState({ status: "ready", data });
      } catch (error) {
        if (read !== latestRead || shownDataDay === getDayKey(new Date())) return;
        shownDataDay = null;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "No pudimos leer tus datos.",
          retry,
        });
      }
    }

    function retry() {
      setState({ status: "loading" });
      void refresh();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") void refresh();
    }

    void refresh();

    let dayCheck: ReturnType<typeof setInterval> | undefined;
    if (keepFresh) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
      dayCheck = setInterval(() => {
        if (getDayKey(new Date()) !== lastReadDay) void refresh();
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
