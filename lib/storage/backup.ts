import { listCustomFoods } from "@/lib/storage/custom-foods";
import {
  CUSTOM_FOODS_STORE,
  GOALS_STORE,
  MEALS_BY_DATE_INDEX,
  MEALS_STORE,
  requestPersistence,
  toPromise,
  withStore,
  withTransaction,
} from "@/lib/storage/database";
import type { Backup } from "@/lib/storage/backup-file";
import { CURRENT_GOAL_KEY } from "@/lib/storage/nutrition-goals";
import type { Meal, NutritionGoal } from "@/types/nutrition";

/** Cuánto de una copia es nuevo para el dispositivo. */
export interface BackupAdditions {
  meals: number;
  customFoods: number;
}

export interface CreatedBackup {
  backup: Backup;
  /** Si no se pudieron leer los alimentos: la copia sirve igual, pero sin ellos. */
  customFoodsMissing: boolean;
}

/** Todo lo guardado en este momento, listo para exportar. */
export async function createBackup(): Promise<CreatedBackup> {
  const [{ meals, goals }, customFoods] = await Promise.all([
    withTransaction([MEALS_STORE, GOALS_STORE], "readonly", async (transaction) => {
      const [meals, goals] = await Promise.all([
        toPromise<Meal[]>(
          transaction.objectStore(MEALS_STORE).index(MEALS_BY_DATE_INDEX).getAll()
        ),
        toPromise<NutritionGoal | undefined>(
          transaction.objectStore(GOALS_STORE).get(CURRENT_GOAL_KEY)
        ),
      ]);
      return { meals, goals: goals ?? null };
    }),
    listCustomFoods().catch(() => null),
  ]);
  return {
    backup: { exportedAt: new Date().toISOString(), meals, goals, customFoods: customFoods ?? [] },
    customFoodsMissing: customFoods === null,
  };
}

/** Los elementos que todavía no están en `store`, comparando por id. */
async function findMissing<T extends { id: string }>(
  store: IDBObjectStore,
  items: T[]
): Promise<T[]> {
  const existing = new Set(await toPromise(store.getAllKeys()));
  return items.filter((item) => !existing.has(item.id));
}

/** Cuántas comidas y alimentos de la copia todavía no están en el dispositivo. */
export async function countAdditions(backup: Backup): Promise<BackupAdditions> {
  const [meals, customFoods] = await Promise.all([
    withStore(MEALS_STORE, "readonly", (store) => findMissing(store, backup.meals)),
    // Si no se pueden leer se cuentan todos: las comidas se importan igual, y la falla se
    // informa al guardar los alimentos.
    withStore(CUSTOM_FOODS_STORE, "readonly", (store) =>
      findMissing(store, backup.customFoods)
    ).catch(() => backup.customFoods),
  ]);
  return { meals: meals.length, customFoods: customFoods.length };
}

/**
 * Suma los elementos que faltan, sin tocar los que ya están, y devuelve cuántos agregó. No
 * espera cada pedido: si uno falla, la transacción se cancela sola y conserva el error
 * original (por ejemplo, falta de espacio).
 */
async function addMissing<T extends { id: string }>(
  store: IDBObjectStore,
  items: T[]
): Promise<number> {
  const missing = await findMissing(store, items);
  try {
    for (const item of missing) store.add(item);
  } catch (error) {
    store.transaction.abort();
    throw error;
  }
  return missing.length;
}

export interface ImportResult {
  added: BackupAdditions;
  /** Por qué no se guardaron los alimentos, si fallaron después de guardar lo demás. */
  customFoodsError: unknown;
}

/**
 * Suma las comidas y los alimentos que faltan. Son dos bases, así que no hay una sola
 * transacción: primero van las comidas con los objetivos y después los alimentos. Si falla
 * la primera parte no se guarda nada. Si falla la segunda, repetir la importación la completa.
 */
export async function importBackup(
  backup: Backup,
  { replaceGoals }: { replaceGoals: boolean }
): Promise<ImportResult> {
  const meals = await withTransaction(
    [MEALS_STORE, GOALS_STORE],
    "readwrite",
    async (transaction) => {
      if (replaceGoals && backup.goals) {
        transaction.objectStore(GOALS_STORE).put(backup.goals, CURRENT_GOAL_KEY);
      }
      return addMissing(transaction.objectStore(MEALS_STORE), backup.meals);
    }
  );
  void requestPersistence();
  if (backup.customFoods.length === 0) {
    return { added: { meals, customFoods: 0 }, customFoodsError: null };
  }

  try {
    const customFoods = await withStore(CUSTOM_FOODS_STORE, "readwrite", (store) =>
      addMissing(store, backup.customFoods)
    );
    return { added: { meals, customFoods }, customFoodsError: null };
  } catch (error) {
    return { added: { meals, customFoods: 0 }, customFoodsError: error };
  }
}

export async function hasStoredMeals(): Promise<boolean> {
  const count = await withStore(MEALS_STORE, "readonly", (store) => toPromise(store.count()));
  return count > 0;
}
