"use client";

import { AddFoodDialog } from "@/components/meals/add-food-dialog";
import { FoodCard } from "@/components/meals/food-card";
import { MacroDot } from "@/components/nutrition/macro-dot";
import { MACROS } from "@/components/nutrition/macros";
import { Card, CardContent } from "@/components/ui/card";
import { sumFiber, sumFoodTotals } from "@/lib/nutrition/calculations";
import { formatFoodValue } from "@/lib/nutrition/food-values";
import { cn } from "@/lib/utils";
import { MEAL_TYPE_LABELS, type FoodItem, type MealType } from "@/types/nutrition";

const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "snack", "dinner"];

interface MealFoodsEditorProps {
  foods: FoodItem[];
  mealType: MealType;
  onFoodsChange: (foods: FoodItem[]) => void;
  onMealTypeChange: (mealType: MealType) => void;
}

/** Tipo de comida, alimentos y total: lo común entre registrar y editar una comida. */
export function MealFoodsEditor({
  foods,
  mealType,
  onFoodsChange,
  onMealTypeChange,
}: MealFoodsEditorProps) {
  const totals = sumFoodTotals(foods);
  const fiber = sumFiber(foods);

  function updateFood(updated: FoodItem) {
    onFoodsChange(foods.map((food) => (food.id === updated.id ? updated : food)));
  }

  function removeFood(id: string) {
    onFoodsChange(foods.filter((food) => food.id !== id));
  }

  return (
    <>
      <div role="group" aria-label="Tipo de comida" className="flex gap-2">
        {MEAL_TYPES.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={mealType === type}
            onClick={() => onMealTypeChange(type)}
            className={cn(
              "h-11 flex-1 rounded-xl border px-1 text-xs font-medium outline-none transition-[color,background-color,border-color,scale] focus-visible:ring-3 focus-visible:ring-ring/60 active:scale-[0.97]",
              mealType === type
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-muted-foreground"
            )}
          >
            {MEAL_TYPE_LABELS[type]}
          </button>
        ))}
      </div>

      {foods.length > 0 ? (
        <div className="flex flex-col gap-3">
          {foods.map((food) => (
            <FoodCard
              key={food.id}
              food={food}
              onChange={updateFood}
              onRemove={() => removeFood(food.id)}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-input px-4 py-8 text-center text-sm text-muted-foreground">
          Agregá al menos un alimento para poder guardar la comida.
        </p>
      )}

      <AddFoodDialog
        highlighted={foods.length === 0}
        onAdd={(food) => onFoodsChange([...foods, food])}
      />

      <Card>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-medium">Total</span>
            <span className="text-xl font-semibold tabular-nums">
              {Math.round(totals.calories).toLocaleString("es-AR")} kcal
            </span>
          </div>
          <dl className="flex justify-between gap-2 border-t pt-3">
            {MACROS.map(({ key, label, color }) => (
              <div key={key}>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MacroDot color={color} />
                  {label}
                </dt>
                <dd className="font-medium tabular-nums">
                  {Math.round(totals[key]).toLocaleString("es-AR")} g
                </dd>
              </div>
            ))}
          </dl>
          <div className="border-t pt-3">
            <dl className="flex items-center justify-between gap-2">
              <dt className="text-xs text-muted-foreground">Fibra</dt>
              <dd className="font-medium tabular-nums">
                {fiber.grams === null ? "Sin dato" : `${formatFoodValue(fiber.grams)} g`}
              </dd>
            </dl>
            {fiber.grams !== null && fiber.unknownCount > 0 && (
              <p className="text-xs text-muted-foreground">
                Total parcial: {fiber.unknownCount}{" "}
                {fiber.unknownCount === 1 ? "alimento" : "alimentos"} sin dato.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
