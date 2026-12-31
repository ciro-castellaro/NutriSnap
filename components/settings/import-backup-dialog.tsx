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
import { importBackup, type BackupAdditions } from "@/lib/storage/backup";
import type { Backup } from "@/lib/storage/backup-file";
import { StorageError } from "@/lib/storage/database";

interface ImportBackupDialogProps {
  backup: Backup;
  additions: BackupAdditions;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGoalsReplaced: () => void;
  onCustomFoodsAdded: () => void;
}

function formatDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function pluralize(count: number, noun: string): string {
  return `${count.toLocaleString("es-AR")} ${noun}${count !== 1 ? "s" : ""}`;
}

function describeImport(added: BackupAdditions, goalsReplaced: boolean): string {
  const parts: string[] = [];
  if (added.meals > 0) parts.push(pluralize(added.meals, "comida"));
  if (added.customFoods > 0) parts.push(pluralize(added.customFoods, "alimento"));
  if (parts.length === 0) {
    return goalsReplaced ? "Objetivos importados" : "Ya tenías todo lo de la copia";
  }
  if (goalsReplaced) parts.push("tus objetivos");
  return `Importamos ${new Intl.ListFormat("es").format(parts)}`;
}

export function ImportBackupDialog({
  backup,
  additions: initialAdditions,
  open,
  onOpenChange,
  onGoalsReplaced,
  onCustomFoodsAdded,
}: ImportBackupDialogProps) {
  const [additions, setAdditions] = useState(initialAdditions);
  const [replaceGoals, setReplaceGoals] = useState(false);
  const [importing, setImporting] = useState(false);
  const { goals } = backup;
  const hasSomethingToImport = additions.meals > 0 || additions.customFoods > 0 || replaceGoals;

  async function handleImport() {
    setImporting(true);
    try {
      const { added, customFoodsError } = await importBackup(backup, { replaceGoals });
      if (replaceGoals) onGoalsReplaced();
      if (added.customFoods > 0) onCustomFoodsAdded();
      if (customFoodsError) {
        // El diálogo queda abierto con lo que falta, para poder reintentar.
        setAdditions({ ...additions, meals: 0 });
        setReplaceGoals(false);
        const reason =
          customFoodsError instanceof StorageError ? customFoodsError.message : "Probá de nuevo.";
        toast.error(
          added.meals > 0 || replaceGoals
            ? `${describeImport(added, replaceGoals)}, pero no tus alimentos. ${reason}`
            : `No pudimos importar tus alimentos. ${reason}`
        );
        return;
      }
      toast.success(describeImport(added, replaceGoals));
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
          <CountRow label="Comidas para agregar" count={additions.meals} />
          {backup.meals.length > additions.meals && (
            <CountRow
              label="Ya las tenés (no se tocan)"
              count={backup.meals.length - additions.meals}
            />
          )}
          {backup.customFoods.length > 0 && (
            <CountRow label="Alimentos para agregar" count={additions.customFoods} />
          )}
          {backup.customFoods.length > additions.customFoods && (
            <CountRow
              label="Ya los tenés (no se tocan)"
              count={backup.customFoods.length - additions.customFoods}
            />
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
            disabled={importing || !hasSomethingToImport}
            onClick={handleImport}
          >
            {importing ? "Importando..." : "Importar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CountRow({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="font-medium tabular-nums">{count.toLocaleString("es-AR")}</dd>
    </div>
  );
}
