import type { AiKeys } from "@/lib/ai/keys";
import { AI_PROVIDERS, type AiProviderId } from "@/lib/ai/providers/info";
import { analyzeWithGemini, GEMINI_MODELS } from "@/lib/ai/providers/gemini";
import { analyzeWithOpenRouter, OPENROUTER_MODELS } from "@/lib/ai/providers/openrouter";
import { analyzeWithGroq, GROQ_MODELS } from "@/lib/ai/providers/groq";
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
  {
    models: readonly string[];
    run: (input: AnalyzeFoodInput, credentials: ProviderCredentials) => Promise<RawFoodAnalysis>;
  }
> = {
  gemini: { models: GEMINI_MODELS, run: analyzeWithGemini },
  openrouter: { models: OPENROUTER_MODELS, run: analyzeWithOpenRouter },
  groq: { models: GROQ_MODELS, run: analyzeWithGroq },
};

// Fallas pasajeras, las únicas que se reintentan. Van de la más a la menos clara, para
// mostrar una sola.
const TEMPORARY: ProviderErrorKind[] = ["unavailable", "rate-limited", "timeout", "network"];

// Fallas de un modelo que otro del mismo proveedor puede no tener.
const MODEL_SPECIFIC: ProviderErrorKind[] = ["quota", "rate-limited", "rejected"];

// Qué falla representa a un proveedor con varios modelos: las de la clave valen para
// todos, y mientras quede una pasajera todavía puede responder.
const PROVIDER_PRIORITY: ProviderErrorKind[] = [
  "invalid-key",
  "forbidden",
  "unsupported-region",
  ...TEMPORARY,
  "quota",
  "unreadable",
  "rejected",
];

// El tiempo incluye subir la foto: no se sabe si la demora es del proveedor.
const TIMEOUT_TITLE = "El análisis tarda demasiado";
const TIMEOUT_DETAIL = "Puede ser tu conexión o el proveedor de IA. Tu foto está bien.";

