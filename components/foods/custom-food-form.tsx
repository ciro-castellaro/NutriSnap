"use client";

import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { NumberField } from "@/components/meals/number-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PER_100G_LIMITS } from "@/lib/foods/limits";
import type { CatalogFood, FoodNutrients } from "@/lib/foods/types";
import { generateId } from "@/lib/nutrition/calculations";
import { MAX_FOOD_NAME_LENGTH } from "@/lib/nutrition/food-values";
import { saveCustomFood } from "@/lib/storage/custom-foods";
import { StorageError } from "@/lib/storage/database";

interface CustomFoodFormProps {
  /** Nombre sugerido para un alimento nuevo. */
  initialName?: string;
  /** El alimento a editar. Sin él se crea uno nuevo. */
  food?: CatalogFood;
  onSaved: (food: CatalogFood) => void;
  onCancel: () => void;
  /**
   * Avisa cuando empieza y termina de guardar. Quien lo muestre en un diálogo no debería
   * dejar que se cierre mientras tanto.
   */
  onSavingChange?: (saving: boolean) => void;
}

type Nutrient = keyof FoodNutrients;
type NutrientValues = Record<Nutrient, number | null>;
type FormErrors = Partial<Record<Nutrient | "name", string>>;

const FIELDS: Array<{ key: Nutrient; label: string; unit: string }> = [
  { key: "calories", label: "Calorías (kcal)", unit: "kcal" },
  { key: "protein", label: "Proteínas (g)", unit: "g" },
  { key: "carbs", label: "Carbohidratos (g)", unit: "g" },
  { key: "fat", label: "Grasas (g)", unit: "g" },
  { key: "fiber", label: "Fibra (g)", unit: "g" },
];

const EMPTY_VALUES: NutrientValues = {
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
  fiber: null,
};

// El campo no recorta a los máximos por 100 g: pasarse suele ser cargar los valores de otra
// porción, y conviene avisarlo antes que guardar un número distinto al escrito.
const MAX_TYPED_VALUE = 99_999;

function findErrors(name: string, values: NutrientValues): FormErrors {
  const errors: FormErrors = {};
  if (!name) errors.name = "Escribí el nombre del alimento.";
  for (const { key, unit } of FIELDS) {
    const value = values[key];
    if (value === null) {
      if (key !== "fiber") errors[key] = "Falta. Si no tiene, poné 0.";
    } else if (value > PER_100G_LIMITS[key]) {
      errors[key] = `Máximo ${PER_100G_LIMITS[key].toLocaleString("es-AR")} ${unit}.`;
    }
  }
  return errors;
}

export function CustomFoodForm({
  initialName = "",
  food,
  onSaved,
  onCancel,
  onSavingChange,
}: CustomFoodFormProps) {
  const nameId = useId();
  const nameErrorId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [name, setName] = useState(food?.name ?? initialName.slice(0, MAX_FOOD_NAME_LENGTH));
  const [values, setValues] = useState<NutrientValues>(food?.per100g ?? EMPTY_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    // Desde un diálogo, el envío también le llegaría al formulario que lo contiene.
    event.stopPropagation();
    if (saving) return;

    const trimmedName = name.trim();
    const { calories, protein, carbs, fat, fiber } = values;
    const found = findErrors(trimmedName, values);
    if (
      Object.keys(found).length > 0 ||
      calories === null ||
      protein === null ||
      carbs === null ||
      fat === null
    ) {
      flushSync(() => setErrors(found));
      formRef.current?.querySelector<HTMLInputElement>("[aria-invalid=true]")?.focus();
      return;
    }

    const saved: CatalogFood = {
      id: food?.id ?? generateId(),
      source: "custom",
      fdcId: null,
      name: trimmedName,
      originalName: null,
      aliases: food?.aliases ?? [],
      per100g: { calories, protein, carbs, fat, fiber },
    };
    setSaving(true);
    onSavingChange?.(true);
    try {
      await saveCustomFood(saved);
    } catch (error) {
      if (!(error instanceof StorageError)) console.error("[storage]", error);
      toast.error(
        error instanceof StorageError
          ? error.message
          : "No pudimos guardar el alimento. Probá de nuevo."
      );
      setSaving(false);
      onSavingChange?.(false);
      return;
    }
    onSavingChange?.(false);
    // Sigue en "guardando" hasta que se cierre, para no crear el alimento dos veces.
    onSaved(saved);
  }

  function handleValueChange(key: Nutrient, value: number | null) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId} className="text-xs text-muted-foreground">
          Nombre
        </Label>
        <Input
          id={nameId}
          value={name}
          maxLength={MAX_FOOD_NAME_LENGTH}
          autoComplete="off"
          placeholder="Ej: Galletitas de avena"
          onChange={(event) => {
            setName(event.target.value);
            setErrors((prev) => ({ ...prev, name: undefined }));
          }}
          aria-required
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? nameErrorId : undefined}
        />
        {errors.name && (
          <p id={nameErrorId} className="text-xs text-destructive">
            {errors.name}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-medium">Valores por cada 100 g</legend>
        <div className="grid grid-cols-2 items-start gap-3">
          {FIELDS.map(({ key, label }) => (
            <NumberField
              key={key}
              label={label}
              value={values[key]}
              max={MAX_TYPED_VALUE}
              required={key !== "fiber"}
              placeholder={key === "fiber" ? "Opcional" : undefined}
              error={errors[key]}
              onChange={(value) => handleValueChange(key, value)}
            />
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Si la etiqueta no informa la fibra, dejala vacía.
        </p>
      </fieldset>

      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? "Guardando..." : "Guardar"}
        </Button>
      </div>
    </form>
  );
}
