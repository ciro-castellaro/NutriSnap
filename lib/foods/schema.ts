import { z } from "zod";

const FOOD_SOURCES = ["usda-foundation", "usda-sr-legacy", "usda-survey", "custom"] as const;

export const foodOriginSchema = z.object({
  source: z.enum(FOOD_SOURCES),
  fdcId: z.number().int().positive().nullable(),
});
