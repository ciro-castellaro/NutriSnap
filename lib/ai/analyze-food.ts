import type { AiKeys } from "@/lib/ai/keys";
import { AI_PROVIDERS, type AiProviderId } from "@/lib/ai/providers/info";
import { analyzeWithGemini } from "@/lib/ai/providers/gemini";
import { analyzeWithOpenRouter } from "@/lib/ai/providers/openrouter";
import { analyzeWithGroq } from "@/lib/ai/providers/groq";
import {
  AnalyzeFoodError,
  ProviderError,
  type AnalysisRetry,
  type AnalyzeFoodInput,
  type ProviderCredentials,
  type ProviderErrorKind,
} from "@/lib/ai/types";
import type { RawFoodAnalysis } from "@/lib/ai/schema";
import type { FoodAnalysisResult } from "@/types/nutrition";

// Incluye subir la foto, que en una conexión móvil puede ser lento.
const ATTEMPT_TIMEOUT_MS = 60_000;
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5_000;
// Pasado este tiempo no arranca ningún intento nuevo; el que está en curso termina.
const START_LIMIT_MS = 180_000;

const RUNNERS: Record<
  AiProviderId,
  (input: AnalyzeFoodInput, credentials: ProviderCredentials) => Promise<RawFoodAnalysis>
> = {
  gemini: analyzeWithGemini,
  openrouter: analyzeWithOpenRouter,
  groq: analyzeWithGroq,
};

// Fallas pasajeras del proveedor: son las únicas que se reintentan.
type TemporaryKind = Extract<ProviderErrorKind, "timeout" | "unavailable">;

function isTemporary(kind: ProviderErrorKind): kind is TemporaryKind {
  return kind === "timeout" || kind === "unavailable";
}

function describeTemporary(kind: TemporaryKind, provider: string): string {
  return kind === "timeout"
    ? `${provider} tarda demasiado en responder`
    : `${provider} está saturado`;
}

// Si fallan varios proveedores se muestra un solo error, en este orden: primero los
// que el usuario puede resolver, después los que solo piden esperar.
const ERROR_PRIORITY: ProviderErrorKind[] = [
  "invalid-key",
  "forbidden",
  "quota",
  "unreadable",
  "rejected",
  "unsupported-region",
  "timeout",
  "unavailable",
  "network",
];

function toAnalyzeFoodError(
  kind: ProviderErrorKind,
  provider: string,
  hasBackupKeys: boolean
): AnalyzeFoodError {
  switch (kind) {
    case "invalid-key":
      return new AnalyzeFoodError(
        `Revisá tu clave de ${provider}`,
        `${provider} rechazó tu clave. Corregila o reemplazala en Ajustes.`,
        true
      );
    case "forbidden":
      return new AnalyzeFoodError(
        `Revisá tu clave de ${provider}`,
        `${provider} rechazó el pedido: tu clave no tiene permiso o llegó a su límite de gasto.`,
        true
      );
    case "quota":
      return new AnalyzeFoodError(
        `Tu clave de ${provider} llegó a su límite`,
        "Probá más tarde o agregá la clave de otro proveedor en Ajustes.",
        true
      );
    case "unreadable":
      return new AnalyzeFoodError(
        "No pudimos analizar la foto",
        "No pudimos interpretar el resultado. Probá con una foto más clara y bien iluminada.",
        false
      );
    case "rejected":
      return new AnalyzeFoodError(
        `${provider} rechazó el pedido`,
        "Puede que su modelo ya no esté disponible. Configurá otro proveedor en Ajustes.",
        true
      );
    case "unsupported-region":
      return new AnalyzeFoodError(
        `${provider} no está disponible en tu región`,
        "Configurá otro proveedor en Ajustes.",
        true
      );
    case "timeout":
    case "unavailable":
      return new AnalyzeFoodError(
        describeTemporary(kind, provider),
        hasBackupKeys
          ? "Tu foto está bien. Probá de nuevo en unos minutos."
          : "Tu foto está bien. Probá de nuevo en unos minutos o agregá la clave de otro proveedor en Ajustes.",
        false
      );
    case "network":
      return new AnalyzeFoodError(
        "No pudimos conectarnos",
        "Revisá tu conexión a internet y probá de nuevo.",
        false
      );
  }
}

