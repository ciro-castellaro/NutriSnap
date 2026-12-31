"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { MacroDot } from "@/components/nutrition/macro-dot";
import { MACROS } from "@/components/nutrition/macros";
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
          <GoalField name="calories" label="Calorías (kcal)" value={goal.calories} />
          {MACROS.map(({ key, label, color }) => (
            <GoalField
              key={key}
              name={key}
              label={
                <>
                  <MacroDot color={color} />
                  {label} (g)
                </>
              }
              value={goal[key]}
            />
          ))}
        </CardContent>
      </Card>

      <Button type="submit" size="lg" disabled={saving}>
        {saving ? "Guardando..." : "Guardar objetivos"}
      </Button>
    </form>
  );
}

interface GoalFieldProps {
  name: keyof NutritionGoal;
  label: React.ReactNode;
  value: number;
}

function GoalField({ name, label, value }: GoalFieldProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="number" inputMode="decimal" name={name} defaultValue={value} />
    </div>
  );
}
