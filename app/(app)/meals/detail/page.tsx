import { Suspense } from "react";
import { MealDetail, MealDetailSkeleton } from "@/components/meals/meal-detail";

export default function MealDetailPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-5">
      <Suspense fallback={<MealDetailSkeleton />}>
        <MealDetail />
      </Suspense>
    </main>
  );
}
