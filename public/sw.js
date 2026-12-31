// Deja la app completa disponible sin conexión. Nunca cachea mientras se navega:
// guarda de una sola vez una copia entera de la versión publicada (páginas y
// archivos que usan), así el HTML y los chunks siempre son del mismo build.

// Todas las pantallas de la app. Al agregar una ruta hay que sumarla acá.
const PAGES = ["/", "/meals", "/meals/new", "/meals/detail", "/settings"];
const OFFLINE_URL = "/offline.html";

const CACHE_PREFIX = "nutrisnap-offline-";
const LEGACY_CACHE_PREFIX = "nutrisnap-shell-";

// Con una conexión que no responde conviene abrir la copia antes que esperar.
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener("install", (event) => {
  event.waitUntil(saveCopy());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith(LEGACY_CACHE_PREFIX)).map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Los pedidos a los proveedores de IA (con la foto y la clave) no pasan por acá.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(respondToNavigation(event, normalizePath(url.pathname)));
  } else if (request.headers.get("RSC") === "1") {
    event.respondWith(respondToRouter(request, normalizePath(url.pathname)));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(respondToAsset(request));
  }
});

async function respondToNavigation(event, path) {
  const network = fetch(event.request);

  // Sigue aunque ya se haya respondido con la copia: con una conexión lenta
  // también hay que enterarse de que se publicó una versión nueva.
  const copy = network.then((response) => (isCacheable(response) ? response.clone() : null));
  event.waitUntil(copy.then((response) => response && refreshCopy(path, response)).catch(() => {}));

  const response = await settleInTime(network);
  if (response) return response;

  const cached = await matchCopy(path);
  if (cached) return cached;

  try {
    return await network;
  } catch {
    return (await matchCopy(OFFLINE_URL)) ?? Response.error();
  }
}

// Navegación interna de Next: pide el contenido de la página (RSC), no el HTML.
async function respondToRouter(request, path) {
  const network = fetch(request);
  const response = await settleInTime(network);
  if (response) return response;

  // Los prefetch piden un fragmento de la página. Si fallan, al tocar el link Next
  // pide la página entera, que es lo que está guardado.
  if (request.headers.has("Next-Router-Prefetch")) return Response.error();

  return (await matchCopy(routerKey(path))) ?? network;
}

// El nombre incluye un hash del contenido: si está guardado, es el correcto. Se
// busca en todas las copias por las pestañas que siguen abiertas con la anterior.
async function respondToAsset(request) {
  const cached = await caches.match(request, { ignoreSearch: true, ignoreVary: true });
  return cached ?? fetch(request);
}

/** Respuesta de la red, o null si falla, da error del servidor o tarda demasiado. */
async function settleInTime(network) {
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS);
  });
  try {
    const response = await Promise.race([network, timeout]);
    return response && response.status < 500 ? response : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, "") || "/";
}

function routerKey(path) {
  return `${path}?_rsc`;
}

function isCacheable(response) {
  return response.ok && response.type === "basic" && !response.redirected;
}

/** Nombre de la copia vigente: la última que terminó de guardarse. */
async function currentCopy() {
  const names = (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX));
  for (const name of names.reverse()) {
    const cache = await caches.open(name);
    // La página sin conexión se guarda al final: si está, la copia está completa.
    if (await cache.match(OFFLINE_URL)) return name;
  }
  return null;
}

async function matchCopy(key) {
  const name = await currentCopy();
  if (!name) return null;

  const cache = await caches.open(name);
  const response = await cache.match(key, { ignoreVary: true });
  if (!response) return null;

  // Una respuesta nueva toma la URL del pedido (con su ?id=...) y no la guardada.
  // Conserva los headers, incluidos los de seguridad.
  return new Response(response.body, { status: response.status, headers: response.headers });
}

/** Guarda una copia nueva si la página que llegó no es la que está guardada. */
async function refreshCopy(path, response) {
  if (!PAGES.includes(path)) return;
  const [latest, cached] = await Promise.all([response.text(), matchCopy(path)]);
  if (cached && (await cached.text()) === latest) return;
  await saveCopy();
}

let saving = null;

function saveCopy() {
  saving ??= downloadCopy().finally(() => {
    saving = null;
  });
  return saving;
}

async function downloadCopy() {
  const previous = await currentCopy();

  // Se descarga todo antes de guardar: si algo falla queda la copia anterior.
  const entries = (await Promise.all(PAGES.map(downloadPage))).flat();
  const assets = new Set();
  for (const { html } of entries) {
    for (const [asset] of html?.matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []) assets.add(asset);
  }
  entries.push(...(await Promise.all([...assets].map((asset) => download(asset)))));
  const offline = await download(OFFLINE_URL, { cache: "no-store" });

  const name = `${CACHE_PREFIX}${Date.now()}`;
  const cache = await caches.open(name);
  try {
    await Promise.all(entries.map(({ key, response }) => cache.put(key, response)));
    await cache.put(offline.key, offline.response);
  } catch (error) {
    await caches.delete(name);
    throw error;
  }

  const names = await caches.keys();
  await Promise.all(
    names
      .filter((other) => other.startsWith(CACHE_PREFIX) && other !== name && other !== previous)
      .map((other) => caches.delete(other))
  );
}

async function downloadPage(path) {
  const page = await download(path, { cache: "no-store" });
  const entries = [{ ...page, html: await page.response.clone().text() }];
  try {
    const key = routerKey(path);
    const router = await download(key, { cache: "no-store", headers: { RSC: "1" } });
    if (router.response.headers.get("Content-Type")?.startsWith("text/x-component")) entries.push(router);
  } catch {
    // Sin esta parte la app funciona igual: Next recarga la página al navegar.
  }
  return entries;
}

async function download(key, options) {
  const response = await fetch(key, options);
  if (!isCacheable(response)) throw new Error(`No se pudo guardar ${key}`);
  return { key, response };
}
