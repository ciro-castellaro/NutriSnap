"use client";

import { MealFoodsEditor } from "@/components/meals/meal-foods-editor";
import { Button } from "@/components/ui/button";
import type { FoodItem, MealType } from "@/types/nutrition";

interface ReviewStepProps {
  /** Si los alimentos vienen del análisis de una foto o se cargan a mano. */
  source: "photo" | "manual";
  foods: FoodItem[];
  mealType: MealType;
  onFoodsChange: (foods: FoodItem[]) => void;
  onMealTypeChange: (mealType: MealType) => void;
  onSave: () => void;
  saving: boolean;
}

const COPY: Record<ReviewStepProps["source"], { title: string; description: string }> = {
  photo: {
    title: "Revisá tu comida",
    description:
      "Los valores son estimaciones y pueden variar según los ingredientes, cantidades y preparación.",
  },
  manual: {
    title: "Cargá tu comida",
    description:
      "Agregá cada alimento con su cantidad y sus valores. Suelen estar en la etiqueta del envase.",
  },
};

export function ReviewStep({
  source,
  foods,
  mealType,
  onFoodsChange,
  onMealTypeChange,
  onSave,
  saving,
}: ReviewStepProps) {
  const { title, description } = COPY[source];

  return (
    <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-4">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <MealFoodsEditor
        foods={foods}
        mealType={mealType}
        onFoodsChange={onFoodsChange}
        onMealTypeChange={onMealTypeChange}
      />

      <Button
        size="lg"
        className="h-14 text-base"
        onClick={onSave}
        disabled={foods.length === 0 || saving}
      >
        {saving ? "Guardando..." : "Guardar comida"}
      </Button>
    </div>
  );
}
