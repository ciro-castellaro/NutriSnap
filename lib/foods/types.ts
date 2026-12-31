export type FoodSource = "usda-foundation" | "usda-sr-legacy" | "usda-survey" | "taco" | "custom";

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
  /** "usda:<FDC ID>", "taco:<número>", o un id propio en los personalizados. */
  id: string;
  source: FoodSource;
  /** Identificador original de USDA; null en los demás. */
  fdcId: number | null;
  /** Identificador en una fuente que no es USDA: el número de alimento de TACO. */
  code?: string;
  name: string;
  /** Nombre en la fuente, en su idioma; null en los personalizados. */
  originalName: string | null;
  /** Otros nombres con los que se lo busca. */
  aliases: string[];
  per100g: FoodNutrients;
}
