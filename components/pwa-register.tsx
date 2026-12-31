"use client";

import { useEffect } from "react";

const SERVICE_WORKER_URL = "/sw.js";

// En desarrollo, el que haya dejado un build de producción en el mismo puerto
// serviría archivos viejos.
async function removeServiceWorker() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(
    registrations
      .filter(({ active, waiting, installing }) => {
        const worker = active ?? waiting ?? installing;
        return worker && new URL(worker.scriptURL).pathname === SERVICE_WORKER_URL;
      })
      .map((registration) => registration.unregister())
  );
  const names = await caches.keys();
  await Promise.all(
    names.filter((name) => name.startsWith("nutrisnap-")).map((name) => caches.delete(name))
  );
}

export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register(SERVICE_WORKER_URL, { updateViaCache: "none" })
        .catch(() => {});
    } else {
      removeServiceWorker().catch(() => {});
    }
  }, []);

  return null;
}
