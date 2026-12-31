import type { CatalogFood } from "@/lib/foods/types";

/** En los granos, pastas y legumbres, "seco" es sin cocinar. */
const DRY_STAPLE =
  /^(pasta|macaroni|spaghetti|noodles|rice|couscous|bulgur|beans|lentils|chickpeas|blackeye pea)\b(?!.*\b(mix|precooked|instant)\b).*\bdry\b/i;

/**
 * Si los valores son del alimento crudo o cocido, que cambia mucho las calorías por 100 g.
 * Sale del nombre original, que en TACO está en portugués; null si no lo dice.
 */
export function getPreparation({ originalName }: CatalogFood): "Crudo" | "Cocido" | null {
  if (!originalName) return null;
  if (/\b(cooked|boiled|cozid[oa])\b/i.test(originalName)) return "Cocido";
  // "fried, from raw" es un alimento cocido, sin decirlo.
  const isRaw = /(?<!from )\b(raw|uncooked)\b/i.test(originalName) || DRY_STAPLE.test(originalName);
  return isRaw ? "Crudo" : null;
}
