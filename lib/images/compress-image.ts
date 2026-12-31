import {
  ALLOWED_IMAGE_TYPES,
  IMAGE_TOO_LARGE_MESSAGE,
  MAX_IMAGE_BYTES,
  UNSUPPORTED_IMAGE_MESSAGE,
} from "./limits";

const MAX_SIDE_PX = 1600;
const JPEG_QUALITY = 0.8;
const CANVAS_READ_TOLERANCE = 8;

/**
 * Prepara una foto para analizarla: la achica y la convierte a JPEG en el navegador.
 * Si no se puede procesar, devuelve el archivo original cuando su formato sirve;
 * si no, lanza un error con un mensaje para mostrarle al usuario.
 */
export async function compressImage(file: File): Promise<File> {
  let result = file;
  try {
    result = await resizeToJpeg(file);
  } catch {
    // El navegador no pudo decodificarla (ej. HEIC) o bloquea la lectura del
    // canvas: queda el original.
  }

  if (!ALLOWED_IMAGE_TYPES.has(result.type)) throw new Error(UNSUPPORTED_IMAGE_MESSAGE);
  if (result.size > MAX_IMAGE_BYTES) throw new Error(IMAGE_TOO_LARGE_MESSAGE);
  return result;
}

// Algunos navegadores con protección anti-fingerprinting (ej. Firefox con
// resistFingerprinting, Tor) no fallan al leer un canvas: devuelven píxeles en
// blanco o al azar. Se prueba con un patrón conocido para no enviar esa imagen.
// La tolerancia admite el ruido mínimo que agregan otros (ej. Brave).
function assertCanvasReadable() {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");

  const expected = Array.from({ length: canvas.width }, (_, x) => [
    x * 16,
    255 - x * 16,
    x % 2 ? 200 : 50,
    255,
  ]);
  expected.forEach(([r, g, b], x) => {
    context.fillStyle = `rgb(${r}, ${g}, ${b})`;
    context.fillRect(x, 0, 1, 1);
  });

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const matches = expected
    .flat()
    .every((value, i) => Math.abs(data[i] - value) <= CANVAS_READ_TOLERANCE);
  if (!matches) throw new Error("El navegador bloquea la lectura del canvas");
}

async function resizeToJpeg(file: File): Promise<File> {
  assertCanvasReadable();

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
