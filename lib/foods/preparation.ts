import type { CatalogFood } from "@/lib/foods/types";

/**
 * Si los valores son del alimento crudo o cocido, que cambia mucho las calorías por 100 g.
 * Sale del nombre original; null si no lo dice.
 */
export function getPreparation({ originalName }: CatalogFood): "Crudo" | "Cocido" | null {
  if (!originalName) return null;
  if (/\b(cooked|boiled)\b/i.test(originalName)) return "Cocido";
  // "fried, from raw" es un alimento cocido, sin decirlo.
  return /(?<!from )\b(raw|uncooked)\b/i.test(originalName) ? "Crudo" : null;
}
