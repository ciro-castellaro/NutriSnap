import type { CatalogFood } from "@/lib/foods/types";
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

const ALL_STORES = [MEALS_STORE, GOALS_STORE, CUSTOM_FOODS_STORE] as const;

/** Cuánto de una copia es nuevo para el dispositivo. */
export interface BackupAdditions {
  meals: number;
  customFoods: number;
}

/** Todo lo guardado en este momento, listo para exportar. */
export async function createBackup(): Promise<Backup> {
  return withTransaction(ALL_STORES, "readonly", async (transaction) => {
    const [meals, goals, customFoods] = await Promise.all([
      toPromise<Meal[]>(
        transaction.objectStore(MEALS_STORE).index(MEALS_BY_DATE_INDEX).getAll()
      ),
      toPromise<NutritionGoal | undefined>(
        transaction.objectStore(GOALS_STORE).get(CURRENT_GOAL_KEY)
      ),
      toPromise<CatalogFood[]>(transaction.objectStore(CUSTOM_FOODS_STORE).getAll()),
    ]);
    return { exportedAt: new Date().toISOString(), meals, goals: goals ?? null, customFoods };
  });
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
  return withTransaction(ALL_STORES, "readonly", async (transaction) => {
    const [meals, customFoods] = await Promise.all([
      findMissing(transaction.objectStore(MEALS_STORE), backup.meals),
      findMissing(transaction.objectStore(CUSTOM_FOODS_STORE), backup.customFoods),
    ]);
    return { meals: meals.length, customFoods: customFoods.length };
  });
}

/**
 * Suma las comidas y los alimentos que faltan, sin tocar los que ya están, y devuelve
 * cuántos agregó. Va todo en una transacción: si algo falla no queda nada a medias.
 */
export async function importBackup(
  backup: Backup,
  { replaceGoals }: { replaceGoals: boolean }
): Promise<BackupAdditions> {
  const added = await withTransaction(ALL_STORES, "readwrite", async (transaction) => {
    const mealsStore = transaction.objectStore(MEALS_STORE);
    const customFoodsStore = transaction.objectStore(CUSTOM_FOODS_STORE);
    const [newMeals, newCustomFoods] = await Promise.all([
      findMissing(mealsStore, backup.meals),
      findMissing(customFoodsStore, backup.customFoods),
    ]);
    try {
      // No se espera cada pedido: si uno falla, la transacción se cancela sola
      // y conserva el error original (por ejemplo, falta de espacio).
      for (const meal of newMeals) mealsStore.add(meal);
      for (const food of newCustomFoods) customFoodsStore.add(food);
      if (replaceGoals && backup.goals) {
        transaction.objectStore(GOALS_STORE).put(backup.goals, CURRENT_GOAL_KEY);
      }
    } catch (error) {
      transaction.abort();
      throw error;
    }
    return { meals: newMeals.length, customFoods: newCustomFoods.length };
  });
  void requestPersistence();
  return added;
}

export async function hasStoredMeals(): Promise<boolean> {
  const count = await withStore(MEALS_STORE, "readonly", (store) => toPromise(store.count()));
  return count > 0;
}
