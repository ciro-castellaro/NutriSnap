import { MealRow } from "@/components/meals/meal-row";
import { Card, CardContent } from "@/components/ui/card";
import type { Meal } from "@/types/nutrition";

interface MealsTodayListProps {
  meals: Meal[];
}

export function MealsTodayList({ meals }: MealsTodayListProps) {
  if (meals.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Todavía no registraste comidas hoy.
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {meals.map((meal) => (
        <li key={meal.id}>
          <MealRow meal={meal} />
        </li>
      ))}
    </ul>
  );
}
