import type { AiKeys } from "@/lib/ai/keys";
import { AI_PROVIDERS, type AiProviderId } from "@/lib/ai/providers/info";
import { analyzeWithGemini } from "@/lib/ai/providers/gemini";
import { analyzeWithOpenRouter } from "@/lib/ai/providers/openrouter";
import { analyzeWithGroq } from "@/lib/ai/providers/groq";
import {
  AnalyzeFoodError,
  ProviderError,
  type AnalyzeFoodInput,
  type ProviderCredentials,
  type ProviderErrorKind,
} from "@/lib/ai/types";
import type { RawFoodAnalysis } from "@/lib/ai/schema";
import type { FoodAnalysisResult } from "@/types/nutrition";

// Los tiempos incluyen subir la foto, que en una conexión móvil puede ser lento.
const TOTAL_BUDGET_MS = 90_000;
const PROVIDER_TIMEOUT_MS = 45_000;
const SINGLE_PROVIDER_TIMEOUT_MS = 60_000;

const RUNNERS: Record<
  AiProviderId,
  (input: AnalyzeFoodInput, credentials: ProviderCredentials) => Promise<RawFoodAnalysis>
> = {
  gemini: analyzeWithGemini,
  openrouter: analyzeWithOpenRouter,
  groq: analyzeWithGroq,
};

const ERROR_MESSAGES: Record<ProviderErrorKind, (provider: string) => string> = {
  "invalid-key": (provider) =>
    `${provider} rechazó tu clave. Revisala o reemplazala en Ajustes.`,
  forbidden: (provider) =>
    `${provider} rechazó el pedido: tu clave no tiene permiso o llegó a su límite de gasto. Revisala en Ajustes.`,
  quota: (provider) =>
    `Llegaste al límite de uso de ${provider}. Probá más tarde o agregá la clave de otro proveedor en Ajustes.`,
  unreadable: () =>
    "No pudimos interpretar el análisis de la foto. Probá con otra más clara y bien iluminada.",
  rejected: (provider) =>
    `${provider} rechazó el pedido o su modelo ya no está disponible. Configurá otro proveedor en Ajustes.`,
  "unsupported-region": (provider) =>
    `${provider} no está disponible en tu región. Configurá otro proveedor en Ajustes.`,
  timeout: () => "El análisis tardó demasiado. Probá de nuevo en unos minutos.",
  unavailable: (provider) =>
    `${provider} no pudo analizar la foto en este momento. Probá de nuevo en unos minutos.`,
  network: () => "No pudimos conectarnos. Revisá tu conexión a internet y probá de nuevo.",
};

// Si fallan varios proveedores se muestra un solo error: primero los que el
// usuario puede resolver, después los que solo piden esperar.
const ERROR_PRIORITY = Object.keys(ERROR_MESSAGES) as ProviderErrorKind[];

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
  apiKey: string,
  timeoutMs: number
): Promise<RawFoodAnalysis> {
  // El timer sigue activo hasta terminar de leer la respuesta, no solo los headers.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await RUNNERS[id](input, { apiKey, signal: controller.signal });
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    if (controller.signal.aborted) throw new ProviderError("timeout");
    // Una respuesta que no es JSON falla al leerla; lo demás es fetch sin conexión.
    throw new ProviderError(error instanceof SyntaxError ? "unreadable" : "network");
  } finally {
    clearTimeout(timer);
  }
}

/** Analiza la foto desde el navegador, con las claves propias del usuario. */
export async function analyzeFood(
  input: AnalyzeFoodInput,
  keys: AiKeys
): Promise<FoodAnalysisResult> {
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const failures: { provider: string; kind: ProviderErrorKind }[] = [];

  const configured = AI_PROVIDERS.flatMap(({ id, name }) => {
    const apiKey = keys[id];
    return apiKey ? [{ id, name, apiKey }] : [];
  });
  const maxTimeout =
    configured.length === 1 ? SINGLE_PROVIDER_TIMEOUT_MS : PROVIDER_TIMEOUT_MS;

  for (const [index, { id, name, apiKey }] of configured.entries()) {
    // Lo que queda se reparte entre los proveedores que faltan probar.
    const share = (deadline - Date.now()) / (configured.length - index);
    if (share <= 0) break;

    try {
      const raw = await runWithTimeout(id, input, apiKey, Math.min(maxTimeout, share));
      return toFoodAnalysisResult(raw);
    } catch (error) {
      const failure = error instanceof ProviderError ? error : new ProviderError("unavailable");
      console.warn(`[analyzeFood] ${name}: ${failure.message}`);
      failures.push({ provider: name, kind: failure.kind });
    }
  }

  for (const kind of ERROR_PRIORITY) {
    const failure = failures.find((item) => item.kind === kind);
    if (failure) throw new AnalyzeFoodError(ERROR_MESSAGES[kind](failure.provider));
  }
  throw new AnalyzeFoodError("Agregá una clave de IA en Ajustes para analizar tus fotos.");
}
