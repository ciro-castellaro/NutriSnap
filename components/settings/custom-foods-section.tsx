"use client";

import { useRef, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CustomFoodForm } from "@/components/foods/custom-food-form";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import type { CatalogFood } from "@/lib/foods/types";
import { formatCalories } from "@/lib/nutrition/calculations";
import { formatFoodValue } from "@/lib/nutrition/food-values";
import { deleteCustomFood, listCustomFoods } from "@/lib/storage/custom-foods";
import { StorageError } from "@/lib/storage/database";
import { useStoredData } from "@/lib/storage/use-stored-data";

const COLLAPSED_COUNT = 5;

export function CustomFoodsSection() {
  // Una función nueva hace que se vuelva a leer, sin dejar de mostrar la lista actual.
  const [load, setLoad] = useState(() => listCustomFoods);
  const foods = useStoredData(load, { keepFresh: true });
  const createButton = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  // Cambia en cada apertura: reabrir mientras se cierra no puede heredar lo escrito antes.
  const [formKey, setFormKey] = useState(0);
  const [formSaving, setFormSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Se conserva al cerrar, para que el diálogo no cambie mientras desaparece.
  const [selected, setSelected] = useState<CatalogFood | undefined>();

  function refresh() {
    setLoad(() => () => listCustomFoods());
  }

  function openForm(food?: CatalogFood) {
    setSelected(food);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  }

  function handleSaved() {
    toast.success(selected ? "Alimento actualizado" : "Alimento creado");
    setFormOpen(false);
    refresh();
  }

  function handleDeleted() {
    toast.success("Alimento eliminado");
    setDeleteOpen(false);
    refresh();
  }

  return (
    <section
      id="tus-alimentos"
      className="flex scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] flex-col gap-4"
    >
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Tus alimentos</h2>
        <p className="text-sm text-muted-foreground">
          Los que creaste vos, con sus valores por cada 100&nbsp;g. Cambiar o eliminar uno no modifica
          las comidas que ya guardaste.
        </p>
      </div>

      {foods.status === "loading" && (
        <div role="status" aria-label="Cargando">
          <Skeleton className="h-20 rounded-xl" />
        </div>
      )}
      {foods.status === "error" && <LoadError message={foods.message} onRetry={foods.retry} />}
      {foods.status === "ready" && foods.data.length === 0 && (
        <p className="rounded-xl border border-dashed border-input px-4 py-8 text-center text-sm text-muted-foreground">
          Todavía no creaste ningún alimento.
        </p>
      )}
      {foods.status === "ready" && foods.data.length > 0 && (
        <Card>
          <CardContent className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y">
              {(expanded ? foods.data : foods.data.slice(0, COLLAPSED_COUNT)).map((food) => (
                <CustomFoodRow
                  key={food.id}
                  food={food}
                  onEdit={() => openForm(food)}
                  onDelete={() => {
                    setSelected(food);
                    setDeleteOpen(true);
                  }}
                />
              ))}
            </ul>
            {foods.data.length > COLLAPSED_COUNT && (
              <Button
                variant="ghost"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? "Ver menos" : `Ver los ${foods.data.length.toLocaleString("es-AR")}`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Button ref={createButton} variant="outline" onClick={() => openForm()}>
        <Plus />
        Crear alimento
      </Button>

      <Dialog open={formOpen} onOpenChange={(open) => !formSaving && setFormOpen(open)}>
        <DialogContent
          showCloseButton={false}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle>{selected ? "Editar alimento" : "Crear alimento"}</DialogTitle>
          </DialogHeader>
          <CustomFoodForm
            key={formKey}
            food={selected}
            onSavingChange={setFormSaving}
            onSaved={handleSaved}
            onCancel={() => setFormOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {selected && (
        <DeleteFoodDialog
          food={selected}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          onDeleted={handleDeleted}
          // El botón que abrió el diálogo desaparece junto con el alimento.
          focusAfterDelete={createButton}
        />
      )}
    </section>
  );
}

interface CustomFoodRowProps {
  food: CatalogFood;
  onEdit: () => void;
  onDelete: () => void;
}

function CustomFoodRow({ food, onEdit, onDelete }: CustomFoodRowProps) {
  const { calories, protein, carbs, fat, fiber } = food.per100g;

  return (
    <li className="flex items-center gap-1 py-2 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium wrap-anywhere">{food.name}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {formatCalories(calories)} kcal · P {formatFoodValue(protein)} g · C{" "}
          {formatFoodValue(carbs)} g · G {formatFoodValue(fat)} g · Fibra{" "}
          {fiber === null ? "sin dato" : `${formatFoodValue(fiber)} g`}
        </p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground"
        aria-label={`Editar ${food.name}`}
        onClick={onEdit}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="-mr-2 text-muted-foreground hover:text-destructive"
        aria-label={`Eliminar ${food.name}`}
        onClick={onDelete}
      >
        <Trash2 />
      </Button>
    </li>
  );
}

interface DeleteFoodDialogProps {
  food: CatalogFood;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
  focusAfterDelete: React.RefObject<HTMLButtonElement | null>;
}

function DeleteFoodDialog({
  food,
  open,
  onOpenChange,
  onDeleted,
  focusAfterDelete,
}: DeleteFoodDialogProps) {
  const [deleting, setDeleting] = useState(false);
  const deleted = useRef(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      await deleteCustomFood(food.id);
      deleted.current = true;
      onDeleted();
    } catch (error) {
      if (!(error instanceof StorageError)) console.error("[storage]", error);
      toast.error(
        error instanceof StorageError
          ? error.message
          : "No pudimos eliminar el alimento. Probá de nuevo."
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !deleting && onOpenChange(nextOpen)}>
      <DialogContent
        showCloseButton={false}
        finalFocus={() => {
          const wasDeleted = deleted.current;
          deleted.current = false;
          return wasDeleted ? focusAfterDelete.current : true;
        }}
      >
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">¿Eliminar {food.name}?</DialogTitle>
          <DialogDescription>
            Se borra de este dispositivo y no se puede recuperar. Las comidas que ya guardaste no
            cambian.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={deleting} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" disabled={deleting} onClick={handleDelete}>
            {deleting ? "Eliminando..." : "Eliminar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
