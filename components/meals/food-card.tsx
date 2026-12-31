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
  MAX_FIBER,
  MAX_FOOD_NAME_LENGTH,
  isZeroQuantity,
  scaleFood,
  type FoodValueField,
} from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

interface FoodCardProps {
  food: FoodItem;
  onChange: (food: FoodItem) => void;
  onRemove: () => void;
}

const LOW_CONFIDENCE_THRESHOLD = 0.6;

export function FoodCard({ food, onChange, onRemove }: FoodCardProps) {
  const nameId = useId();
  // Cómo estaba el alimento al entrar en el campo que se está editando.
  const [snapshot, setSnapshot] = useState(food);
  // Sin una cantidad original no hay proporción: escribirla no recalcula nada.
  const [hadGrams] = useState(() => !isZeroQuantity(food.grams));
  const lowConfidence = food.confidence < LOW_CONFIDENCE_THRESHOLD;

  function handleGramsChange(grams: number | null) {
    // Vacío o en cero es un paso intermedio al escribir: el alimento queda como estaba.
    if (grams === null || isZeroQuantity(grams)) onChange(snapshot);
    else onChange(hadGrams ? scaleFood(snapshot, grams) : { ...snapshot, grams });
  }

  function handleValueChange(field: FoodValueField, value: number | null) {
    onChange({ ...food, [field]: value ?? snapshot[field] });
  }

  function valueFieldProps(field: FoodValueField) {
    return {
      value: food[field],
      max: FOOD_LIMITS[field],
      onFocus: () => setSnapshot(food),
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
              value={food.name}
              maxLength={MAX_FOOD_NAME_LENGTH}
              placeholder="Nombre del alimento"
              onChange={(e) => onChange({ ...food, name: e.target.value })}
            />
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive"
            onClick={onRemove}
            aria-label={food.name ? `Quitar ${food.name}` : "Quitar alimento"}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>

        {lowConfidence && (
          <div className="flex items-center gap-1.5 rounded-lg bg-warning/10 px-2.5 py-2 text-xs text-warning">
            <TriangleAlert className="size-3.5 shrink-0" />
            No estoy seguro de este alimento ni de la porción. Revisá los valores.
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Cantidad (g)"
            {...valueFieldProps("grams")}
            onChange={handleGramsChange}
          />
          <NumberField label="Calorías" {...valueFieldProps("calories")} />
          <NumberField label="Proteínas (g)" {...valueFieldProps("protein")} />
          <NumberField label="Carbohidratos (g)" {...valueFieldProps("carbs")} />
          <NumberField label="Grasas (g)" {...valueFieldProps("fat")} />
          <NumberField
            label="Fibra (g)"
            value={food.fiber ?? null}
            max={MAX_FIBER}
            placeholder="Sin dato"
            onFocus={() => setSnapshot(food)}
            // Vaciarla sí se guarda: es la forma de decir que no se conoce.
            onChange={(fiber) => onChange({ ...food, fiber })}
          />
        </div>
      </CardContent>
    </Card>
  );
}
