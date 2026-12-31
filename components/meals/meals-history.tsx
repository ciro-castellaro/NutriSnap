"use client";

import Link from "next/link";
import { LoadError } from "@/components/load-error";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDayLabel } from "@/lib/nutrition/calculations";
import { getDayKey } from "@/lib/nutrition/dates";
import { getMealHistory } from "@/lib/storage/meals";
import { useStoredData } from "@/lib/storage/use-stored-data";
import { MEAL_TYPE_LABELS, type Meal } from "@/types/nutrition";

const MEAL_EMOJI: Record<Meal["mealType"], string> = {
  breakfast: "🍳",
  lunch: "🍗",
  snack: "🍎",
  dinner: "🍝",
};

function groupByDay(meals: Meal[]): Array<[string, Meal[]]> {
  const groups = new Map<string, Meal[]>();
  for (const meal of meals) {
    const key = getDayKey(new Date(meal.consumedAt));
    groups.set(key, [...(groups.get(key) ?? []), meal]);
  }
  return Array.from(groups.entries()).sort(([a], [b]) => b.localeCompare(a));
}

export function MealsHistory() {
  const history = useStoredData(getMealHistory, { keepFresh: true });

  if (history.status === "loading") {
    return (
      <div role="status" aria-label="Cargando" className="flex flex-col gap-3">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (history.status === "error") {
    return <LoadError message={history.message} onRetry={history.retry} />;
  }

  const groups = groupByDay(history.data);

  return (
    <>
      {groups.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Todavía no registraste ninguna comida.
        </p>
      )}

      {groups.map(([dayKey, meals]) => (
        <div key={dayKey} className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            {formatDayLabel(meals[0].consumedAt)}
          </h2>
          <div className="flex flex-col gap-3">
            {meals.map((meal) => (
              <Link key={meal.id} href={`/meals/detail?id=${meal.id}`}>
                <Card className="transition-colors active:bg-accent">
                  <CardContent className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{MEAL_EMOJI[meal.mealType]}</span>
                      <div>
                        <p className="font-medium">{MEAL_TYPE_LABELS[meal.mealType]}</p>
                        <p className="text-xs text-muted-foreground">
                          {meal.foods.length} alimento{meal.foods.length !== 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums">
                      {Math.round(meal.totalCalories)} kcal
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
