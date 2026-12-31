"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { CustomFoodForm } from "@/components/foods/custom-food-form";
import { FoodAmountStep } from "@/components/foods/food-amount-step";
import { FoodSearchStep } from "@/components/foods/food-search-step";
import { ManualFoodStep } from "@/components/foods/manual-food-step";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { CatalogFood } from "@/lib/foods/types";
import { useVisualViewport } from "@/lib/use-visual-viewport";
import { cn } from "@/lib/utils";
import type { FoodItem } from "@/types/nutrition";

interface AddFoodDialogProps {
  onAdd: (food: FoodItem) => void;
  /** Destaca el botón cuando agregar un alimento es el próximo paso. */
  highlighted?: boolean;
}

type Step =
  | { name: "search" }
  | { name: "amount"; food: CatalogFood }
  | { name: "create" }
  | { name: "manual" };

const STEP_TITLES: Record<Step["name"], string> = {
  search: "Agregar alimento",
  amount: "¿Cuánto comiste?",
  create: "Crear alimento",
  manual: "Cargar totales",
};

export function AddFoodDialog({ onAdd, highlighted = false }: AddFoodDialogProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>({ name: "search" });
  const [query, setQuery] = useState("");
  // Cambia en cada apertura, para no heredar lo que se escribió en la anterior.
  const [session, setSession] = useState(0);
  const [saving, setSaving] = useState(false);
  const viewport = useVisualViewport();
  const typedName = query.trim();

  function handleOpenChange(nextOpen: boolean) {
    // Cerrarlo a mitad de guardar dejaría creado un alimento sin que se vea.
    if (saving) return;
    setOpen(nextOpen);
    if (nextOpen) {
      setSession((prev) => prev + 1);
      setStep({ name: "search" });
      setQuery("");
    }
  }

  function handleAdd(food: FoodItem) {
    // Mientras se cierra, un segundo toque agregaría el alimento otra vez.
    if (!open) return;
    onAdd(food);
    setOpen(false);
  }

  function goToSearch() {
    setStep({ name: "search" });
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
      {/* Ocupa solo lo que deja libre el teclado: arriba en el teléfono, y si no al medio. */}
      <DialogContent
        showCloseButton={false}
        style={
          viewport
            ? ({
                "--visible-top": `${viewport.top}px`,
                "--visible-height": `${viewport.height}px`,
              } as React.CSSProperties)
            : undefined
        }
        className={cn(
          "top-[calc(var(--visible-top,0px)+1rem)] flex max-h-[calc(var(--visible-height,100dvh)-2rem)] translate-y-0 flex-col overflow-y-auto sm:top-[calc(var(--visible-top,0px)+var(--visible-height,100dvh)/2)] sm:-translate-y-1/2",
          step.name === "search" && "h-136"
        )}
      >
        <div className="-my-2 -mr-2 flex shrink-0 items-center justify-between">
          <DialogTitle>{STEP_TITLES[step.name]}</DialogTitle>
          <DialogClose
            render={
              <Button type="button" variant="ghost" size="icon" aria-label="Cerrar" disabled={saving}>
                <X />
              </Button>
            }
          />
        </div>

        <StepContent key={`${session}-${step.name}`} fitsDialog={step.name === "search"}>
          {step.name === "search" && (
            <FoodSearchStep
              query={query}
              onQueryChange={setQuery}
              onSelect={(food) => setStep({ name: "amount", food })}
              onCreate={() => setStep({ name: "create" })}
              onManualEntry={() => setStep({ name: "manual" })}
            />
          )}
          {step.name === "amount" && (
            <FoodAmountStep food={step.food} onAdd={handleAdd} onBack={goToSearch} />
          )}
          {step.name === "create" && (
            <CustomFoodForm
              initialName={typedName}
              onSaved={(food) => {
                setSaving(false);
                setStep({ name: "amount", food });
              }}
              onSavingChange={setSaving}
              onCancel={goToSearch}
            />
          )}
          {step.name === "manual" && (
            <ManualFoodStep initialName={typedName} onAdd={handleAdd} onBack={goToSearch} />
          )}
        </StepContent>
      </DialogContent>
    </Dialog>
  );
}

/** Deja listo para escribir el primer campo vacío: así el teclado no se cierra entre pasos. */
function StepContent({
  fitsDialog,
  children,
}: {
  /** No crece más que el diálogo: el paso tiene su propia lista que se desplaza. */
  fitsDialog: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const inputs = Array.from(ref.current?.querySelectorAll("input") ?? []);
    (inputs.find((input) => !input.value) ?? inputs[0])?.focus();
  }, []);

  return (
    <div ref={ref} className={cn("flex flex-1 flex-col gap-3", fitsDialog && "min-h-0")}>
      {children}
    </div>
  );
}
