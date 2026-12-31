import { foodAnalysisSchema, type RawFoodAnalysis } from "@/lib/ai/schema";
import { ProviderError, type ProviderErrorKind } from "@/lib/ai/types";

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced ? fenced[1] : text).trim();
}

export function parseFoodAnalysis(text: unknown): RawFoodAnalysis {
  if (typeof text !== "string") throw new ProviderError("unreadable");
  try {
    return foodAnalysisSchema.parse(JSON.parse(extractJson(text)));
  } catch {
    throw new ProviderError("unreadable");
  }
}

// Timeout del lado del proveedor, y falta de capacidad en Groq (498).
const RETRYABLE_4XX: ReadonlySet<number> = new Set([408, 425, 498]);

// Un 429 puede ser pasajero. Se distingue por marcas fijas del cuerpo: el quotaId de
// Gemini (PerMinute, PerDay), el mensaje de Groq (per minute, per day) y el
// limit_source o el mensaje de OpenRouter. Si nombra el límite diario, gana ese.
function kindOf429(body: string): ProviderErrorKind {
  if (/rate-limited upstream|upstream_provider_shared_pool/i.test(body)) return "unavailable";
  if (/per[ _-]?day/i.test(body)) return "quota";
  return /per[ _-]?min/i.test(body) ? "rate-limited" : "quota";
}

/** El cuerpo solo se usa para reconocer el error: nunca se muestra ni se registra. */
export function errorFromStatus(status: number, body: string): ProviderError {
  if (status === 401) return new ProviderError("invalid-key", status);
  if (status === 403) return new ProviderError("forbidden", status);
  if (status === 402) return new ProviderError("quota", status);
  if (status === 429) return new ProviderError(kindOf429(body), status);
  if (status >= 400 && status < 500 && !RETRYABLE_4XX.has(status)) {
    return new ProviderError("rejected", status);
  }
  return new ProviderError("unavailable", status);
}
