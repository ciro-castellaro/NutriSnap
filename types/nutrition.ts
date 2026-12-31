import type { FoodSource } from "@/lib/foods/types";

export type MealType = "breakfast" | "lunch" | "snack" | "dinner";

export interface FoodItem {
  id: string;
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Sin valor si no se conoce, que no es lo mismo que cero. */
  fiber?: number | null;
  confidence: number;
  /** De qué base salió el alimento. No está si se cargó a mano o con una foto. */
  origin?: { source: FoodSource; fdcId: number | null; code?: string };
}

export interface Meal {
  id: string;
  imageUrl?: string;
  mealType: MealType;
  consumedAt: string;
  foods: FoodItem[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

export interface NutritionGoal {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodAnalysisResult {
  foods: Array<Omit<FoodItem, "id">>;
  total: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
}

export const DEFAULT_NUTRITION_GOAL: NutritionGoal = {
  calories: 2200,
  protein: 160,
  carbs: 220,
  fat: 70,
};

export const MEAL_TYPE_LABELS: Record<MealType, string> = {
  breakfast: "Desayuno",
  lunch: "Almuerzo",
  snack: "Merienda",
  dinner: "Cena",
};
