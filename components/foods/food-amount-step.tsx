"use client";

import { useState } from "react";
import { NumberField } from "@/components/meals/number-field";
import { MacroDot } from "@/components/nutrition/macro-dot";
import { MACROS } from "@/components/nutrition/macros";
import { Button } from "@/components/ui/button";
import { toFoodItem } from "@/lib/foods/portion";
import type { CatalogFood } from "@/lib/foods/types";
import { formatCalories } from "@/lib/nutrition/calculations";
import { FOOD_LIMITS, formatFoodValue, isZeroQuantity } from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

interface FoodAmountStepProps {
  food: CatalogFood;
  onAdd: (food: FoodItem) => void;
  onBack: () => void;
}

export function FoodAmountStep({ food, onAdd, onBack }: FoodAmountStepProps) {
  const [grams, setGrams] = useState<number | null>(null);
  const [showError, setShowError] = useState(false);
  const isMissing = grams === null || isZeroQuantity(grams);
  const portion = toFoodItem(food, isMissing ? 100 : grams);
  const fiber = portion.fiber ?? null;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Desde un diálogo, el envío también le llegaría al formulario que lo contiene.
    event.stopPropagation();
    if (isMissing) {
      setShowError(true);
      event.currentTarget.querySelector("input")?.focus();
      return;
    }
    onAdd(portion);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <p className="font-medium break-words">{food.name}</p>
        <p className="text-xs text-muted-foreground">
          {describeSource(food)}
        </p>
      </div>

      <NumberField
        label="Cantidad (g)"
        value={grams}
        max={FOOD_LIMITS.grams}
        onChange={(value) => {
          setGrams(value);
          setShowError(false);
        }}
        placeholder="Ej: 150"
        required
        error={showError ? "Escribí cuántos gramos comiste." : undefined}
      />

      <section aria-live="polite" aria-atomic className="flex flex-col gap-2 rounded-xl bg-muted/60 px-3 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-xs text-muted-foreground">
            {isMissing ? "Por cada 100 g" : `En ${formatFoodValue(portion.grams)} g`}
          </h3>
          <p className="text-xl font-semibold tabular-nums">
            {formatCalories(portion.calories)} kcal
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          {MACROS.map(({ key, label, color }) => (
            <Value key={key} label={label} color={color} text={`${formatFoodValue(portion[key])} g`} />
          ))}
          <Value label="Fibra" text={fiber === null ? "Sin dato" : `${formatFoodValue(fiber)} g`} />
        </dl>
      </section>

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

function describeSource({ source, fdcId, code }: CatalogFood): string {
  if (source === "custom") return "Tuyo";
  return source === "taco" ? `TACO · N.º ${code}` : `USDA · FDC ID ${fdcId}`;
}

function Value({ label, color, text }: { label: string; color?: string; text: string }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {color && <MacroDot color={color} />}
        {label}
      </dt>
      <dd className="font-medium tabular-nums">{text}</dd>
    </div>
  );
}
