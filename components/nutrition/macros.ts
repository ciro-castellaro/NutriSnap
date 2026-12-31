import type { NutritionTotals } from "@/lib/nutrition/calculations";

export type Macro = Exclude<keyof NutritionTotals, "calories">;

/** Nombre y color de cada macro, iguales en toda la app. */
export const MACROS: Array<{ key: Macro; label: string; color: string }> = [
  { key: "protein", label: "Proteínas", color: "bg-macro-protein" },
  { key: "carbs", label: "Carbohidratos", color: "bg-macro-carbs" },
  { key: "fat", label: "Grasas", color: "bg-macro-fat" },
];
