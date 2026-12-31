import { z } from "zod";
import { StorageError } from "@/lib/storage/database";
import { createMeal, updateMeal } from "@/lib/storage/meals";
import { updateGoal } from "@/lib/storage/nutrition-goals";

function toErrorResult(error: unknown): { error: string } {
  if (error instanceof StorageError) return { error: error.message };
  console.error("[storage]", error);
  return { error: "Ocurrió un error inesperado al guardar." };
}

const foodInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  grams: z.number().nonnegative(),
  calories: z.number().nonnegative(),
  protein: z.number().nonnegative(),
  carbs: z.number().nonnegative(),
  fat: z.number().nonnegative(),
  confidence: z.number().min(0).max(1),
});

const saveMealSchema = z.object({
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  foods: z.array(foodInputSchema).min(1),
});

export interface SaveMealResult {
  error?: string;
}

export async function saveMealAction(input: unknown): Promise<SaveMealResult> {
  const parsed = saveMealSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "No pudimos guardar la comida: revisá los alimentos cargados." };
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
  foods: z.array(foodInputSchema).min(1),
});

export async function updateMealAction(input: unknown): Promise<SaveMealResult> {
  const parsed = updateMealSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "No pudimos guardar los cambios: revisá los alimentos cargados." };
  }

  try {
    const updated = await updateMeal(parsed.data.mealId, parsed.data.foods);
    return updated ? {} : { error: "No encontramos esa comida." };
  } catch (error) {
    return toErrorResult(error);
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
