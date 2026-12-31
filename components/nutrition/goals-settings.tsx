"use client";

import { LoadError } from "@/components/load-error";
import { GoalsForm } from "@/components/nutrition/goals-form";
import { Skeleton } from "@/components/ui/skeleton";
import { getGoal } from "@/lib/storage/nutrition-goals";
import { useStoredData } from "@/lib/storage/use-stored-data";

export function GoalsSettings() {
  const goal = useStoredData(getGoal);

  if (goal.status === "loading") {
    return (
      <div role="status" aria-label="Cargando" className="flex flex-col gap-4">
        <Skeleton className="h-68 rounded-xl" />
        <Skeleton className="h-14" />
      </div>
    );
  }

  if (goal.status === "error") {
    return <LoadError message={goal.message} onRetry={goal.retry} />;
  }

  return <GoalsForm goal={goal.data} />;
}
