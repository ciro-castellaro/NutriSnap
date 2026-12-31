// Compartido entre el navegador y la API. Las funciones de Vercel rechazan
// requests de más de ~4.5 MB, así que el límite tiene que quedar por debajo.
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
