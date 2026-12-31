const SLICE_MS = 8;

/**
 * Recorre muchos elementos de a tramos cortos y le devuelve el control al navegador entre
 * uno y otro: así un teléfono lento no se congela con los miles de alimentos del catálogo.
 */
export async function forEachInSlices<T>(items: T[], run: (item: T, index: number) => void) {
  let sliceStart = performance.now();
  for (let i = 0; i < items.length; i++) {
    run(items[i], i);
    if (performance.now() - sliceStart > SLICE_MS) {
      await new Promise((resolve) => setTimeout(resolve));
      sliceStart = performance.now();
    }
  }
}
