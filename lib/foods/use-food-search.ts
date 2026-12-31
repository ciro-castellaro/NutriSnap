"use client";

import { useMemo } from "react";
import { loadCatalog } from "@/lib/foods/catalog";
import {
  createFoodSearch,
  createFoodSearchSync,
  mergeMatches,
  type FoodSearch,
  type MatchQuality,
} from "@/lib/foods/search";
import type { CatalogFood } from "@/lib/foods/types";
import { listCustomFoods } from "@/lib/storage/custom-foods";
import { useStoredData, type StoredData } from "@/lib/storage/use-stored-data";

/** Más resultados no ayudan a elegir y hacen lenta la lista en un teléfono. */
const MAX_RESULTS = 30;

let catalogSearch: Promise<FoodSearch> | null = null;

/** El índice del catálogo se arma una sola vez por visita. */
function loadCatalogSearch(): Promise<FoodSearch> {
  catalogSearch ??= loadCatalog()
    .then(createFoodSearch)
    .catch((error) => {
      // Para que al reintentar se vuelva a leer.
      catalogSearch = null;
      throw error;
    });
  return catalogSearch;
}

interface FoodSearchData {
  results: CatalogFood[];
  /** Si los resultados responden a todo lo escrito o son solo lo más parecido. */
  quality: MatchQuality;
  catalog: StoredData<FoodSearch>;
  customFoods: StoredData<CatalogFood[]>;
}

/** Busca en el catálogo y en los alimentos propios. Si uno no se pudo leer, sigue con el otro. */
export function useFoodSearch(query: string): FoodSearchData {
  const catalog = useStoredData(loadCatalogSearch);
  const customFoods = useStoredData(listCustomFoods);

  const searchCatalog = catalog.status === "ready" ? catalog.data : null;
  const ownFoods = customFoods.status === "ready" ? customFoods.data : null;
  const searchOwn = useMemo(() => (ownFoods ? createFoodSearchSync(ownFoods) : null), [ownFoods]);

  const isCatalogLoading = catalog.status === "loading";
  const { foods: results, quality } = useMemo(() => {
    // Antes de escribir, los propios: son los que más se repiten.
    if (!query.trim()) {
      return { foods: ownFoods?.slice(0, MAX_RESULTS) ?? [], quality: "full" as const };
    }
    const groups = [searchOwn, searchCatalog].flatMap((search) => search?.(query, MAX_RESULTS) ?? []);
    // Todavía puede llegar algo mejor que un resultado aproximado, y lo reemplazaría.
    const settled = isCatalogLoading ? groups.filter((group) => group.quality === "full") : groups;
    return mergeMatches(settled, MAX_RESULTS);
  }, [query, ownFoods, searchOwn, searchCatalog, isCatalogLoading]);

  return { results, quality, catalog, customFoods };
}
