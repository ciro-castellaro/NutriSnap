// La foto viaja al proveedor de IA en base64, que ocupa un tercio más que el
// archivo. 4 MB dejan margen bajo los límites por request de los proveedores
// (Groq, por ejemplo, documenta 20 MB) y no castigan los datos móviles.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const IMAGE_TOO_LARGE_MESSAGE =
  "La imagen es demasiado grande. Probá con una foto más liviana.";
export const UNSUPPORTED_IMAGE_MESSAGE =
  "Formato de imagen no soportado. Usá JPEG, PNG o WEBP.";
