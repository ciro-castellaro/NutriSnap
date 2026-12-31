import { getDayKey, startOfDay } from "@/lib/nutrition/dates";
import type { FoodItem, Meal, MealType } from "@/types/nutrition";

export function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface NutritionTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function sumFoodTotals(foods: FoodItem[]): NutritionTotals {
  return foods.reduce(
    (totals, food) => ({
      calories: totals.calories + food.calories,
      protein: totals.protein + food.protein,
      carbs: totals.carbs + food.carbs,
      fat: totals.fat + food.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export interface FiberTotal {
  /** Suma de los alimentos que la informan. null si ninguno lo hace. */
  grams: number | null;
  /** Cuántos alimentos no la informan. */
  unknownCount: number;
}

/** Va aparte de los demás totales porque puede faltar el dato, y eso no es un cero. */
export function sumFiber(foods: FoodItem[]): FiberTotal {
  const known = foods.flatMap((food) => food.fiber ?? []);
  const unknownCount = foods.length - known.length;
  return {
    grams: known.length === 0 && unknownCount > 0 ? null : known.reduce((a, b) => a + b, 0),
    unknownCount,
  };
}

export function progressPercent(current: number, target: number): number {
  if (target <= 0) return 0;
  return Math.min(100, Math.round((current / target) * 100));
}

export function inferMealType(date: Date = new Date()): MealType {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "snack";
  return "dinner";
}

export interface MealDay {
  key: string;
  meals: Meal[];
  calories: number;
}

/** Agrupa por día sin cambiar el orden de las comidas. */
export function groupMealsByDay(meals: Meal[]): MealDay[] {
  const days = new Map<string, MealDay>();
  for (const meal of meals) {
    const key = getDayKey(new Date(meal.consumedAt));
    let day = days.get(key);
    if (!day) {
      day = { key, meals: [], calories: 0 };
      days.set(key, day);
    }
    day.meals.push(meal);
    day.calories += meal.totalCalories;
  }
  return Array.from(days.values());
}

export interface DailyCalories {
  key: string;
  date: Date;
  /** null si ese día no tiene comidas, que no es lo mismo que cero calorías. */
  calories: number | null;
}

/** Los últimos `count` días hasta hoy, del más viejo al más nuevo. */
export function getLastDaysCalories(
  days: MealDay[],
  count: number,
  now: Date = new Date()
): DailyCalories[] {
  const caloriesByDay = new Map(days.map((day) => [day.key, day.calories]));
  return Array.from({ length: count }, (_, index) => {
    const date = startOfDay(now, index - count + 1);
    const key = getDayKey(date);
    return { key, date, calories: caloriesByDay.get(key) ?? null };
  });
}

/** Calorías enteras y con separador de miles, sin la unidad. */
export function formatCalories(calories: number): string {
  return Math.round(calories).toLocaleString("es-AR");
}

export function formatDayLabel(dateIso: string, now: Date = new Date()): string {
  const date = new Date(dateIso);
  const dayKey = getDayKey(date);

  if (dayKey === getDayKey(now)) return "Hoy";
  if (dayKey === getDayKey(now, -1)) return "Ayer";

  return date.toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function createEmptyFoodItem(): FoodItem {
  return {
    id: generateId(),
    name: "",
    grams: 0,
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    confidence: 1,
  };
}
