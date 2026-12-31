"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import { Plus, Search } from "lucide-react";
import { LoadError } from "@/components/load-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getPreparation } from "@/lib/foods/preparation";
import type { CatalogFood } from "@/lib/foods/types";
import { useFoodSearch } from "@/lib/foods/use-food-search";
import { formatCalories } from "@/lib/nutrition/calculations";
import { MAX_FOOD_NAME_LENGTH } from "@/lib/nutrition/food-values";
import { cn } from "@/lib/utils";

interface FoodSearchStepProps {
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (food: CatalogFood) => void;
  onCreate: () => void;
  onManualEntry: () => void;
}

export function FoodSearchStep({
  query,
  onQueryChange,
  onSelect,
  onCreate,
  onManualEntry,
}: FoodSearchStepProps) {
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const { results, similarFrom, catalog, customFoods } = useFoodSearch(query);
  const hasQuery = query.trim() !== "";
  // Por id y no por posición: al terminar de cargar el catálogo la lista cambia, y Enter
  // tiene que elegir el alimento que estaba marcado.
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIndex = Math.max(
    results.findIndex((food) => food.id === activeId),
    0
  );
  const active = results.at(activeIndex);
  if (active && active.id !== activeId) setActiveId(active.id);
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    const option = listRef.current?.querySelectorAll('[role="option"]')[activeIndex];
    option?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, results]);

  function handleKeyDown(event: React.KeyboardEvent) {
    // Enter y las flechas también confirman o eligen sugerencias del teclado (IME).
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (active) onSelect(active);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && results.length > 0) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveId(results[(activeIndex + step + results.length) % results.length].id);
    }
  }

  let status = "";
  if (hasQuery) {
    if (results.length > 0) {
      status = results.length === 1 ? "1 resultado" : `${results.length} resultados`;
      if (similarFrom === 0) status += results.length === 1 ? " parecido" : " parecidos";
    } else if (catalog.status === "ready") status = "Sin resultados";
  }

  return (
    <>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          role="combobox"
          aria-label="Buscar alimento"
          aria-autocomplete="list"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={active ? optionId(activeIndex) : undefined}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className="pl-9"
          placeholder="Ej: arroz, manzana, milanesa"
          maxLength={MAX_FOOD_NAME_LENGTH}
          value={query}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setActiveId(null);
            listRef.current?.parentElement?.scrollTo(0, 0);
          }}
          onKeyDown={handleKeyDown}
        />
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>

      <div className="-mx-4 min-h-20 flex-1 overflow-y-auto overscroll-contain px-2">
        {!hasQuery && results.length > 0 && (
          <h3 className="px-2 pb-1 text-xs text-muted-foreground">Tus alimentos</h3>
        )}
        {similarFrom === 0 && results.length > 0 && (
          <p className="px-2 pb-1 text-xs text-muted-foreground">
            No está tal cual lo escribiste. Esto es lo más parecido:
          </p>
        )}
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={hasQuery ? "Resultados" : "Tus alimentos"}
          // Tocar la lista no saca el foco del campo: el teclado no se cierra y se abre.
          onMouseDown={(event) => event.preventDefault()}
        >
          {results.map((food, index) => (
            <Fragment key={food.id}>
              {index > 0 && index === similarFrom && (
                <li role="presentation" className="px-2 pt-3 pb-1 text-xs text-muted-foreground">
                  Otros parecidos a lo que escribiste:
                </li>
              )}
              <li
                id={optionId(index)}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => onSelect(food)}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-muted/60 active:bg-muted",
                  index === activeIndex && "bg-muted hover:bg-muted"
                )}
              >
                <FoodName food={food} />
                <span className="shrink-0 text-right leading-tight tabular-nums">
                  <span className="font-medium">{formatCalories(food.per100g.calories)} kcal</span>
                  <span className="block text-xs text-muted-foreground">por 100 g</span>
                </span>
              </li>
            </Fragment>
          ))}
        </ul>

        {customFoods.status === "error" && (
          <LoadError message="No pudimos leer tus alimentos." onRetry={customFoods.retry} />
        )}
        {catalog.status === "error" && (
          <LoadError
            message="No pudimos cargar la lista de alimentos. Podés usar los tuyos, crear uno o cargar los totales."
            onRetry={catalog.retry}
          />
        )}
        {hasQuery && catalog.status === "loading" && (
          <div role="status" className="flex flex-col gap-2 px-2 py-2">
            <span className="sr-only">Cargando alimentos</span>
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {hasQuery && catalog.status === "ready" && results.length === 0 && (
          <p className="px-2 py-6 text-center text-muted-foreground">
            No encontramos “{query.trim()}”. Podés crearlo con los valores de la etiqueta.
          </p>
        )}
        {!hasQuery && results.length === 0 && catalog.status !== "error" && (
          <p className="px-2 py-6 text-center text-muted-foreground">
            Escribí qué comiste y elegilo de la lista.
          </p>
        )}
      </div>

      <div className="-mx-4 -mb-4 grid grid-cols-2 gap-2 rounded-b-2xl border-t bg-muted/50 p-3">
        <Button type="button" variant="outline" className="px-2" onClick={onCreate}>
          <Plus />
          Crear alimento
        </Button>
        <Button type="button" variant="ghost" className="px-2" onClick={onManualEntry}>
          Cargar totales
        </Button>
      </div>
    </>
  );
}

function FoodName({ food }: { food: CatalogFood }) {
  const detail = food.source === "custom" ? "Tuyo" : getPreparation(food);
  return (
    <span className="min-w-0">
      <span className="line-clamp-3 break-words">{food.name}</span>
      {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
    </span>
  );
}
