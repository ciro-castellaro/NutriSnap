import { Suspense } from "react";
import { MealDetail, MealDetailSkeleton } from "@/components/meals/meal-detail";

export default function MealDetailPage() {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-6">
      <Suspense fallback={<MealDetailSkeleton />}>
        <MealDetail />
      </Suspense>
    </main>
  );
}