function toFoodAnalysisResult(raw: RawFoodAnalysis): FoodAnalysisResult {
  return {
    foods: raw.foods.map((food) => ({
      name: food.name,
      grams: food.estimated_grams,
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      confidence: food.confidence,
    })),
    total: raw.total,
  };
}

async function runWithTimeout(
  id: AiProviderId,
  input: AnalyzeFoodInput,
  { apiKey, signal, retry }: ProviderCredentials
): Promise<RawFoodAnalysis> {
  // El timer sigue activo hasta terminar de leer la respuesta, no solo los headers.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ATTEMPT_TIMEOUT_MS);
  signal.addEventListener("abort", abort);
  try {
    return await RUNNERS[id](input, { apiKey, signal: controller.signal, retry });
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) throw new ProviderError("timeout");
    // Una respuesta que no es JSON falla al leerla; lo demás es fetch sin conexión.
    throw new ProviderError(error instanceof SyntaxError ? "unreadable" : "network");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

interface AnalyzeFoodOptions {
  /** Al abortar se cortan los pedidos y las esperas, y la promesa se rechaza. */
  signal: AbortSignal;
  onRetry: (retry: AnalysisRetry) => void;
}

/** Analiza la foto desde el navegador, con las claves propias del usuario. */
export async function analyzeFood(
  input: AnalyzeFoodInput,
  keys: AiKeys,
  { signal, onRetry }: AnalyzeFoodOptions
): Promise<FoodAnalysisResult> {
  signal.throwIfAborted();
  const startLimit = Date.now() + START_LIMIT_MS;
  // La última falla de cada proveedor.
  const failures = new Map<AiProviderId, { provider: string; kind: ProviderErrorKind }>();

  const configured = AI_PROVIDERS.flatMap(({ id, name }) => {
    const apiKey = keys[id];
    return apiKey ? [{ id, name, apiKey }] : [];
  });

  // Cada vuelta prueba un proveedor atrás de otro, sin esperar. Solo si ninguno
  // pudo se espera, y se repite con los que tuvieron una falla pasajera.
  let pending = configured;
  for (let retry = 0; ; retry++) {
    for (const { id, name, apiKey } of pending) {
      if (Date.now() >= startLimit) break;
      try {
        return toFoodAnalysisResult(await runWithTimeout(id, input, { apiKey, signal, retry }));
      } catch (error) {
        signal.throwIfAborted();
        const failure = error instanceof ProviderError ? error : new ProviderError("unavailable");
        console.warn(`[analyzeFood] ${name}: ${failure.message}`);
        failures.set(id, { provider: name, kind: failure.kind });
      }
    }

    const reasons: string[] = [];
    pending = pending.filter(({ id, name }) => {
      const kind = failures.get(id)?.kind;
      if (!kind || !isTemporary(kind)) return false;
      reasons.push(describeTemporary(kind, name));
      return true;
    });
    const outOfTime = Date.now() + RETRY_DELAY_MS >= startLimit;
    if (pending.length === 0 || retry === MAX_RETRIES || outOfTime) break;

    onRetry({
      reason: reasons.length === 1 ? reasons[0] : "Los proveedores de IA están saturados",
      retry: retry + 1,
      maxRetries: MAX_RETRIES,
    });
    await wait(RETRY_DELAY_MS, signal);
  }

  for (const kind of ERROR_PRIORITY) {
    const failure = [...failures.values()].find((item) => item.kind === kind);
    if (failure) throw toAnalyzeFoodError(kind, failure.provider, configured.length > 1);
  }
  throw new AnalyzeFoodError(
    "Falta tu clave de IA",
    "Agregá una clave en Ajustes para analizar tus fotos.",
    true
  );
}
