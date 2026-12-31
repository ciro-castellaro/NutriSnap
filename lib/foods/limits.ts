import type { FoodNutrients } from "@/lib/foods/types";

/**
 * Máximos por cada 100 g. La grasa pura ronda las 900 kcal: el margen es para las
 * fuentes que la redondean hacia arriba.
 */
export const PER_100G_LIMITS: Record<keyof FoodNutrients, number> = {
  calories: 1000,
  protein: 100,
  carbs: 100,
  fat: 100,
  fiber: 100,
};
