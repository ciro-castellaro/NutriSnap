import { analyzeWithOpenAICompatible } from "@/lib/ai/providers/openai-compatible";
import type { AnalyzeFoodInput, ProviderCredentials } from "@/lib/ai/types";

export function analyzeWithGroq(input: AnalyzeFoodInput, credentials: ProviderCredentials) {
  return analyzeWithOpenAICompatible(input, {
    ...credentials,
    baseUrl: "https://api.groq.com/openai/v1",
    model: "qwen/qwen3.8-27b",
  });
}
