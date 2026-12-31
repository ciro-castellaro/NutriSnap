import { z } from "zod";
import { PER_100G_LIMITS } from "@/lib/foods/limits";
import { foodOriginSchema } from "@/lib/foods/schema";
import type { CatalogFood } from "@/lib/foods/types";
import { sumFoodTotals } from "@/lib/nutrition/calculations";
import { MAX_FIBER } from "@/lib/nutrition/food-values";
import type { Meal, NutritionGoal } from "@/types/nutrition";

const APP_ID = "nutrisnap";
/** Subir solo si cambia el formato, y seguir aceptando las versiones anteriores. */
const FORMAT_VERSION = 3;

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_MEALS = 50_000;
const MAX_FOODS_PER_MEAL = 500;
const MAX_CUSTOM_FOODS = 20_000;
const MAX_ALIASES = 50;

const EMPTY_FILE_MESSAGE = "El archivo está vacío. Elegí otra copia.";
const TOO_LARGE_MESSAGE = "El archivo es demasiado grande para ser una copia de NutriSnap.";
const UNREADABLE_MESSAGE = "No pudimos leer el archivo. Probá elegirlo de nuevo.";
const NOT_A_BACKUP_MESSAGE = "Ese archivo no es una copia de datos de NutriSnap.";
const NEWER_VERSION_MESSAGE =
  "La copia se hizo con una versión más nueva de NutriSnap. Actualizá la app y probá de nuevo.";
const DAMAGED_MESSAGE = "La copia está dañada o fue modificada, así que no importamos nada.";

export interface Backup {
  exportedAt: string;
  meals: Meal[];
  /** null si nunca se guardaron objetivos propios. */
  goals: NutritionGoal | null;
  customFoods: CatalogFood[];
}

export function isEmptyBackup({ meals, goals, customFoods }: Backup): boolean {
  return meals.length === 0 && !goals && customFoods.length === 0;
}

/** El archivo elegido no sirve. El mensaje está listo para mostrarle al usuario. */
export class BackupFileError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message, { cause });
    this.name = "BackupFileError";
  }
}

const envelopeSchema = z.object({
  app: z.literal(APP_ID),
  version: z.number().int().positive(),
});

// El historial se ordena comparando texto: solo sirve el formato exacto que
// genera `toISOString`, que además descarta fechas inexistentes.
const isoDateSchema = z.string().max(24).refine((value) => {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
});

// Los ids viajan en la URL del detalle: se limitan a los caracteres que genera la app.
const idSchema = z.string().regex(/^[\w-]{1,64}$/);
const amountSchema = z.number().nonnegative();

const foodNameSchema = z.string().trim().min(1).max(120);

const foodSchema = z.object({
  id: idSchema,
  name: foodNameSchema,
  grams: amountSchema,
  calories: amountSchema,
  protein: amountSchema,
  carbs: amountSchema,
  fat: amountSchema,
  // Las copias de la versión 1 no traen fibra ni origen.
  fiber: amountSchema.max(MAX_FIBER).nullable().optional(),
  confidence: z.number().min(0).max(1),
  origin: foodOriginSchema.optional(),
});

const customFoodSchema = z.object({
  id: idSchema,
  source: z.literal("custom"),
  fdcId: z.null(),
  name: foodNameSchema,
  originalName: z.null(),
  aliases: z.array(z.unknown()).max(MAX_ALIASES).pipe(z.array(foodNameSchema)),
  per100g: z.object({
    calories: amountSchema.max(PER_100G_LIMITS.calories),
    protein: amountSchema.max(PER_100G_LIMITS.protein),
    carbs: amountSchema.max(PER_100G_LIMITS.carbs),
    fat: amountSchema.max(PER_100G_LIMITS.fat),
    fiber: amountSchema.max(PER_100G_LIMITS.fiber).nullable(),
  }),
});

const mealSchema = z.object({
  id: idSchema,
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  consumedAt: isoDateSchema,
  // Primero la cantidad: así un archivo inflado no llega a validarse entero.
  foods: z
    .array(z.unknown())
    .min(1)
    .max(MAX_FOODS_PER_MEAL)
    .pipe(z.array(foodSchema))
    .refine((foods) => hasUniqueIds(foods)),
});

