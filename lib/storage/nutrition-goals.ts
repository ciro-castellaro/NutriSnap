import {
  GOALS_STORE,
  requestPersistence,
  toPromise,
  withStore,
} from "@/lib/storage/database";
import { DEFAULT_NUTRITION_GOAL, type NutritionGoal } from "@/types/nutrition";

export const CURRENT_GOAL_KEY = "current";

export async function getGoal(): Promise<NutritionGoal> {
  const goal = await withStore(GOALS_STORE, "readonly", (store) =>
    toPromise<NutritionGoal | undefined>(store.get(CURRENT_GOAL_KEY))
  );
  return goal ?? DEFAULT_NUTRITION_GOAL;
}

export async function updateGoal(goal: NutritionGoal): Promise<void> {
  await withStore(GOALS_STORE, "readwrite", (store) =>
    toPromise(store.put(goal, CURRENT_GOAL_KEY))
  );
  void requestPersistence();
}
