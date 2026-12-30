import {
  ALLOWED_IMAGE_TYPES,
  IMAGE_TOO_LARGE_MESSAGE,
  MAX_IMAGE_BYTES,
  UNSUPPORTED_IMAGE_MESSAGE,
} from "./limits";

const MAX_SIDE_PX = 1600;
const JPEG_QUALITY = 0.8;

/**
 * Prepara una foto para subirla: la achica y la convierte a JPEG en el navegador.
 * Si no se puede procesar, devuelve el archivo original cuando la API lo acepta;
 * si no, lanza un error con un mensaje para mostrarle al usuario.
 */
export async function compressImage(file: File): Promise<File> {
  let result = file;
  try {
    result = await resizeToJpeg(file);
  } catch {
    // El navegador no pudo decodificarla (ej. HEIC): queda el original.
  }

  if (!ALLOWED_IMAGE_TYPES.has(result.type)) throw new Error(UNSUPPORTED_IMAGE_MESSAGE);
  if (result.size > MAX_IMAGE_BYTES) throw new Error(IMAGE_TOO_LARGE_MESSAGE);
  return result;
}

async function resizeToJpeg(file: File): Promise<File> {
  // "from-image" aplica la orientación EXIF, que se pierde al recodificar.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");

  try {
    const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D no disponible");

    // JPEG no tiene transparencia: sin fondo, un PNG transparente queda negro.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob) throw new Error("No se pudo generar el JPEG");

    return new File([blob], "photo.jpg", { type: blob.type });
  } finally {
    // Libera la memoria sin esperar al garbage collector (importante en celulares).
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
