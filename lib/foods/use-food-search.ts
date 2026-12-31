"use client";

import { useMemo } from "react";
import { loadCatalog } from "@/lib/foods/catalog";
import {
  createFoodSearch,
  createFoodSearchSync,
  mergeMatches,
  type FoodSearch,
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

  const results = useMemo(() => {
    // Antes de escribir, los propios: son los que más se repiten.
    if (!query.trim()) return ownFoods?.slice(0, MAX_RESULTS) ?? [];
    const groups = [searchOwn, searchCatalog].map((search) => search?.(query, MAX_RESULTS) ?? []);
    return mergeMatches(groups, MAX_RESULTS);
  }, [query, ownFoods, searchOwn, searchCatalog]);

  return { results, catalog, customFoods };
}
