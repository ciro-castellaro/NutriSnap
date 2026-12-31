"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { importBackup } from "@/lib/storage/backup";
import type { Backup } from "@/lib/storage/backup-file";
import { StorageError } from "@/lib/storage/database";

interface ImportBackupDialogProps {
  backup: Backup;
  newMeals: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGoalsReplaced: () => void;
}

function formatDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function countMeals(count: number): string {
  return `${count.toLocaleString("es-AR")} comida${count !== 1 ? "s" : ""}`;
}

export function ImportBackupDialog({
  backup,
  newMeals,
  open,
  onOpenChange,
  onGoalsReplaced,
}: ImportBackupDialogProps) {
  const [replaceGoals, setReplaceGoals] = useState(false);
  const [importing, setImporting] = useState(false);
  const { goals } = backup;
  const existingMeals = backup.meals.length - newMeals;

  async function handleImport() {
    setImporting(true);
    try {
      const added = await importBackup(backup, { replaceGoals });
      if (replaceGoals) onGoalsReplaced();
      toast.success(
        added > 0
          ? `Importamos ${countMeals(added)}${replaceGoals ? " y tus objetivos" : ""}`
          : "Objetivos importados"
      );
      onOpenChange(false);
    } catch (error) {
      if (!(error instanceof StorageError)) console.error("[backup]", error);
      toast.error(
        error instanceof StorageError ? error.message : "No pudimos importar la copia."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !importing && onOpenChange(nextOpen)}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Importar datos</DialogTitle>
          <DialogDescription>Copia del {formatDate(backup.exportedAt)}.</DialogDescription>
        </DialogHeader>

        <dl className="flex flex-col gap-2">
          <div className="flex justify-between gap-4">
            <dt>Comidas para agregar</dt>
            <dd className="font-medium tabular-nums">{newMeals.toLocaleString("es-AR")}</dd>
          </div>
          {existingMeals > 0 && (
            <div className="flex justify-between gap-4">
              <dt>Ya las tenés (no se tocan)</dt>
              <dd className="font-medium tabular-nums">
                {existingMeals.toLocaleString("es-AR")}
              </dd>
            </div>
          )}
        </dl>

        {goals && (
          <label className="flex min-h-11 items-start gap-3 rounded-xl border border-input p-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-primary"
              checked={replaceGoals}
              disabled={importing}
              onChange={(event) => setReplaceGoals(event.target.checked)}
            />
            <span className="min-w-0">
              Reemplazar mis objetivos por los de la copia
              <span className="block break-words text-xs text-muted-foreground">
                {goals.calories.toLocaleString("es-AR")} kcal · P{" "}
                {goals.protein.toLocaleString("es-AR")} g · C {goals.carbs.toLocaleString("es-AR")}{" "}
                g · G {goals.fat.toLocaleString("es-AR")} g
              </span>
            </span>
          </label>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            disabled={importing}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            disabled={importing || (newMeals === 0 && !replaceGoals)}
            onClick={handleImport}
          >
            {importing ? "Importando..." : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
