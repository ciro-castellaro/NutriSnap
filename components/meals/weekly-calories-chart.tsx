"use client";

import { useState } from "react";
import { Triangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatCalories, type DailyCalories } from "@/lib/nutrition/calculations";

// Espacio sobre la barra más alta para la marca de "sobre el objetivo".
const PLOT_HEADROOM = 1.15;

function isOverGoal(calories: number | null, goal: number): boolean {
  // Se compara lo que se muestra: 2200,3 no puede figurar como 0 kcal de más.
  return calories !== null && Math.round(calories) > goal;
}

function describeCalories(calories: number | null): string {
  return calories === null ? "Sin comidas" : `${formatCalories(calories)} kcal`;
}

function describeGoalDifference(calories: number | null, goal: number): string {
  if (calories === null) return "No registraste nada este día";
  const difference = Math.round(calories) - goal;
  if (difference === 0) return "Justo en el objetivo";
  return `${formatCalories(Math.abs(difference))} kcal ${
    difference > 0 ? "por encima" : "por debajo"
  } del objetivo`;
}

function formatFullDay(date: Date, isToday: boolean): string {
  const label = date.toLocaleDateString("es-AR", {
    weekday: isToday ? undefined : "long",
    day: "numeric",
    month: "long",
  });
  return isToday ? `Hoy, ${label}` : label.charAt(0).toUpperCase() + label.slice(1);
}

interface WeeklyCaloriesChartProps {
  /** Del más viejo al más nuevo: el último es hoy. */
  days: DailyCalories[];
  goal: number;
}

/** Calorías por día contra el objetivo. No muestra nada si ningún día tiene comidas. */
export function WeeklyCaloriesChart({ days, goal }: WeeklyCaloriesChartProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const recorded = days.flatMap(({ calories }) => (calories === null ? [] : [calories]));
  if (recorded.length === 0) return null;

  const average = recorded.reduce((sum, calories) => sum + calories, 0) / recorded.length;
  const scaleMax = Math.max(goal, ...recorded) * PLOT_HEADROOM;
  const toHeight = (calories: number) => `${(calories / scaleMax) * 100}%`;

  const today = days[days.length - 1];
  const selected = days.find((day) => day.key === selectedKey) ?? today;

  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <div>
          <h2 id="weekly-chart-title" className="font-medium">
            Últimos {days.length} días
          </h2>
          <p className="mt-1 truncate text-2xl font-semibold">
            {formatCalories(average)}
            <span className="text-sm font-normal text-muted-foreground"> kcal por día</span>
          </p>
          <p className="text-xs text-muted-foreground">
            {recorded.length === 1
              ? "Promedio del único día con comidas"
              : `Promedio de los ${recorded.length} días con comidas`}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {/* Cada día es un botón que dice su valor: es también la versión en texto. */}
          <div role="group" aria-labelledby="weekly-chart-title" className="relative flex">
            {days.map((day) => {
              const isToday = day === today;
              const isSelected = day === selected;
              const overGoal = isOverGoal(day.calories, goal);
              return (
                <button
                  key={day.key}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${formatFullDay(day.date, isToday)}: ${describeCalories(day.calories)}. ${describeGoalDifference(day.calories, goal)}`}
                  onClick={() => setSelectedKey(day.key)}
                  className={cn(
                    "flex min-w-0 flex-1 flex-col items-center rounded-lg outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                    isSelected && "bg-muted"
                  )}
                >
                  <span className="relative flex h-24 w-full items-end justify-center border-b">
                    {day.calories === null ? (
                      <span className="pb-1 text-muted-foreground">–</span>
                    ) : (
                      <span
                        className="relative min-h-0.5 w-5 rounded-t-sm bg-primary"
                        style={{ height: toHeight(day.calories) }}
                      >
                        {overGoal && (
                          <Triangle className="absolute -top-3.5 left-1/2 size-2.5 -translate-x-1/2 fill-current text-foreground" />
                        )}
                      </span>
                    )}
                    {/* Corta la barra a la altura del objetivo para que la línea se vea encima. */}
                    {overGoal && (
                      <span
                        className={cn(
                          "absolute h-1 w-5 translate-y-1/2",
                          isSelected ? "bg-muted" : "bg-card"
                        )}
                        style={{ bottom: toHeight(goal) }}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      "flex h-8 items-center text-xs",
                      isToday ? "font-semibold text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {isToday
                      ? "Hoy"
                      : day.date.toLocaleDateString("es-AR", { weekday: "short" }).replace(".", "")}
                  </span>
                </button>
              );
            })}
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24">
              <div
                className="absolute inset-x-0 translate-y-1/2 border-t-[1.5px] border-dashed border-muted-foreground"
                style={{ bottom: toHeight(goal) }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-4 shrink-0 border-t-[1.5px] border-dashed border-muted-foreground"
              />
              <span className="truncate">Objetivo: {formatCalories(goal)} kcal</span>
            </span>
            {days.some((day) => isOverGoal(day.calories, goal)) && (
              <span className="flex items-center gap-1.5">
                <Triangle aria-hidden="true" className="size-2.5 fill-current text-foreground" />
                Por encima
              </span>
            )}
          </div>
        </div>

        <div className="border-t pt-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate font-medium">
              {formatFullDay(selected.date, selected === today)}
            </p>
            <p className="max-w-3/5 shrink-0 truncate font-semibold tabular-nums">
              {describeCalories(selected.calories)}
            </p>
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {describeGoalDifference(selected.calories, goal)}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