// Si fallan varios proveedores se muestra un solo error, en este orden: primero los
// que el usuario puede resolver, después los que solo piden esperar. La foto se señala
// solo si no hubo otra causa.
const ERROR_PRIORITY: ProviderErrorKind[] = [
  "invalid-key",
  "forbidden",
  "quota",
  "rejected",
  "unsupported-region",
  ...TEMPORARY,
  "unreadable",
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
      return new AnalyzeFoodError(
        TIMEOUT_TITLE,
        `${TIMEOUT_DETAIL} Probá de nuevo en unos minutos.`,
        false
      );
    case "unavailable":
      return new AnalyzeFoodError(
        `${provider} está saturado`,
        hasBackupKeys
          ? "Tu foto está bien. Probá de nuevo en unos minutos."
          : "Tu foto está bien. Probá de nuevo en unos minutos o agregá la clave de otro proveedor en Ajustes.",
        false
      );
    case "rate-limited":
      return new AnalyzeFoodError(
        `Demasiados pedidos seguidos a ${provider}`,
        "Tu foto está bien. Esperá un minuto y probá de nuevo.",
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
  { apiKey, signal, model }: ProviderCredentials
): Promise<RawFoodAnalysis> {
  // El timer sigue activo hasta terminar de leer la respuesta, no solo los headers.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, ATTEMPT_TIMEOUT_MS);
  signal.addEventListener("abort", abort);
  try {
    return await RUNNERS[id].run(input, { apiKey, signal: controller.signal, model });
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

interface ProviderState {
  id: AiProviderId;
  name: string;
  apiKey: string;
  /** La última falla de cada modelo. */
  failures: Map<string, ProviderErrorKind>;
  /** Las fallas de la última vuelta. */
  latest: ProviderErrorKind[];
}

function getFailure({ failures }: ProviderState): ProviderErrorKind | undefined {
  const kinds = [...failures.values()];
  return PROVIDER_PRIORITY.find((kind) => kinds.includes(kind));
}

// La que se le muestra al usuario: entre las pasajeras vale la de la última vuelta.
function getShownFailure(provider: ProviderState): ProviderErrorKind | undefined {
  const kind = getFailure(provider);
  if (!kind || !TEMPORARY.includes(kind)) return kind;
  return TEMPORARY.find((item) => provider.latest.includes(item)) ?? kind;
}

function describeRetry(pending: ProviderState[]): Pick<AnalysisRetry, "reason" | "detail"> {
  const shown = pending.map(getShownFailure);
  const kind = TEMPORARY.find((item) => shown.includes(item));
  const [first, ...others] = pending.filter((_, index) => shown[index] === kind);
  switch (kind) {
    case "unavailable":
      return {
        reason: others.length
          ? "Los proveedores de IA están saturados"
          : `${first.name} está saturado`,
        detail: "Tu foto está bien: el problema es del proveedor de IA. Seguimos probando.",
      };
    case "rate-limited":
      return {
        reason: `Demasiados pedidos seguidos a ${first.name}`,
        detail: "Tu foto está bien: hay que esperar un momento. Seguimos probando.",
      };
    case "network":
      return {
        reason: "Se cortó la conexión",
        detail: "Revisá tu conexión a internet. Seguimos probando.",
      };
    default:
      return { reason: TIMEOUT_TITLE, detail: TIMEOUT_DETAIL };
  }
}

/** Analiza la foto desde el navegador, con las claves propias del usuario. */
export async function analyzeFood(
  input: AnalyzeFoodInput,
  keys: AiKeys,
  { signal, onRetry }: AnalyzeFoodOptions
): Promise<FoodAnalysisResult> {
  signal.throwIfAborted();
  const startLimit = Date.now() + START_LIMIT_MS;

  const configured = AI_PROVIDERS.flatMap(({ id, name }): ProviderState[] => {
    const apiKey = keys[id];
    return apiKey ? [{ id, name, apiKey, failures: new Map(), latest: [] }] : [];
  });

  // Cada vuelta prueba un proveedor atrás de otro, sin esperar. Solo si ninguno
  // pudo se espera, y se repite con los que tuvieron una falla pasajera.
  let pending = configured;
  for (let retry = 0; ; retry++) {
    for (const provider of pending) {
      const { id, name, apiKey, failures } = provider;
      provider.latest = [];
      const models = RUNNERS[id].models.filter((model) => {
        const failure = failures.get(model);
        return !failure || TEMPORARY.includes(failure);
      });
      // Los reintentos alternan entre los modelos que siguen en carrera. Si el que toca
      // llegó a un límite o no está disponible, el otro se prueba en el momento.
      const first = retry % models.length;
      for (const model of [...models.slice(first), ...models.slice(0, first)]) {
        if (Date.now() >= startLimit) break;
        try {
          return toFoodAnalysisResult(await runWithTimeout(id, input, { apiKey, signal, model }));
        } catch (error) {
          signal.throwIfAborted();
          const failure = error instanceof ProviderError ? error : new ProviderError("unavailable");
          console.warn(`[analyzeFood] ${name} (${model}): ${failure.message}`);
          failures.set(model, failure.kind);
          provider.latest.push(failure.kind);
          if (!MODEL_SPECIFIC.includes(failure.kind)) break;
        }
      }
    }

    pending = pending.filter((provider) => {
      const kind = getFailure(provider);
      return kind !== undefined && TEMPORARY.includes(kind);
    });
    // Si de entrada nadie respondió no hay conexión, y no se insiste.
    const offline =
      retry === 0 && configured.every(({ latest }) => latest.every((kind) => kind === "network"));
    const outOfTime = Date.now() + RETRY_DELAY_MS >= startLimit;
    if (pending.length === 0 || retry === MAX_RETRIES || offline || outOfTime) break;

    onRetry({ ...describeRetry(pending), retry: retry + 1, maxRetries: MAX_RETRIES });
    await wait(RETRY_DELAY_MS, signal);
  }

  for (const kind of ERROR_PRIORITY) {
    const provider = configured.find((item) => getShownFailure(item) === kind);
    if (provider) throw toAnalyzeFoodError(kind, provider.name, configured.length > 1);
  }
  throw new AnalyzeFoodError(
    "Falta tu clave de IA",
    "Agregá una clave en Ajustes para analizar tus fotos.",
    true
  );
}
