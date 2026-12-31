import { z } from "zod";
import { CATALOG_URL } from "./catalog-url";
import type { CatalogFood } from "./types";

const USDA_SOURCES = ["usda-foundation", "usda-sr-legacy", "usda-survey"] as const;

const amount = z.number().nonnegative();

// Una fila por alimento, para que el archivo pese menos. La escribe scripts/foods/build.mjs.
const catalogFileSchema = z.object({
  format: z.literal(1),
  foods: z
    .array(
      z.tuple([
        z.number().int().positive(), // FDC ID
        z.number().int().min(0).max(USDA_SOURCES.length - 1), // posición en USDA_SOURCES
        z.string().min(1), // nombre
        z.string().min(1), // nombre original
        z.array(z.string()), // otros nombres
        amount, // calorías
        amount, // proteínas
        amount, // carbohidratos
        amount, // grasas
        amount.nullable(), // fibra
      ])
    )
    .min(1),
});

// Que una descarga colgada termine en error, así se puede reintentar.
const DOWNLOAD_TIMEOUT_MS = 120_000;

let catalog: Promise<CatalogFood[]> | null = null;

/** Alimentos de USDA incluidos en la app. Se leen una sola vez; si falla, se puede reintentar. */
export function loadCatalog(): Promise<CatalogFood[]> {
  catalog ??= readCatalog().catch((error) => {
    catalog = null;
    throw error;
  });
  return catalog;
}

async function readCatalog(): Promise<CatalogFood[]> {
  const response = await fetch(CATALOG_URL, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`No se pudo leer la base de alimentos (${response.status})`);

  const { foods } = catalogFileSchema.parse(await response.json());
  return foods.map(
    ([fdcId, source, name, originalName, aliases, calories, protein, carbs, fat, fiber]) => ({
      id: `usda:${fdcId}`,
      source: USDA_SOURCES[source],
      fdcId,
      name,
      originalName,
      aliases,
      per100g: { calories, protein, carbs, fat, fiber },
    })
  );
}
