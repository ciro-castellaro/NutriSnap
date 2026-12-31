import { generateId, sumFoodTotals } from "@/lib/nutrition/calculations";
import { getDayRange } from "@/lib/nutrition/dates";
import {
  MEALS_BY_DATE_INDEX,
  MEALS_STORE,
  requestPersistence,
  toPromise,
  withStore,
} from "@/lib/storage/database";
import type { FoodItem, Meal, MealType } from "@/types/nutrition";

export type MealFoodInput = Omit<FoodItem, "id">;

export interface CreateMealInput {
  mealType: MealType;
  foods: MealFoodInput[];
}

function withFoods(meal: Pick<Meal, "id" | "mealType" | "consumedAt">, inputs: MealFoodInput[]): Meal {
  const foods = inputs.map((food) => ({ ...food, id: generateId() }));
  const totals = sumFoodTotals(foods);
  return {
    ...meal,
    foods,
    totalCalories: totals.calories,
    totalProtein: totals.protein,
    totalCarbs: totals.carbs,
    totalFat: totals.fat,
  };
}

/** Comidas de hoy, de la más vieja a la más nueva. */
export async function getTodayMeals(): Promise<Meal[]> {
  const { start, end } = getDayRange(new Date());
  // `consumedAt` es ISO en UTC, así que el orden de texto es el cronológico.
  const range = IDBKeyRange.bound(start.toISOString(), end.toISOString(), false, true);
  return withStore(MEALS_STORE, "readonly", (store) =>
    toPromise<Meal[]>(store.index(MEALS_BY_DATE_INDEX).getAll(range))
  );
}

/** Todas las comidas, de la más nueva a la más vieja. */
export async function getMealHistory(): Promise<Meal[]> {
  const meals = await withStore(MEALS_STORE, "readonly", (store) =>
    toPromise<Meal[]>(store.index(MEALS_BY_DATE_INDEX).getAll())
  );
  return meals.reverse();
}

export async function getMealById(id: string): Promise<Meal | null> {
  const meal = await withStore(MEALS_STORE, "readonly", (store) =>
    toPromise<Meal | undefined>(store.get(id))
  );
  return meal ?? null;
}

export async function createMeal({ mealType, foods }: CreateMealInput): Promise<Meal> {
  const meal = withFoods(
    { id: generateId(), mealType, consumedAt: new Date().toISOString() },
    foods
  );
  await withStore(MEALS_STORE, "readwrite", (store) => toPromise(store.add(meal)));
  void requestPersistence();
  return meal;
}

/**
 * Reemplaza los alimentos de una comida y, si se indica, su tipo.
 * Devuelve null si la comida no existe.
 */
export async function updateMeal(
  id: string,
  foods: MealFoodInput[],
  mealType?: MealType
): Promise<Meal | null> {
  return withStore(MEALS_STORE, "readwrite", async (store) => {
    const existing = await toPromise<Meal | undefined>(store.get(id));
    if (!existing) return null;

    const updated = withFoods({ ...existing, mealType: mealType ?? existing.mealType }, foods);
    await toPromise(store.put(updated));
    return updated;
  });
}

/** Borra una comida. Si ya no existe, no hace nada. */
export async function deleteMeal(id: string): Promise<void> {
  await withStore(MEALS_STORE, "readwrite", (store) => toPromise(store.delete(id)));
}
