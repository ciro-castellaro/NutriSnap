"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { Plus } from "lucide-react";
import { LoadError } from "@/components/load-error";
import { MealRow } from "@/components/meals/meal-row";
import { WeeklyCaloriesChart } from "@/components/meals/weekly-calories-chart";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatCalories,
  formatDayLabel,
  getLastDaysCalories,
  groupMealsByDay,
} from "@/lib/nutrition/calculations";
import { getMealHistory } from "@/lib/storage/meals";
import { getGoal } from "@/lib/storage/nutrition-goals";
import { useStoredData } from "@/lib/storage/use-stored-data";
import { cn } from "@/lib/utils";
import type { Meal } from "@/types/nutrition";

const CHART_DAYS = 7;
const INITIAL_DAYS = 14;
const MORE_DAYS = 30;

interface HistoryPosition {
  visibleDays: number;
  /** null si no hay que mover el scroll al volver. */
  scrollY: number | null;
}

// La posición se guarda en la entrada del historial del navegador: al volver de una
// comida se recupera, y al entrar de nuevo desde el menú se empieza de cero.
function readPosition(): HistoryPosition {
  const saved = window.history.state?.mealsHistory as HistoryPosition | undefined;
  return saved ?? { visibleDays: INITIAL_DAYS, scrollY: null };
}

function savePosition(position: HistoryPosition) {
  window.history.replaceState({ ...window.history.state, mealsHistory: position }, "");
}

function loadHistory() {
  return Promise.all([getMealHistory(), getGoal()]);
}

export function MealsHistory() {
  const history = useStoredData(loadHistory, { keepFresh: true });

  if (history.status === "loading") {
    return (
      <div role="status" aria-label="Cargando" className="flex flex-col gap-3">
        <Skeleton className="h-5 w-16" />
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-20 rounded-xl" />
      </div>
    );
  }

  if (history.status === "error") {
    return <LoadError message={history.message} onRetry={history.retry} />;
  }

  const [meals, goal] = history.data;
  if (meals.length === 0) return <EmptyHistory />;
  return <HistoryContent meals={meals} calorieGoal={goal.calories} />;
}

function EmptyHistory() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 pb-16 text-center">
      <div className="flex flex-col items-center gap-2">
        <span aria-hidden="true" className="text-6xl">
          🍽️
        </span>
        <h2 className="text-lg font-semibold">Todavía no hay comidas</h2>
        <p className="text-sm text-muted-foreground">
          Registrá la primera con una foto o a mano. Acá vas a ver qué comiste cada día y cómo
          venís con tu objetivo.
        </p>
      </div>
      <Link
        href="/meals/new"
        className={cn(buttonVariants({ size: "lg" }), "h-14 w-full max-w-xs text-base")}
      >
        <Plus className="size-5" />
        Registrar comida
      </Link>
    </div>
  );
}

// Solo se monta con los datos ya leídos, así que nunca se genera en el servidor.
function HistoryContent({ meals, calorieGoal }: { meals: Meal[]; calorieGoal: number }) {
  const [visibleDays, setVisibleDays] = useState(() => readPosition().visibleDays);
  const days = useMemo(() => groupMealsByDay(meals), [meals]);

  // El navegador intenta recuperar el scroll antes de que se lean los datos, cuando
  // la página todavía es corta.
  useLayoutEffect(() => {
    const position = readPosition();
    if (position.scrollY === null) return;
    window.scrollTo(0, position.scrollY);
    savePosition({ ...position, scrollY: null });
  }, []);

  function handleShowMore() {
    const firstNewDay = days[visibleDays];
    const nextVisibleDays = visibleDays + MORE_DAYS;
    flushSync(() => setVisibleDays(nextVisibleDays));
    savePosition({ visibleDays: nextVisibleDays, scrollY: null });
    // El botón se corre hacia abajo o desaparece: el foco sigue en lo que se agregó.
    document.getElementById(`day-${firstNewDay.key}`)?.focus({ preventScroll: true });
  }

  return (
    <>
      <WeeklyCaloriesChart days={getLastDaysCalories(days, CHART_DAYS)} goal={calorieGoal} />

      {days.slice(0, visibleDays).map((day) => (
        <section key={day.key} aria-labelledby={`day-${day.key}`} className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <h2
              id={`day-${day.key}`}
              tabIndex={-1}
              className="shrink-0 font-medium text-muted-foreground outline-none"
            >
              {formatDayLabel(day.meals[0].consumedAt)}
            </h2>
            <p className="min-w-0 truncate font-medium text-muted-foreground tabular-nums">
              <span className="sr-only">Total: </span>
              {formatCalories(day.calories)} kcal
            </p>
          </div>
          <ul className="flex flex-col gap-3">
            {day.meals.map((meal) => (
              <li key={meal.id}>
                <MealRow
                  meal={meal}
                  onOpen={() => savePosition({ visibleDays, scrollY: window.scrollY })}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {days.length > visibleDays && (
        <Button variant="outline" className="h-12" onClick={handleShowMore}>
          Ver más
        </Button>
      )}
    </>
  );
}
