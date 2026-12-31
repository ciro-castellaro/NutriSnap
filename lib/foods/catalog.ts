import { z } from "zod";
import { CATALOG_URL } from "./catalog-url";
import { forEachInSlices } from "./slices";
import type { CatalogFood } from "./types";

// La posición es el código de la fuente en el archivo.
const SOURCES = ["usda-foundation", "usda-sr-legacy", "usda-survey", "taco"] as const;

const amount = z.number().nonnegative();

// Una fila por alimento, para que el archivo pese menos. La escribe scripts/foods/build.mjs.
const rowSchema = z.tuple([
  z.number().int().positive(), // identificador en la fuente
  z.number().int().min(0).max(SOURCES.length - 1), // posición en SOURCES
  z.string().min(1), // nombre
  z.string().min(1), // nombre original
  z.array(z.string()), // otros nombres
  amount, // calorías
  amount, // proteínas
  amount, // carbohidratos
  amount, // grasas
  amount.nullable(), // fibra
]);

// Las filas se controlan aparte, de a tramos: todas juntas congelan un teléfono.
const catalogFileSchema = z.object({
  format: z.literal(1),
  foods: z.array(z.unknown()).min(1),
});

// Que una descarga colgada termine en error, así se puede reintentar.
const DOWNLOAD_TIMEOUT_MS = 120_000;

let catalog: Promise<CatalogFood[]> | null = null;

/** Alimentos de USDA y TACO incluidos en la app. Se leen una sola vez; si falla, se puede reintentar. */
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

  const { foods: rows } = catalogFileSchema.parse(await response.json());
  const foods: CatalogFood[] = [];
  await forEachInSlices(rows, (row) => foods.push(toFood(rowSchema.parse(row))));
  return foods;
}

function toFood(row: z.infer<typeof rowSchema>): CatalogFood {
  const [sourceId, position, name, originalName, aliases, calories, protein, carbs, fat, fiber] = row;
  const source = SOURCES[position];
  const identity =
    source === "taco"
      ? { id: `taco:${sourceId}`, fdcId: null, code: String(sourceId) }
      : { id: `usda:${sourceId}`, fdcId: sourceId };
  return {
    ...identity,
    source,
    name,
    originalName,
    aliases,
    per100g: { calories, protein, carbs, fat, fiber },
  };
}
