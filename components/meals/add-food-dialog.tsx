"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { NumberField } from "@/components/meals/number-field";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

interface AddFoodDialogProps {
  onAdd: (food: FoodItem) => void;
  /** Destaca el botón cuando agregar un alimento es el próximo paso. */
  highlighted?: boolean;
}

type FoodForm = { name: string } & Record<FoodValueField, number | null>;

const EMPTY_FORM: FoodForm = {
  name: "",
  grams: null,
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
};

export function AddFoodDialog({ onAdd, highlighted = false }: AddFoodDialogProps) {
  const nameId = useId();
  const errorId = useId();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [nameMissing, setNameMissing] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      setForm(EMPTY_FORM);
      setNameMissing(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    // Mientras se cierra, un segundo toque agregaría el alimento otra vez.
    if (!open) return;
    const name = form.name.trim();
    if (!name) {
      setNameMissing(true);
      document.getElementById(nameId)?.focus();
      return;
    }

    onAdd({
      id: generateId(),
      name,
      grams: form.grams ?? 0,
      calories: form.calories ?? 0,
      protein: form.protein ?? 0,
      carbs: form.carbs ?? 0,
      fat: form.fat ?? 0,
      confidence: 1,
    });
    setOpen(false);
  }

  function valueFieldProps(field: FoodValueField) {
    return {
      value: form[field],
      max: FOOD_LIMITS[field],
      onChange: (value: number | null) => setForm((prev) => ({ ...prev, [field]: value })),
    };
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button variant={highlighted ? "default" : "outline"} className="h-12 w-full text-base">
            <Plus className="size-4" />
            Agregar alimento
          </Button>
        }
      />
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Agregar alimento</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={nameId} className="text-xs text-muted-foreground">
              Nombre
            </Label>
            <Input
              id={nameId}
              className="h-11"
              value={form.name}
              maxLength={MAX_FOOD_NAME_LENGTH}
              onChange={(e) => {
                setForm({ ...form, name: e.target.value });
                setNameMissing(false);
              }}
              placeholder="Ej: Manzana"
              aria-invalid={nameMissing}
              aria-describedby={nameMissing ? errorId : undefined}
              autoFocus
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

          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" className="h-11" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" className="h-11">
              Agregar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
