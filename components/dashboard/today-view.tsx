"use client";

import { BackupNotice } from "@/components/dashboard/backup-notice";
import { MealsTodayList } from "@/components/dashboard/meals-today-list";
import { NoMealsToday } from "@/components/dashboard/no-meals-today";
import { RegisterMealButton } from "@/components/dashboard/register-meal-button";
import { TodaySummary } from "@/components/dashboard/today-summary";
import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useAiKeys } from "@/lib/ai/keys";
import { sumFoodTotals } from "@/lib/nutrition/calculations";
import { formatFullDate } from "@/lib/nutrition/dates";
import { getTodayMeals } from "@/lib/storage/meals";
import { getGoal } from "@/lib/storage/nutrition-goals";
import { useStoredData } from "@/lib/storage/use-stored-data";

function loadToday() {
  return Promise.all([getTodayMeals(), getGoal()]);
}

export function TodayView() {
  const today = useStoredData(loadToday, { keepFresh: true });
  const keys = useAiKeys();

  if (today.status === "loading") {
    return (
      <div role="status" aria-label="Cargando" className="flex flex-col gap-4">
        <Skeleton className="h-8 w-full max-w-64" />
        <Skeleton className="h-86 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (today.status === "error") {
    return (
      <>
        <LoadError message={today.message} onRetry={today.retry} />
        <RegisterMealButton />
      </>
    );
  }

  const [meals, goal] = today.data;
  const hasKey = keys !== null && Object.keys(keys).length > 0;

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="text-2xl font-semibold tracking-tight">Hoy</h1>
        <p className="text-sm text-muted-foreground">{formatFullDate(new Date())}</p>
      </div>
      <TodaySummary goal={goal} consumed={sumFoodTotals(meals.flatMap((meal) => meal.foods))} />
      {meals.length > 0 ? <MealsTodayList meals={meals} /> : <NoMealsToday hasKey={hasKey} />}
      <BackupNotice />
      {/* Sin comidas ni clave, las dos formas de empezar ya están en NoMealsToday. */}
      {(meals.length > 0 || hasKey) && <RegisterMealButton />}
    </>
  );
}
