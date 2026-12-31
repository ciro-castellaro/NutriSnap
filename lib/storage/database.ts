// Bases locales del navegador (IndexedDB). Los datos nunca salen del dispositivo.

export const MEALS_STORE = "meals";
export const MEALS_BY_DATE_INDEX = "consumedAt";
export const GOALS_STORE = "nutritionGoals";
export const CUSTOM_FOODS_STORE = "customFoods";

type MealsStoreName = typeof MEALS_STORE | typeof GOALS_STORE;
type StoreName = MealsStoreName | typeof CUSTOM_FOODS_STORE;

interface DatabaseDefinition {
  name: string;
  version: number;
  upgrade: (database: IDBDatabase, oldVersion: number) => void;
}

const UNAVAILABLE_MESSAGE =
  "No pudimos acceder al almacenamiento del dispositivo. Revisá que el navegador no esté en modo privado ni bloquee los datos del sitio.";
const QUOTA_MESSAGE =
  "No queda espacio en el dispositivo para guardar tus datos. Liberá espacio y probá de nuevo.";
const READ_MESSAGE = "No pudimos leer tus datos guardados. Probá de nuevo.";
const WRITE_MESSAGE = "No pudimos guardar los datos en el dispositivo. Probá de nuevo.";

/** Error de almacenamiento con un mensaje listo para mostrarle al usuario. */
export class StorageError extends Error {
  constructor(message: string, cause: unknown) {
    super(message, { cause });
    this.name = "StorageError";
  }
}

function toStorageError(error: unknown, defaultMessage: string): StorageError {
  const isQuotaError = error instanceof DOMException && error.name === "QuotaExceededError";
  return new StorageError(isQuotaError ? QUOTA_MESSAGE : defaultMessage, error);
}

// En cada base, cada versión del esquema agrega su bloque, sin modificar los anteriores.
const MEALS_DATABASE: DatabaseDefinition = {
  name: "nutrisnap",
  version: 1,
  upgrade(database, oldVersion) {
    if (oldVersion < 1) {
      const meals = database.createObjectStore(MEALS_STORE, { keyPath: "id" });
      meals.createIndex(MEALS_BY_DATE_INDEX, "consumedAt");
      database.createObjectStore(GOALS_STORE);
    }
  },
};

// Va aparte para no subir la versión de la base de comidas: una versión anterior de la app,
// que puede seguir guardada para usar sin conexión, ya no podría abrirla.
const FOODS_DATABASE: DatabaseDefinition = {
  name: "nutrisnap-foods",
  version: 1,
  upgrade(database, oldVersion) {
    if (oldVersion < 1) database.createObjectStore(CUSTOM_FOODS_STORE, { keyPath: "id" });
  },
};

async function openDatabase({ name, version, upgrade }: DatabaseDefinition): Promise<IDBDatabase> {
  try {
    return await new Promise((resolve, reject) => {
      const request = indexedDB.open(name, version);
      request.onupgradeneeded = (event) => upgrade(request.result, event.oldVersion);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    throw toStorageError(error, UNAVAILABLE_MESSAGE);
  }
}

export function toPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Corre `operation` en una transacción y resuelve recién cuando quedó confirmada.
 * Abre una conexión por operación: iOS puede cerrar las que quedan abiertas
 * mientras la app está en segundo plano.
 */
export async function withTransaction<T>(
  storeNames: StoreName | MealsStoreName[],
  mode: "readonly" | "readwrite",
  operation: (transaction: IDBTransaction) => Promise<T>
): Promise<T> {
  const database = await openDatabase(
    storeNames === CUSTOM_FOODS_STORE ? FOODS_DATABASE : MEALS_DATABASE
  );
  try {
    const transaction = database.transaction(storeNames, mode);
    const committed = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    const [result] = await Promise.all([operation(transaction), committed]);
    return result;
  } catch (error) {
    throw toStorageError(error, mode === "readonly" ? READ_MESSAGE : WRITE_MESSAGE);
  } finally {
    database.close();
  }
}

/** Igual que `withTransaction`, para operaciones sobre un solo store. */
export async function withStore<T>(
  storeName: StoreName,
  mode: "readonly" | "readwrite",
  operation: (store: IDBObjectStore) => Promise<T>
): Promise<T> {
  return withTransaction(storeName, mode, (transaction) =>
    operation(transaction.objectStore(storeName))
  );
}

let persistenceRequested = false;

/**
 * Pide que el navegador no borre los datos si falta espacio. Es solo un pedido:
 * si lo rechaza o no lo soporta, la app funciona igual.
 */
export async function requestPersistence(): Promise<void> {
  if (persistenceRequested) return;
  persistenceRequested = true;
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // No disponible (por ejemplo, fuera de HTTPS).
  }
}
