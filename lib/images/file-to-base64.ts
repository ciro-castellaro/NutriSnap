/** Contenido del archivo en base64, sin el prefijo "data:...;base64,". */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      resolve(dataUrl.slice(dataUrl.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("No pudimos leer la imagen. Probá con otra foto."));
    reader.readAsDataURL(file);
  });
}
