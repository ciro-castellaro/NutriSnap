import { getDayKey } from "@/lib/nutrition/dates";
import { serializeBackup, type Backup } from "@/lib/storage/backup-file";

const REVOKE_DELAY_MS = 60_000;

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Con margen: algunos navegadores leen el archivo recién al confirmar la descarga.
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

/**
 * Entrega la copia al usuario: con el menú de compartir en teléfonos y como
 * descarga en el resto. Devuelve false si canceló.
 */
export async function shareBackup(backup: Backup): Promise<boolean> {
  const file = new File(
    [serializeBackup(backup)],
    `nutrisnap-${getDayKey(new Date(backup.exportedAt))}.json`,
    { type: "application/json" }
  );

  const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
  if (isTouchDevice && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      // Chrome en Android no comparte archivos .json aunque diga que puede: se descarga.
    }
  }

  downloadFile(file);
  return true;
}
