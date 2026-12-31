"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { updateGoalAction } from "@/lib/nutrition/actions";
import type { NutritionGoal } from "@/types/nutrition";

export function GoalsForm({ goal }: { goal: NutritionGoal }) {
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const result = await updateGoalAction(new FormData(event.currentTarget));
    setSaving(false);

    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Objetivos guardados");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Calorías (kcal)</Label>
            <Input type="number" inputMode="decimal" name="calories" defaultValue={goal.calories} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">🥩 Proteínas (g)</Label>
            <Input type="number" inputMode="decimal" name="protein" defaultValue={goal.protein} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">🍚 Carbohidratos (g)</Label>
            <Input type="number" inputMode="decimal" name="carbs" defaultValue={goal.carbs} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">🥑 Grasas (g)</Label>
            <Input type="number" inputMode="decimal" name="fat" defaultValue={goal.fat} />
          </div>
        </CardContent>
      </Card>

      <Button type="submit" size="lg" className="h-14 text-base" disabled={saving}>
        {saving ? "Guardando..." : "Guardar objetivos"}
      </Button>
    </form>
  );
}
