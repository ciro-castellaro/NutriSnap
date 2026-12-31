import type { FoodItem } from "@/types/nutrition";

export type FoodValueField = "grams" | "calories" | "protein" | "carbs" | "fat";

/** Máximos por alimento: alcanzan para cualquier porción real y frenan errores de tipeo. */
export const FOOD_LIMITS: Record<FoodValueField, number> = {
  grams: 5000,
  calories: 20000,
  protein: 5000,
  carbs: 5000,
  fat: 5000,
};

export const MAX_FOOD_NAME_LENGTH = 120;

const FIELDS = Object.keys(FOOD_LIMITS) as FoodValueField[];

function roundValue(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Con un decimal como mucho y coma, como se escribe en español. */
export function formatFoodValue(value: number): string {
  return String(roundValue(value)).replace(".", ",");
}

/** Si el texto puede ser un número positivo a medio escribir ("12,", ",5"). */
export function isFoodValueText(text: string): boolean {
  return /^\d*[.,]?\d*$/.test(text);
}

/** Convierte lo escrito a número, sin pasar de `max`. Devuelve null si no hay ninguno. */
export function parseFoodValue(text: string, max: number): number | null {
  if (!isFoodValueText(text) || !/\d/.test(text)) return null;
  return Math.min(roundValue(Number(text.replace(",", "."))), max);
}

/**
 * Lleva `base` a otra cantidad en gramos. No redondea, y hay que partir siempre
 * de la misma base: así ir y volver entre cantidades no acumula error.
 */
export function scaleFood(base: FoodItem, grams: number): FoodItem {
  // Sin una cantidad de referencia no hay proporción que aplicar.
  if (base.grams <= 0) return { ...base, grams };

  const scale = (field: FoodValueField) =>
    Math.min((base[field] * grams) / base.grams, FOOD_LIMITS[field]);
  return {
    ...base,
    grams,
    calories: scale("calories"),
    protein: scale("protein"),
    carbs: scale("carbs"),
    fat: scale("fat"),
  };
}

/** Deja los valores como se muestran: finitos, dentro de los máximos y redondeados. */
export function normalizeFood<T extends Omit<FoodItem, "id">>(food: T): T {
  const normalized = { ...food };
  for (const field of FIELDS) {
    const value = Number.isFinite(food[field]) ? food[field] : 0;
    normalized[field] = roundValue(Math.min(Math.max(value, 0), FOOD_LIMITS[field]));
  }
  return normalized;
}

export function toMealFoodInput(food: FoodItem): Omit<FoodItem, "id"> {
  const { name, grams, calories, protein, carbs, fat, confidence } = normalizeFood(food);
  return { name, grams, calories, protein, carbs, fat, confidence };
}
