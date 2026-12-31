"use client";

import { useId, useState } from "react";
import { Trash2, TriangleAlert } from "lucide-react";
import { NumberField } from "@/components/meals/number-field";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  FOOD_LIMITS,
  MAX_FOOD_NAME_LENGTH,
  scaleFood,
  type FoodValueField,
} from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

interface FoodCardProps {
  food: FoodItem;
  onChange: (food: FoodItem) => void;
  onRemove: () => void;
  /** Cambia cada vez que se guarda la comida. */
  saveCount: number;
}

const LOW_CONFIDENCE_THRESHOLD = 0.6;

export function FoodCard({ food, onChange, onRemove, saveCount }: FoodCardProps) {
  const nameId = useId();
  // Valores desde los que se recalcula al cambiar los gramos.
  const [base, setBase] = useState(food);
  const [beforeEdit, setBeforeEdit] = useState({ food, base });
  const [seenSaveCount, setSeenSaveCount] = useState(saveCount);
  const lowConfidence = food.confidence < LOW_CONFIDENCE_THRESHOLD;

  // La primera cantidad de un alimento que no la tenía puede estar mal escrita: recién
  // sirve de referencia al guardarla, o al editar después alguno de los otros valores.
  if (seenSaveCount !== saveCount) {
    setSeenSaveCount(saveCount);
    if (base.grams <= 0) setBase(food);
  }

  // Un campo vacío es un paso intermedio: vuelve a lo que había antes de editarlo.
  function restoreBeforeEdit() {
    setBase(beforeEdit.base);
    onChange(beforeEdit.food);
  }

  function handleGramsChange(grams: number | null) {
    if (grams === null) return restoreBeforeEdit();
    onChange({ ...scaleFood(base, grams), name: food.name });
  }

  function handleValueChange(field: FoodValueField, value: number | null) {
    if (value === null) return restoreBeforeEdit();
    const updated = { ...food, [field]: value };
    // En 0 g los demás valores quedaron en cero: las proporciones siguen en la base.
    setBase(food.grams <= 0 && base.grams > 0 ? { ...base, [field]: value } : updated);
    onChange(updated);
  }

  function valueFieldProps(field: FoodValueField) {
    return {
      value: food[field],
      max: FOOD_LIMITS[field],
      onFocus: () => setBeforeEdit({ food, base }),
      onChange: (value: number | null) => handleValueChange(field, value),
    };
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-end gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor={nameId} className="text-xs text-muted-foreground">
              Alimento
            </Label>
            <Input
              id={nameId}
              className="h-11"
              value={food.name}
              maxLength={MAX_FOOD_NAME_LENGTH}
              placeholder="Nombre del alimento"
              onChange={(e) => onChange({ ...food, name: e.target.value })}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="size-11 text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            aria-label={food.name ? `Quitar ${food.name}` : "Quitar alimento"}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>

        {lowConfidence && (
          <div className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-700 dark:text-amber-400">
            <TriangleAlert className="size-3.5 shrink-0" />
            No estoy seguro de este alimento ni de la porción. Revisá los valores.
          </div>
        )}

        <NumberField
          label="Cantidad (g)"
          {...valueFieldProps("grams")}
          onChange={handleGramsChange}
        />

        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Calorías" {...valueFieldProps("calories")} />
          <NumberField label="Proteínas (g)" {...valueFieldProps("protein")} />
          <NumberField label="Carbohidratos (g)" {...valueFieldProps("carbs")} />
          <NumberField label="Grasas (g)" {...valueFieldProps("fat")} />
        </div>
      </CardContent>
    </Card>
  );
}
