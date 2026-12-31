import type { CatalogFood } from "@/lib/foods/types";
import { generateId } from "@/lib/nutrition/calculations";
import { MAX_FOOD_NAME_LENGTH, scaleFood } from "@/lib/nutrition/food-values";
import type { FoodItem } from "@/types/nutrition";

/** Una porción de `grams` gramos, con los valores calculados a partir de los de 100 g. */
export function toFoodItem(food: CatalogFood, grams: number): FoodItem {
  const per100g: FoodItem = {
    id: generateId(),
    name: food.name.slice(0, MAX_FOOD_NAME_LENGTH),
    grams: 100,
    ...food.per100g,
    confidence: 1,
    origin: { source: food.source, fdcId: food.fdcId },
  };
  return scaleFood(per100g, grams);
}
