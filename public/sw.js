// Deja la app completa disponible sin conexión. Nunca cachea mientras se navega:
// guarda de una sola vez una copia entera de la versión publicada (páginas y
// archivos que usan), así el HTML y los chunks siempre son del mismo build.

// Todas las pantallas de la app. Al agregar una ruta hay que sumarla acá.
const PAGES = ["/", "/meals", "/meals/new", "/meals/detail", "/settings"];
const OFFLINE_URL = "/offline.html";
// La base de alimentos. Lo actualiza scripts/foods/build.mjs: el nombre lleva un hash del
// contenido, así que solo se descarga cuando cambian los datos.
const FOODS_URL = "/foods/catalog-8ed373e98426.json";

const SAVE_FOODS = "save-foods";

const CACHE_PREFIX = "nutrisnap-offline-";
const FALLBACK_CACHE = "nutrisnap-fallback";
const FOODS_CACHE = "nutrisnap-foods";
const LEGACY_CACHE_PREFIX = "nutrisnap-shell-";

// Con una conexión que no responde conviene abrir la copia antes que esperar.
const NETWORK_TIMEOUT_MS = 3000;
// Que una descarga colgada no frene la instalación ni las copias siguientes.
const DOWNLOAD_TIMEOUT_MS = 60_000;
// Pasado este tiempo, una copia sin terminar quedó abandonada.
const ABANDONED_COPY_MS = 10 * 60_000;

self.addEventListener("install", (event) => {
  // Solo la página de "sin conexión" es indispensable. Si la copia de la app no se
  // puede guardar ahora, se vuelve a intentar al abrir una página.
  event.waitUntil(saveFallback().then(() => saveCopy().catch(() => {})));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      // En un evento aparte: esperar acá la descarga frenaría los pedidos de las páginas.
      self.registration.active?.postMessage(SAVE_FOODS);
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name.startsWith(LEGACY_CACHE_PREFIX)).map((name) => caches.delete(name))
      );
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data === SAVE_FOODS) event.waitUntil(saveFoods().catch(() => {}));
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
  } else if (url.pathname.startsWith("/foods/")) {
    event.respondWith(respondToFoods(event));
  }
});

async function respondToNavigation(event, path) {
  const network = fetchPage(event.request, path);

  // Sigue aunque ya se haya respondido con la copia: con una conexión lenta
  // también hay que enterarse de que se publicó una versión nueva.
  const copy = network.then((response) => (response.ok ? response.clone() : null));
  event.waitUntil(copy.then((response) => response && refreshCopy(path, response)).catch(() => {}));
  // Por si no se pudo guardar al activarse. Si ya está, no descarga nada.
  event.waitUntil(saveFoods().catch(() => {}));

  const response = await settleInTime(network);
  if (response) return response;

  const cached = await matchCopy(path);
  if (cached) return cached;

  try {
    return await network;
  } catch {
    return (
      (await matchCopy(OFFLINE_URL)) ??
      (await matchCache(OFFLINE_URL, { cacheName: FALLBACK_CACHE })) ??
      Response.error()
    );
  }
}

// Navegación interna de Next: pide el contenido de la página (RSC), no el HTML.
async function respondToRouter(request, path) {
  // Nadie está esperando un prefetch: aunque tarde, sirve.
  const isPrefetch = request.headers.has("Next-Router-Prefetch");
  const network = isPrefetch ? fetch(request) : fetchPage(request, path);
  const response = isPrefetch ? await network.catch(() => null) : await settleInTime(network);
  if (response) return response;

  // Este prefetch pide un fragmento, que no está guardado. Si falla, al tocar el link
  // Next pide la página entera, que sí está.
  if (request.headers.has("Next-Router-Segment-Prefetch")) return network;

  return (await matchCopy(routerKey(path))) ?? network;
}

// El nombre incluye un hash del contenido: si está guardado, es el correcto. Se
// busca en todas las copias por las pestañas que siguen abiertas con la anterior.
async function respondToAsset(request) {
  return (await matchCache(request, { ignoreSearch: true })) ?? fetch(request);
}

// Una página de otra versión puede pedir una base que no está guardada: sin conexión, o si no
// llega a tiempo, sirve la más nueva que haya. La página controla el formato al leerla.
async function respondToFoods(event) {
  const { request } = event;
  const cached = await matchCache(request, { cacheName: FOODS_CACHE });
  if (cached) return cached;

  const latest = await matchLatestFoods();
  // Sin ninguna guardada hay que esperar la descarga, tarde lo que tarde.
  if (!latest) return fetch(request);

  // Hasta tener el archivo entero: la descarga también se puede colgar a la mitad.
  const network = fetch(request).then(async (response) => {
    if (!response.ok) return response;
    return new Response(await response.arrayBuffer(), { status: response.status, headers: response.headers });
  });
  const response = await settleInTime(network);
  return response?.ok || response?.status === 304 ? response : latest;
}

async function matchLatestFoods() {
  try {
    const cache = await caches.open(FOODS_CACHE);
    const key = (await cache.keys()).at(-1);
    return key && (await cache.match(key, { ignoreVary: true }));
  } catch {
    return undefined;
  }
}

