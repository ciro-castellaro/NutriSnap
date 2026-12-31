"use client";

import { BackupNotice } from "@/components/dashboard/backup-notice";
import { MealsTodayList } from "@/components/dashboard/meals-today-list";
import { TodaySummary } from "@/components/dashboard/today-summary";
import { LoadError } from "@/components/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { sumFoodTotals } from "@/lib/nutrition/calculations";
import { getTodayMeals } from "@/lib/storage/meals";
import { getGoal } from "@/lib/storage/nutrition-goals";
import { useStoredData } from "@/lib/storage/use-stored-data";

function loadToday() {
  return Promise.all([getTodayMeals(), getGoal()]);
}

export function TodayView() {
  const today = useStoredData(loadToday, { keepFresh: true });

  if (today.status === "loading") {
    return (
      <div role="status" aria-label="Cargando" className="flex flex-col gap-6">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (today.status === "error") {
    return <LoadError message={today.message} onRetry={today.retry} />;
  }

  const [meals, goal] = today.data;

  return (
    <>
      <TodaySummary goal={goal} consumed={sumFoodTotals(meals.flatMap((meal) => meal.foods))} />
      <MealsTodayList meals={meals} />
      <BackupNotice />
    </>
  );
}
