import { CalorieRing } from "@/components/dashboard/calorie-ring";
import { Card, CardContent } from "@/components/ui/card";
import { MacroProgress } from "@/components/nutrition/macro-progress";
import { MACROS } from "@/components/nutrition/macros";
import type { NutritionGoal } from "@/types/nutrition";
import type { NutritionTotals } from "@/lib/nutrition/calculations";

interface TodaySummaryProps {
  goal: NutritionGoal;
  consumed: NutritionTotals;
}

export function TodaySummary({ goal, consumed }: TodaySummaryProps) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-5 py-1">
        <CalorieRing consumed={Math.round(consumed.calories)} goal={goal.calories} />
        <div className="grid grid-cols-3 gap-4">
          {MACROS.map(({ key, label, color }) => (
            <MacroProgress
              key={key}
              label={label}
              color={color}
              current={consumed[key]}
              target={goal[key]}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
