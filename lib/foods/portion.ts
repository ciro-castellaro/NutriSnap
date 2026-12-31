import { getPreparation } from "@/lib/foods/preparation";
import type { CatalogFood } from "@/lib/foods/types";
import { generateId } from "@/lib/nutrition/calculations";
import { MAX_FOOD_NAME_LENGTH, scaleFood } from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

/**
 * Algunos nombres de USDA son más largos que lo que admite una comida. Como suelen terminar en
 * "crudo" o "cocido", que cambia mucho los valores, eso se conserva.
 */
function getMealName(food: CatalogFood): string {
  if (food.name.length <= MAX_FOOD_NAME_LENGTH) return food.name;
  const preparation = getPreparation(food);
  const ending = preparation ? `… (${preparation.toLowerCase()})` : "…";
  return food.name.slice(0, MAX_FOOD_NAME_LENGTH - ending.length).trimEnd() + ending;
}

/** Una porción de `grams` gramos, con los valores calculados a partir de los de 100 g. */
export function toFoodItem(food: CatalogFood, grams: number): FoodItem {
  const per100g: FoodItem = {
    id: generateId(),
    name: getMealName(food),
    grams: 100,
    ...food.per100g,
    confidence: 1,
    origin: { source: food.source, fdcId: food.fdcId },
  };
  return scaleFood(per100g, grams);
}
