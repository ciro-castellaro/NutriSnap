import { analyzeWithOpenAICompatible } from "@/lib/ai/providers/openai-compatible";
import type { AnalyzeFoodInput, ProviderCredentials } from "@/lib/ai/types";

export const GROQ_MODELS = ["qwen/qwen3.8-27b"];

export function analyzeWithGroq(input: AnalyzeFoodInput, credentials: ProviderCredentials) {
  return analyzeWithOpenAICompatible(input, {
    ...credentials,
    baseUrl: "https://api.groq.com/openai/v1",
  });
}
