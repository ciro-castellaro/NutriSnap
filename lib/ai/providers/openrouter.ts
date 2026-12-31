import { analyzeWithOpenAICompatible } from "@/lib/ai/providers/openai-compatible";
import type { AnalyzeFoodInput, ProviderCredentials } from "@/lib/ai/types";

export function analyzeWithOpenRouter(input: AnalyzeFoodInput, credentials: ProviderCredentials) {
  return analyzeWithOpenAICompatible(input, {
    ...credentials,
    baseUrl: "https://openrouter.ai/api/v1",
    model: "google/gemma-4-31b-it:free",
  });
}
