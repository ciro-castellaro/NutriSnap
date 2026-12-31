"use client";

import { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatFoodValue, isFoodValueText, parseFoodValue } from "@/lib/nutrition/food-values";

interface NumberFieldProps {
  label: string;
  value: number | null;
  max: number;
  /** Recibe null cuando el campo queda vacío. */
  onChange: (value: number | null) => void;
  onFocus?: () => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
}

export function NumberField({
  label,
  value,
  max,
  onChange,
  onFocus,
  placeholder,
  required,
  error,
}: NumberFieldProps) {
  const id = useId();
  const errorId = useId();
  // Mientras se escribe se muestra el texto tal cual ("12,"), no el número.
  const [draft, setDraft] = useState<string | null>(null);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const text = event.target.value.trim();
    if (!isFoodValueText(text)) return;
    setDraft(text);
    onChange(parseFoodValue(text, max));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {/* type="number" descarta la coma decimal en algunos navegadores. */}
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        className="tabular-nums"
        placeholder={placeholder}
        aria-required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        value={draft ?? (value === null ? "" : formatFoodValue(value))}
        onChange={handleChange}
        onFocus={(event) => {
          // Así lo que se escribe reemplaza el valor anterior en vez de sumarse.
          event.currentTarget.select();
          onFocus?.();
        }}
        onBlur={() => setDraft(null)}
      />
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
