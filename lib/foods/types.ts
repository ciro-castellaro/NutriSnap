export type FoodSource = "usda-foundation" | "usda-sr-legacy" | "usda-survey" | "custom";

/** Valores por cada 100 g. */
export interface FoodNutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** null si la fuente no lo informa: nunca se completa con cero. */
  fiber: number | null;
}

export interface CatalogFood {
  /** "usda:<FDC ID>", o un id propio en los personalizados. */
  id: string;
  source: FoodSource;
  /** Identificador original de USDA; null en los personalizados. */
  fdcId: number | null;
  name: string;
  /** Nombre original en inglés; null en los personalizados. */
  originalName: string | null;
  /** Otros nombres con los que se lo busca. */
  aliases: string[];
  per100g: FoodNutrients;
}
