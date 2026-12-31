import {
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

/** Todo lo guardado en este momento, listo para exportar. */
export async function createBackup(): Promise<Backup> {
  return withTransaction([MEALS_STORE, GOALS_STORE], "readonly", async (transaction) => {
    const [meals, goals] = await Promise.all([
      toPromise<Meal[]>(
        transaction.objectStore(MEALS_STORE).index(MEALS_BY_DATE_INDEX).getAll()
      ),
      toPromise<NutritionGoal | undefined>(
        transaction.objectStore(GOALS_STORE).get(CURRENT_GOAL_KEY)
      ),
    ]);
    return { exportedAt: new Date().toISOString(), meals, goals: goals ?? null };
  });
}

/** Cuántas comidas de la copia todavía no están en el dispositivo. */
export async function countNewMeals(backup: Backup): Promise<number> {
  const existingIds = await withStore(MEALS_STORE, "readonly", (store) =>
    toPromise(store.getAllKeys())
  );
  const existing = new Set(existingIds);
  return backup.meals.filter((meal) => !existing.has(meal.id)).length;
}

/**
 * Suma las comidas que faltan, sin tocar las que ya están, y devuelve cuántas
 * agregó. Va todo en una transacción: si algo falla no queda nada a medias.
 */
export async function importBackup(
  backup: Backup,
  { replaceGoals }: { replaceGoals: boolean }
): Promise<number> {
  const added = await withTransaction(
    [MEALS_STORE, GOALS_STORE],
    "readwrite",
    async (transaction) => {
      const mealsStore = transaction.objectStore(MEALS_STORE);
      const existing = new Set(await toPromise(mealsStore.getAllKeys()));
      const newMeals = backup.meals.filter((meal) => !existing.has(meal.id));
      try {
        // No se espera cada pedido: si uno falla, la transacción se cancela sola
        // y conserva el error original (por ejemplo, falta de espacio).
        for (const meal of newMeals) mealsStore.add(meal);
        if (replaceGoals && backup.goals) {
          transaction.objectStore(GOALS_STORE).put(backup.goals, CURRENT_GOAL_KEY);
        }
      } catch (error) {
        transaction.abort();
        throw error;
      }
      return newMeals.length;
    }
  );
  void requestPersistence();
  return added;
}

export async function hasStoredMeals(): Promise<boolean> {
  const count = await withStore(MEALS_STORE, "readonly", (store) => toPromise(store.count()));
  return count > 0;
}
