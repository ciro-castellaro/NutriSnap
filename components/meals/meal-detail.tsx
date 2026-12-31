"use client";

import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LoadError } from "@/components/load-error";
import { MealEditForm } from "@/components/meals/meal-edit-form";
import { Skeleton } from "@/components/ui/skeleton";
import { APP_TIME_ZONE } from "@/lib/nutrition/dates";
import { getMealById } from "@/lib/storage/meals";
import { useStoredData } from "@/lib/storage/use-stored-data";
import { MEAL_TYPE_LABELS, type MealType } from "@/types/nutrition";

export function MealDetailSkeleton() {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-4 w-44" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-20 rounded-xl" />
    </div>
  );
}

export function MealDetail() {
  const id = useSearchParams().get("id") ?? "";
  // La key descarta el estado de la comida anterior si cambia el id.
  return <StoredMeal key={id} id={id} />;
}

function StoredMeal({ id }: { id: string }) {
  const loadMeal = useCallback(() => getMealById(id), [id]);
  const stored = useStoredData(loadMeal);
  const [savedType, setSavedType] = useState<MealType | null>(null);

  if (stored.status === "loading") return <MealDetailSkeleton />;
  if (stored.status === "error") {
    return <LoadError message={stored.message} onRetry={stored.retry} />;
  }

  const meal = stored.data;
  if (!meal) return <LoadError message="No encontramos esa comida." />;

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">{MEAL_TYPE_LABELS[savedType ?? meal.mealType]}</h1>
        <p className="text-sm text-muted-foreground">
          {new Date(meal.consumedAt).toLocaleString("es-AR", {
            timeZone: APP_TIME_ZONE,
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      </div>

      <MealEditForm meal={meal} onSaved={setSavedType} />
    </>
  );
}
