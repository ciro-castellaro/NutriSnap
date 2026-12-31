import type { CatalogFood } from "@/lib/foods/types";
import {
  CUSTOM_FOODS_STORE,
  requestPersistence,
  toPromise,
  withStore,
} from "@/lib/storage/database";

/** Los alimentos creados por el usuario, en orden alfabético. */
export async function listCustomFoods(): Promise<CatalogFood[]> {
  const foods = await withStore(CUSTOM_FOODS_STORE, "readonly", (store) =>
    toPromise<CatalogFood[]>(store.getAll())
  );
  return foods.sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** Crea el alimento o, si ya existe uno con ese id, lo reemplaza. */
export async function saveCustomFood(food: CatalogFood): Promise<void> {
  await withStore(CUSTOM_FOODS_STORE, "readwrite", (store) => toPromise(store.put(food)));
  void requestPersistence();
}

/** Borra un alimento. Si ya no existe, no hace nada. */
export async function deleteCustomFood(id: string): Promise<void> {
  await withStore(CUSTOM_FOODS_STORE, "readwrite", (store) => toPromise(store.delete(id)));
}
