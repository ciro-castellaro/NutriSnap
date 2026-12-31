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

export function errorFromStatus(status: number): ProviderError {
  if (status === 401) return new ProviderError("invalid-key", status);
  if (status === 402 || status === 429) return new ProviderError("quota", status);
  return new ProviderError("unavailable", status);
}
