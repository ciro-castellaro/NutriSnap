"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DeleteMealDialog } from "@/components/meals/delete-meal-dialog";
import { MealFoodsEditor } from "@/components/meals/meal-foods-editor";
import { Button } from "@/components/ui/button";
import { updateMealAction } from "@/lib/nutrition/actions";
import { normalizeFood, toMealFoodInput } from "@/lib/nutrition/food-values";
import type { Meal, MealType } from "@/types/nutrition";

interface MealEditFormProps {
  meal: Meal;
  onSaved: (mealType: MealType) => void;
}

export function MealEditForm({ meal, onSaved }: MealEditFormProps) {
  const [foods, setFoods] = useState(() => meal.foods.map(normalizeFood));
  const [mealType, setMealType] = useState(meal.mealType);
  const [saving, setSaving] = useState(false);
  const [saveCount, setSaveCount] = useState(0);

  async function handleSave() {
    setSaving(true);
    try {
      const result = await updateMealAction({
        mealId: meal.id,
        mealType,
        foods: foods.map(toMealFoodInput),
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Comida actualizada");
      setSaveCount((count) => count + 1);
      onSaved(mealType);
    } catch {
      toast.error("No pudimos guardar los cambios. Probá de nuevo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <MealFoodsEditor
        foods={foods}
        mealType={mealType}
        onFoodsChange={setFoods}
        onMealTypeChange={setMealType}
        saveCount={saveCount}
      />

      <Button
        size="lg"
        className="h-14 text-base"
        onClick={handleSave}
        disabled={foods.length === 0 || saving}
      >
        {saving ? "Guardando..." : "Guardar cambios"}
      </Button>

      <DeleteMealDialog mealId={meal.id} />
    </div>
  );
}