/** Descarga la base de alimentos si no está guardada. Conserva también la anterior. */
function saveFoods() {
  const save = async () => {
    const cache = await caches.open(FOODS_CACHE);
    if (await cache.match(FOODS_URL, { ignoreVary: true })) return;
    const { response } = await download(FOODS_URL);
    // `put` termina cuando llegó todo el archivo: si se corta, no queda nada guardado.
    await cache.put(FOODS_URL, response);
    // En orden de llegada: la anterior la pueden pedir pestañas que siguen abiertas.
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, -2).map((key) => cache.delete(key)));
  };
  return self.navigator.locks ? self.navigator.locks.request("nutrisnap-foods", save) : save();
}

/**
 * Pide una página y, si es de la app, espera a tenerla entera: una conexión que se
 * corta o se cuelga a mitad de la descarga también tiene que terminar en la copia.
 */
async function fetchPage(request, path) {
  const response = await fetch(request);
  if (!PAGES.includes(path) || !isCacheable(response)) return response;
  return new Response(await response.arrayBuffer(), {
    status: response.status,
    headers: response.headers,
  });
}

/** Si el almacenamiento falla es como no tener nada guardado: la app sigue por la red. */
async function matchCache(key, options) {
  try {
    return await caches.match(key, { ignoreVary: true, ...options });
  } catch {
    return undefined;
  }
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

/** Copias de la más vieja a la más nueva, separadas según si terminaron de guardarse. */
async function listCopies() {
  const complete = [];
  const incomplete = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith(CACHE_PREFIX)) continue;
    // La página sin conexión se guarda al final: si está, la copia está completa.
    // Acá un error de lectura no se ignora: haría pasar una copia sana por incompleta.
    const isComplete = await caches.match(OFFLINE_URL, { cacheName: name, ignoreVary: true });
    (isComplete ? complete : incomplete).push(name);
  }
  return { complete, incomplete };
}

async function matchCopy(key) {
  const copies = await listCopies().catch(() => null);
  const cacheName = copies?.complete.at(-1);
  if (!cacheName) return null;

  const response = await matchCache(key, { cacheName });
  if (!response) return null;

  // Una respuesta nueva toma la URL del pedido (con su ?id=...) y no la guardada.
  // Conserva los headers, incluidos los de seguridad.
  return new Response(response.body, { status: response.status, headers: response.headers });
}

/** Guarda una copia nueva si la página que llegó no es la que está guardada. */
async function refreshCopy(path, response) {
  if (!PAGES.includes(path)) return;
  const latest = await response.text();
  await saveCopy(async () => !(await isSaved(path, latest)));
}

async function isSaved(path, html) {
  const cached = await matchCopy(path);
  return cached !== null && (await cached.text().catch(() => null)) === html;
}

// Al actualizarse conviven dos service workers (el activo y el que se instala): el
// lock evita que guarden a la vez. La condición se evalúa con el lock tomado, por si
// el otro acaba de guardar esa misma versión.
function saveCopy(isNeeded = async () => true) {
  const save = async () => {
    if (await isNeeded()) await downloadCopy();
  };
  return self.navigator.locks ? self.navigator.locks.request("nutrisnap-offline-copy", save) : save();
}

async function saveFallback() {
  const { response } = await download(OFFLINE_URL, { cache: "no-store" });
  const cache = await caches.open(FALLBACK_CACHE);
  await cache.put(OFFLINE_URL, response);
}

async function downloadCopy() {
  // Se descarga todo antes de guardar: si algo falla queda la copia anterior.
  const pages = await Promise.all(PAGES.map(downloadPage));

  // Guardar dos veces la misma versión borraría la anterior, que pueden estar usando
  // pestañas abiertas.
  const saved = await Promise.all(pages.map(([{ key, html }]) => isSaved(key, html)));
  if (saved.every(Boolean)) return;

  const entries = pages.flat();
  const assets = new Set();
  for (const { html } of entries) {
    for (const [asset] of html?.matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []) assets.add(asset);
  }
  entries.push(...(await Promise.all([...assets].map((asset) => download(asset)))));
  const offline = await download(OFFLINE_URL, { cache: "no-store" });

  const name = `${CACHE_PREFIX}${Date.now()}-${crypto.randomUUID()}`;
  const cache = await caches.open(name);
  try {
    await Promise.all(entries.map(({ key, response }) => cache.put(key, response)));
    await cache.put(offline.key, offline.response);
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
  await deleteOldCopies();
}

// Conserva la copia vigente y la anterior. Donde no hay locks, otro worker puede estar
// escribiendo la suya: una incompleta se borra solo si es vieja.
async function deleteOldCopies() {
  const { complete, incomplete } = await listCopies();
  const abandoned = incomplete.filter((name) => {
    const createdAt = parseInt(name.slice(CACHE_PREFIX.length), 10);
    return Date.now() - createdAt > ABANDONED_COPY_MS;
  });
  await Promise.all(
    [...complete.slice(0, -2), ...abandoned].map((name) => caches.delete(name))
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
  const response = await fetch(key, {
    ...options,
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });
  if (!isCacheable(response)) throw new Error(`No se pudo guardar ${key}`);
  return { key, response };
}
