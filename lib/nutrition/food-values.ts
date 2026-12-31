import type { FoodItem } from "@/types/nutrition";

export type FoodValueField = "grams" | "calories" | "protein" | "carbs" | "fat";

/**
 * Máximos por alimento, para frenar errores de tipeo. Las calorías son las de 5000 g de
 * grasa pura: así ningún alimento real choca con un máximo al cambiar su cantidad.
 */
export const FOOD_LIMITS: Record<FoodValueField, number> = {
  grams: 5000,
  calories: 45000,
  protein: 5000,
  carbs: 5000,
  fat: 5000,
};

export const MAX_FIBER = 5000;

export const MAX_FOOD_NAME_LENGTH = 120;

const FIELDS = Object.keys(FOOD_LIMITS) as FoodValueField[];

function roundValue(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Para mostrar: con un decimal como mucho y coma, como se escribe en español. */
export function formatFoodValue(value: number): string {
  return String(roundValue(value)).replace(".", ",");
}

const PLAIN_NUMBER = /^\d*[.,]?\d*$/;
// El punto agrupa miles ("1.500", "1.500,5"), salvo tras un cero ("0.500"). La coma es
// decimal ("1,125"), salvo que después venga un punto decimal ("1,500.5").
const GROUPED_NUMBER = /^[1-9]\d{0,2}(?:(?:\.\d{3})+(?:,\d*)?|(?:,\d{3})+\.\d*)$/;

// Escribir sobre un "0" deja ceros de más: "01.500" es "1.500", pero "0.500" queda igual.
function stripLeadingZeros(text: string): string {
  return text.replace(/^0+(?=\d)/, "");
}

/** Si el texto puede ser un número positivo a medio escribir ("12,", ",5", "1.500,"). */
export function isFoodValueText(text: string): boolean {
  const number = stripLeadingZeros(text);
  return PLAIN_NUMBER.test(number) || GROUPED_NUMBER.test(number);
}

function toDecimalText(text: string): string {
  if (!GROUPED_NUMBER.test(text)) return text.replace(",", ".");
  // El primer separador es el de miles; el otro, si está, el decimal.
  const thousands = /[.,]/.exec(text)?.[0] ?? ".";
  return text.replaceAll(thousands, "").replace(",", ".");
}

/** Convierte lo escrito a número, sin pasar de `max`. Devuelve null si no hay ninguno. */
export function parseFoodValue(text: string, max: number): number | null {
  if (!isFoodValueText(text) || !/\d/.test(text)) return null;
  return Math.min(Number(toDecimalText(stripLeadingZeros(text))), max);
}

/** Si la cantidad se mostraría como cero. */
export function isZeroQuantity(grams: number): boolean {
  return roundValue(grams) <= 0;
}

/** Lleva `food`, que tiene que tener gramos, a otra cantidad con las mismas proporciones. */
export function scaleFood(food: FoodItem, grams: number): FoodItem {
  const scale = (field: FoodValueField) =>
    Math.min((food[field] * grams) / food.grams, FOOD_LIMITS[field]);
  return {
    ...food,
    grams,
    calories: scale("calories"),
    protein: scale("protein"),
    carbs: scale("carbs"),
    fat: scale("fat"),
    fiber: food.fiber == null ? null : Math.min((food.fiber * grams) / food.grams, MAX_FIBER),
  };
}

// A diferencia del resto, una fibra inválida queda sin dato: un cero sería inventarlo.
function normalizeFiber(fiber: number | null | undefined): number | null {
  if (fiber == null || !Number.isFinite(fiber) || fiber < 0) return null;
  return Math.min(fiber, MAX_FIBER);
}

/** Deja los valores finitos y dentro de los máximos. No redondea: eso es solo al mostrarlos. */
export function normalizeFood<T extends Omit<FoodItem, "id">>(food: T): T {
  const normalized = { ...food, fiber: normalizeFiber(food.fiber) };
  for (const field of FIELDS) {
    const value = Number.isFinite(food[field]) ? food[field] : 0;
    normalized[field] = Math.min(Math.max(value, 0), FOOD_LIMITS[field]);
  }
  return normalized;
}

export function toMealFoodInput(food: FoodItem): Omit<FoodItem, "id"> {
  const { name, grams, calories, protein, carbs, fat, fiber, confidence, origin } =
    normalizeFood(food);
  return {
    name,
    grams,
    calories,
    protein,
    carbs,
    fat,
    fiber,
    confidence,
    ...(origin && { origin }),
  };
}