const contentSchema = z.object({
  exportedAt: isoDateSchema,
  meals: z.array(z.unknown()).max(MAX_MEALS),
  goals: z
    .object({
      calories: z.number().int().positive(),
      protein: z.number().int().nonnegative(),
      carbs: z.number().int().nonnegative(),
      fat: z.number().int().nonnegative(),
    })
    .nullable(),
  // Las copias de la versión 1 no los traen.
  customFoods: z.array(z.unknown()).max(MAX_CUSTOM_FOODS).default([]),
});

function hasUniqueIds(items: Array<{ id: string }>): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

function damaged(cause?: unknown): BackupFileError {
  return new BackupFileError(DAMAGED_MESSAGE, cause);
}

function parseMeal(input: unknown): Meal {
  const parsed = mealSchema.safeParse(input);
  if (!parsed.success) throw damaged(parsed.error);

  // Los totales no se toman del archivo: salen siempre de los alimentos.
  const totals = sumFoodTotals(parsed.data.foods);
  if (!Object.values(totals).every(Number.isFinite)) throw damaged();
  return {
    ...parsed.data,
    totalCalories: totals.calories,
    totalProtein: totals.protein,
    totalCarbs: totals.carbs,
    totalFat: totals.fat,
  };
}

function parseCustomFood(input: unknown): CatalogFood {
  const parsed = customFoodSchema.safeParse(input);
  if (!parsed.success) throw damaged(parsed.error);
  return parsed.data;
}

/** Los campos se eligen uno por uno para que nunca se cuele nada más en el archivo. */
export function serializeBackup({ exportedAt, meals, goals, customFoods }: Backup): string {
  return JSON.stringify({
    app: APP_ID,
    version: FORMAT_VERSION,
    exportedAt,
    meals: meals.map(({ id, mealType, consumedAt, foods }) => ({
      id,
      mealType,
      consumedAt,
      foods: foods.map((food) => ({
        id: food.id,
        name: food.name,
        grams: food.grams,
        calories: food.calories,
        protein: food.protein,
        carbs: food.carbs,
        fat: food.fat,
        fiber: food.fiber ?? null,
        confidence: food.confidence,
        origin: food.origin && {
          source: food.origin.source,
          fdcId: food.origin.fdcId,
          code: food.origin.code,
        },
      })),
    })),
    goals: goals && {
      calories: goals.calories,
      protein: goals.protein,
      carbs: goals.carbs,
      fat: goals.fat,
    },
    customFoods: customFoods.map(({ id, source, fdcId, name, originalName, aliases, per100g }) => ({
      id,
      source,
      fdcId,
      name,
      originalName,
      aliases,
      per100g: {
        calories: per100g.calories,
        protein: per100g.protein,
        carbs: per100g.carbs,
        fat: per100g.fat,
        fiber: per100g.fiber,
      },
    })),
  });
}

/** Lee y valida una copia. No es confiable: cualquiera pudo editar el archivo. */
export async function readBackupFile(file: File): Promise<Backup> {
  if (file.size === 0) throw new BackupFileError(EMPTY_FILE_MESSAGE);
  if (file.size > MAX_FILE_BYTES) throw new BackupFileError(TOO_LARGE_MESSAGE);

  let text: string;
  try {
    text = await file.text();
  } catch (error) {
    throw new BackupFileError(UNREADABLE_MESSAGE, error);
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    // Un archivo cortado a la mitad conserva el comienzo que escribe la app.
    const isTruncated = text.startsWith(`{"app":"${APP_ID}"`);
    throw new BackupFileError(isTruncated ? DAMAGED_MESSAGE : NOT_A_BACKUP_MESSAGE, error);
  }

  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) throw new BackupFileError(NOT_A_BACKUP_MESSAGE, envelope.error);
  if (envelope.data.version > FORMAT_VERSION) throw new BackupFileError(NEWER_VERSION_MESSAGE);

  const content = contentSchema.safeParse(raw);
  if (!content.success) throw damaged(content.error);

  // De a una, para cortar en la primera inválida.
  const meals = content.data.meals.map(parseMeal);
  const customFoods = content.data.customFoods.map(parseCustomFood);
  if (!hasUniqueIds(meals) || !hasUniqueIds(customFoods)) throw damaged();
  return { ...content.data, meals, customFoods };
}
