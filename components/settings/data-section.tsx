"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { ImportBackupDialog } from "@/components/settings/import-backup-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { generateId } from "@/lib/nutrition/calculations";
import { countAdditions, createBackup, type BackupAdditions } from "@/lib/storage/backup";
import {
  BackupFileError,
  isEmptyBackup,
  readBackupFile,
  type Backup,
} from "@/lib/storage/backup-file";
import { StorageError } from "@/lib/storage/database";
import { useIsIosBrowser } from "@/lib/storage/device";
import { shareBackup } from "@/lib/storage/share-backup";

interface DataSectionProps {
  onGoalsReplaced: () => void;
  onCustomFoodsAdded: () => void;
}

interface SelectedBackup {
  /** Distinto en cada elección, para que el diálogo arranque siempre de cero. */
  selectionId: string;
  backup: Backup;
  additions: BackupAdditions;
}

function toErrorMessage(error: unknown, defaultMessage: string): string {
  if (error instanceof StorageError || error instanceof BackupFileError) return error.message;
  console.error("[backup]", error);
  return defaultMessage;
}

export function DataSection({ onGoalsReplaced, onCustomFoodsAdded }: DataSectionProps) {
  const isIosBrowser = useIsIosBrowser();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"export" | "read" | null>(null);
  const [selected, setSelected] = useState<SelectedBackup | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  async function handleExport() {
    setBusy("export");
    try {
      const { backup, customFoodsMissing } = await createBackup();
      if (isEmptyBackup(backup)) {
        if (customFoodsMissing) toast.error("No pudimos leer tus alimentos. Probá de nuevo.");
        else toast.info("Todavía no tenés datos para exportar.");
      } else if (await shareBackup(backup)) {
        if (customFoodsMissing) {
          toast.warning("Exportamos la copia sin tus alimentos, porque no pudimos leerlos.");
        } else {
          toast.success("Copia exportada");
        }
      }
    } catch (error) {
      toast.error(toErrorMessage(error, "No pudimos exportar tus datos. Probá de nuevo."));
    } finally {
      setBusy(null);
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setBusy("read");
    try {
      const backup = await readBackupFile(file);
      if (isEmptyBackup(backup)) {
        toast.info("La copia no tiene datos para importar.");
        return;
      }
      const additions = await countAdditions(backup);
      setSelected({ selectionId: generateId(), backup, additions });
      setDialogOpen(true);
    } catch (error) {
      toast.error(toErrorMessage(error, "No pudimos leer el archivo. Probá elegirlo de nuevo."));
    } finally {
      // Permite volver a elegir el mismo archivo.
      input.value = "";
      setBusy(null);
    }
  }

  return (
    <section id="tus-datos" className="flex scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Tus datos</h2>
        <p className="text-sm text-muted-foreground">
          Tus comidas, alimentos y objetivos están solo en este dispositivo. Si lo perdés o se borran los
          datos del navegador, se pierden. Para protegerlos, instalá la app en la pantalla de
          inicio y exportá una copia cada tanto.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <Button
            variant="outline"
            disabled={busy !== null}
            onClick={handleExport}
          >
            <Download />
            {busy === "export" ? "Exportando..." : "Exportar datos"}
          </Button>
          <Button
            variant="outline"
            disabled={busy !== null}
            onClick={() => fileInput.current?.click()}
          >
            <Upload />
            {busy === "read" ? "Leyendo..." : "Importar datos"}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label="Elegir la copia a importar"
            onChange={handleFileChange}
          />
          {isIosBrowser && (
            <p className="text-sm">
              En iPhone y iPad la app instalada empieza vacía. Exportá la copia acá, instalá la
              app y después importala desde ahí.
            </p>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        La copia es un archivo con tus comidas, alimentos y objetivos. Nunca incluye tus claves de IA.
      </p>

      {selected && (
        <ImportBackupDialog
          key={selected.selectionId}
          backup={selected.backup}
          additions={selected.additions}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onGoalsReplaced={onGoalsReplaced}
          onCustomFoodsAdded={onCustomFoodsAdded}
        />
      )}
    </section>
  );
}
