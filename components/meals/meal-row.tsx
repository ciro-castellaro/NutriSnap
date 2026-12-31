import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { formatCalories } from "@/lib/nutrition/calculations";
import { MEAL_TYPE_LABELS, type Meal } from "@/types/nutrition";

const MEAL_EMOJI: Record<Meal["mealType"], string> = {
  breakfast: "🍳",
  lunch: "🍗",
  snack: "🍎",
  dinner: "🍝",
};

function formatTime(dateIso: string): string {
  return new Date(dateIso).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

interface MealRowProps {
  meal: Meal;
  /** Se llama justo antes de ir al detalle. */
  onOpen?: () => void;
}

export function MealRow({ meal, onOpen }: MealRowProps) {
  return (
    <Link
      href={`/meals/detail?id=${meal.id}`}
      onClick={onOpen}
      className="block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="transition-colors active:bg-accent">
        <CardContent className="flex items-center gap-3 py-1">
          <span aria-hidden="true" className="shrink-0 text-2xl">
            {MEAL_EMOJI[meal.mealType]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">
              {MEAL_TYPE_LABELS[meal.mealType]}{" "}
              <time
                dateTime={meal.consumedAt}
                className="ml-1 text-xs font-normal text-muted-foreground tabular-nums"
              >
                {formatTime(meal.consumedAt)}
              </time>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {meal.foods.map((food) => food.name).join(", ")}
            </p>
          </div>
          <span className="max-w-1/2 shrink-0 truncate font-semibold tabular-nums">
            {formatCalories(meal.totalCalories)} kcal
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
