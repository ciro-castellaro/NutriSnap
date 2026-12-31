"use client";

import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { isValidKeyFormat, removeAiKey, saveAiKey, useAiKeys } from "@/lib/ai/keys";
import { AI_PROVIDERS, type AiProvider } from "@/lib/ai/providers/info";

const STORAGE_ERROR =
  "Tu navegador no permite guardar datos en este dispositivo. Revisá si estás en modo privado.";

export function AiKeysSection() {
  const keys = useAiKeys();

  return (
    <section id="ai-keys" className="flex scroll-mt-[calc(4.5rem+env(safe-area-inset-top))] flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Claves de IA</h2>
        <p className="text-sm text-muted-foreground">
          Las fotos se analizan con tu propia clave. Con una sola alcanza y Gemini es la más
          simple de conseguir. Si cargás varias, se usa la siguiente cuando una falla.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col divide-y">
          {AI_PROVIDERS.map((provider) => (
            <ProviderKey
              key={provider.id}
              provider={provider}
              configured={keys ? Boolean(keys[provider.id]) : null}
            />
          ))}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Tus claves se guardan solo en este dispositivo. Las fotos que analizás se envían
        directamente a los proveedores que configuraste, que las procesan según sus propias
        condiciones.
      </p>
    </section>
  );
}

interface ProviderKeyProps {
  provider: AiProvider;
  /** null mientras todavía no se leyó el almacenamiento del dispositivo. */
  configured: boolean | null;
}

function ProviderKey({ provider, configured }: ProviderKeyProps) {
  const [value, setValue] = useState("");
  const [replacing, setReplacing] = useState(false);
  const inputId = `ai-key-${provider.id}`;

  function closeForm() {
    setValue("");
    setReplacing(false);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const key = value.trim();
    if (!isValidKeyFormat(key)) {
      toast.error("La clave no puede tener espacios ni caracteres especiales. Copiala de nuevo.");
      return;
    }
    if (!saveAiKey(provider.id, key)) {
      toast.error(STORAGE_ERROR);
      return;
    }
    toast.success(`Clave de ${provider.name} guardada`);
    closeForm();
  }

  function handleRemove() {
    if (!removeAiKey(provider.id)) {
      toast.error(STORAGE_ERROR);
      return;
    }
    toast.success(`Clave de ${provider.name} eliminada`);
    closeForm();
  }

  return (
    <div className="flex flex-col gap-2 pt-4 pb-1 first:pt-0 last:pb-0">
      <div className="flex min-h-5 items-center gap-2">
        <Label htmlFor={configured && !replacing ? undefined : inputId}>{provider.name}</Label>
        {provider.id === "gemini" && <Badge variant="secondary">Recomendada</Badge>}
        {configured && (
          <Badge variant="outline" className="ml-auto">
            <Check className="text-primary" />
            Configurada
          </Badge>
        )}
      </div>

      {configured && !replacing ? (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            aria-label={`Reemplazar la clave de ${provider.name}`}
            onClick={() => setReplacing(true)}
          >
            Reemplazar
          </Button>
          <Button
            variant="destructive"
            className="flex-1"
            aria-label={`Quitar la clave de ${provider.name}`}
            onClick={handleRemove}
          >
            Quitar
          </Button>
        </div>
      ) : (
        // El input no lleva "name" para que la clave nunca viaje en un envío nativo del form.
        <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
          <Input
            id={inputId}
            type="password"
            className={replacing ? "basis-full" : "flex-1"}
            placeholder={replacing ? "Clave nueva" : "Pegá tu clave"}
            // No es una contraseña del usuario: que ni el navegador ni los gestores la
            // autocompleten u ofrezcan guardarla.
            autoComplete="new-password"
            data-1p-ignore
            data-bwignore
            data-lpignore="true"
            data-form-type="other"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus={replacing}
            disabled={configured === null}
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
          <Button type="submit" className={cn(replacing && "flex-1")} disabled={!value.trim()}>
            Guardar
          </Button>
          {replacing && (
            <Button type="button" variant="outline" className="flex-1" onClick={closeForm}>
              Cancelar
            </Button>
          )}
        </form>
      )}

      <a
        href={provider.keyUrl}
        target="_blank"
        rel="noreferrer"
        className="inline-flex w-fit items-center min-h-11 gap-1 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Conseguir una clave de {provider.name}
        <ExternalLink className="size-3" />
      </a>
    </div>
  );
}
