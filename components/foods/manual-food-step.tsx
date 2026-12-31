"use client";

import { useId, useState } from "react";
import { NumberField } from "@/components/meals/number-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { generateId } from "@/lib/nutrition/calculations";
import {
  FOOD_LIMITS,
  MAX_FOOD_NAME_LENGTH,
  type FoodValueField,
} from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

interface ManualFoodStepProps {
  initialName: string;
  onAdd: (food: FoodItem) => void;
  onBack: () => void;
}

/** Carga libre: los totales de lo que se comió, sin pasar por los valores por 100 g. */
export function ManualFoodStep({ initialName, onAdd, onBack }: ManualFoodStepProps) {
  const nameId = useId();
  const errorId = useId();
  const [name, setName] = useState(initialName);
  const [values, setValues] = useState<Record<FoodValueField, number | null>>({
    grams: null,
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
  });
  const [nameMissing, setNameMissing] = useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    // Desde un diálogo, el envío también le llegaría al formulario que lo contiene.
    event.stopPropagation();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameMissing(true);
      document.getElementById(nameId)?.focus();
      return;
    }

    onAdd({
      id: generateId(),
      name: trimmedName,
      grams: values.grams ?? 0,
      calories: values.calories ?? 0,
      protein: values.protein ?? 0,
      carbs: values.carbs ?? 0,
      fat: values.fat ?? 0,
      confidence: 1,
    });
  }

  function valueFieldProps(field: FoodValueField) {
    return {
      value: values[field],
      max: FOOD_LIMITS[field],
      onChange: (value: number | null) => setValues((prev) => ({ ...prev, [field]: value })),
    };
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId} className="text-xs text-muted-foreground">
          Nombre
        </Label>
        <Input
          id={nameId}
          value={name}
          maxLength={MAX_FOOD_NAME_LENGTH}
          onChange={(e) => {
            setName(e.target.value);
            setNameMissing(false);
          }}
          placeholder="Ej: Manzana"
          aria-invalid={nameMissing}
          aria-describedby={nameMissing ? errorId : undefined}
        />
        {nameMissing && (
          <p id={errorId} role="alert" className="text-xs text-destructive">
            Escribí el nombre del alimento.
          </p>
        )}
      </div>
      <NumberField label="Cantidad (g)" {...valueFieldProps("grams")} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Calorías" {...valueFieldProps("calories")} />
        <NumberField label="Proteínas (g)" {...valueFieldProps("protein")} />
        <NumberField label="Carbohidratos (g)" {...valueFieldProps("carbs")} />
        <NumberField label="Grasas (g)" {...valueFieldProps("fat")} />
      </div>

      {/* Fijo abajo: con el teclado abierto el formulario no entra entero. */}
      <div className="sticky -bottom-4 -mb-4 grid grid-cols-2 gap-2 bg-popover pt-1 pb-4">
        <Button type="button" variant="outline" onClick={onBack}>
          Volver
        </Button>
        <Button type="submit">Agregar</Button>
      </div>
    </form>
  );
}
