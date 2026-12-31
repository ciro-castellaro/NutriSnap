import { APP_TIME_ZONE, getDayKey } from "@/lib/nutrition/dates";
import type { FoodItem, MealType } from "@/types/nutrition";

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

export function formatDayLabel(dateIso: string, now: Date = new Date()): string {
  const date = new Date(dateIso);
  const dayKey = getDayKey(date);

  if (dayKey === getDayKey(now)) return "Hoy";
  if (dayKey === getDayKey(now, -1)) return "Ayer";

  return date.toLocaleDateString("es-AR", {
    timeZone: APP_TIME_ZONE,
    day: "numeric",
    month: "long",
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
