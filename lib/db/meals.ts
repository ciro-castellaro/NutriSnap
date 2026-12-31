import { prisma } from "@/lib/db/prisma";
import { getDayRange } from "@/lib/nutrition/dates";
import type { MealType } from "@/lib/generated/prisma/client";

export interface CreateMealFoodInput {
  name: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  confidence: number;
}

export interface CreateMealInput {
  mealType: MealType;
  imageUrl?: string;
  foods: CreateMealFoodInput[];
}

export async function getTodayMeals(userId: string) {
  const { start, end } = getDayRange(new Date());
  return prisma.meal.findMany({
    where: {
      userId,
      consumedAt: { gte: start, lt: end },
    },
    include: { foods: true },
    orderBy: { consumedAt: "asc" },
  });
}

export async function getMealHistory(userId: string) {
  return prisma.meal.findMany({
    where: { userId },
    include: { foods: true },
    orderBy: { consumedAt: "desc" },
  });
}

export async function getMealById(userId: string, id: string) {
  return prisma.meal.findFirst({
    where: { id, userId },
    include: { foods: true },
  });
}

function sumFoodInputTotals(foods: CreateMealFoodInput[]) {
  return foods.reduce(
    (acc, food) => ({
      calories: acc.calories + food.calories,
      protein: acc.protein + food.protein,
      carbs: acc.carbs + food.carbs,
      fat: acc.fat + food.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

export async function createMeal(userId: string, input: CreateMealInput) {
  const totals = sumFoodInputTotals(input.foods);

  return prisma.meal.create({
    data: {
      userId,
      mealType: input.mealType,
      imageUrl: input.imageUrl,
      totalCalories: totals.calories,
      totalProtein: totals.protein,
      totalCarbs: totals.carbs,
      totalFat: totals.fat,
      foods: { create: input.foods },
    },
    include: { foods: true },
  });
}

export async function updateMeal(
  userId: string,
  mealId: string,
  foods: CreateMealFoodInput[]
) {
  const existing = await prisma.meal.findFirst({ where: { id: mealId, userId } });
  if (!existing) return null;

  const totals = sumFoodInputTotals(foods);

  return prisma.$transaction(async (tx) => {
    await tx.foodItem.deleteMany({ where: { mealId } });
    return tx.meal.update({
      where: { id: mealId },
      data: {
        totalCalories: totals.calories,
        totalProtein: totals.protein,
        totalCarbs: totals.carbs,
        totalFat: totals.fat,
        foods: { create: foods },
      },
      include: { foods: true },
    });
  });
}
