// Base local del navegador (IndexedDB). Los datos nunca salen del dispositivo.
const DATABASE_NAME = "nutrisnap";
const DATABASE_VERSION = 1;

export const MEALS_STORE = "meals";
export const MEALS_BY_DATE_INDEX = "consumedAt";
export const GOALS_STORE = "nutritionGoals";

type StoreName = typeof MEALS_STORE | typeof GOALS_STORE;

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

// Cada versión del esquema agrega su bloque, sin modificar los anteriores.
function upgradeSchema(database: IDBDatabase, oldVersion: number) {
  if (oldVersion < 1) {
    const meals = database.createObjectStore(MEALS_STORE, { keyPath: "id" });
    meals.createIndex(MEALS_BY_DATE_INDEX, "consumedAt");
    database.createObjectStore(GOALS_STORE);
  }
}

async function openDatabase(): Promise<IDBDatabase> {
  try {
    return await new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = (event) => upgradeSchema(request.result, event.oldVersion);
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
  storeNames: StoreName | StoreName[],
  mode: "readonly" | "readwrite",
  operation: (transaction: IDBTransaction) => Promise<T>
): Promise<T> {
  const database = await openDatabase();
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
