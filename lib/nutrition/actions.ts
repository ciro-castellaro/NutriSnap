import { z } from "zod";
import { foodOriginSchema } from "@/lib/foods/schema";
import { FOOD_LIMITS, MAX_FIBER, MAX_FOOD_NAME_LENGTH } from "@/lib/nutrition/food-values";
import { StorageError } from "@/lib/storage/database";
import { createMeal, deleteMeal, updateMeal } from "@/lib/storage/meals";
import { updateGoal } from "@/lib/storage/nutrition-goals";

function toErrorResult(error: unknown): { error: string } {
  if (error instanceof StorageError) return { error: error.message };
  console.error("[storage]", error);
  return { error: "Ocurrió un error inesperado al guardar." };
}

const foodInputSchema = z.object({
  name: z.string().trim().min(1).max(MAX_FOOD_NAME_LENGTH),
  grams: z.number().nonnegative().max(FOOD_LIMITS.grams),
  calories: z.number().nonnegative().max(FOOD_LIMITS.calories),
  protein: z.number().nonnegative().max(FOOD_LIMITS.protein),
  carbs: z.number().nonnegative().max(FOOD_LIMITS.carbs),
  fat: z.number().nonnegative().max(FOOD_LIMITS.fat),
  fiber: z.number().nonnegative().max(MAX_FIBER).nullable().optional(),
  confidence: z.number().min(0).max(1),
  origin: foodOriginSchema.optional(),
});

const mealTypeSchema = z.enum(["breakfast", "lunch", "snack", "dinner"]);

function toInvalidMealResult(error: z.ZodError, prefix: string): { error: string } {
  const nameIsInvalid = error.issues.some((issue) => issue.path.at(-1) === "name");
  return {
    error: nameIsInvalid
      ? `${prefix}: falta el nombre de un alimento.`
      : `${prefix}: revisá los alimentos cargados.`,
  };
}

const saveMealSchema = z.object({
  mealType: mealTypeSchema,
  foods: z.array(foodInputSchema).min(1),
});

export interface SaveMealResult {
  error?: string;
}

export async function saveMealAction(input: unknown): Promise<SaveMealResult> {
  const parsed = saveMealSchema.safeParse(input);
  if (!parsed.success) {
    return toInvalidMealResult(parsed.error, "No pudimos guardar la comida");
  }

  try {
    await createMeal(parsed.data);
    return {};
  } catch (error) {
    return toErrorResult(error);
  }
}

const updateMealSchema = z.object({
  mealId: z.string().trim().min(1),
  mealType: mealTypeSchema.optional(),
  foods: z.array(foodInputSchema).min(1),
});

export async function updateMealAction(input: unknown): Promise<SaveMealResult> {
  const parsed = updateMealSchema.safeParse(input);
  if (!parsed.success) {
    return toInvalidMealResult(parsed.error, "No pudimos guardar los cambios");
  }

  try {
    const { mealId, foods, mealType } = parsed.data;
    const updated = await updateMeal(mealId, foods, mealType);
    return updated ? {} : { error: "No encontramos esa comida." };
  } catch (error) {
    return toErrorResult(error);
  }
}

export async function deleteMealAction(mealId: string): Promise<SaveMealResult> {
  try {
    await deleteMeal(mealId);
    return {};
  } catch (error) {
    if (error instanceof StorageError) return { error: error.message };
    console.error("[storage]", error);
    return { error: "Ocurrió un error inesperado al eliminar la comida." };
  }
}

const goalSchema = z.object({
  calories: z.number().int().positive(),
  protein: z.number().int().nonnegative(),
  carbs: z.number().int().nonnegative(),
  fat: z.number().int().nonnegative(),
});

export interface UpdateGoalResult {
  error?: string;
}

export async function updateGoalAction(formData: FormData): Promise<UpdateGoalResult> {
  const parsed = goalSchema.safeParse({
    calories: Number(formData.get("calories")),
    protein: Number(formData.get("protein")),
    carbs: Number(formData.get("carbs")),
    fat: Number(formData.get("fat")),
  });

  if (!parsed.success) {
    return { error: "Revisá los valores: tienen que ser números válidos." };
  }

  try {
    await updateGoal(parsed.data);
    return {};
  } catch (error) {
    return toErrorResult(error);
  }
}
