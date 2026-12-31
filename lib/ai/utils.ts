import { foodAnalysisSchema, type RawFoodAnalysis } from "@/lib/ai/schema";
import { ProviderError } from "@/lib/ai/types";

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

export function errorFromStatus(status: number): ProviderError {
  if (status === 401) return new ProviderError("invalid-key", status);
  if (status === 403) return new ProviderError("forbidden", status);
  if (status === 402 || status === 429) return new ProviderError("quota", status);
  if (status >= 400 && status < 500 && !RETRYABLE_4XX.has(status)) {
    return new ProviderError("rejected", status);
  }
  return new ProviderError("unavailable", status);
}
