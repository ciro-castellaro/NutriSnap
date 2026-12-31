import type { RawFoodAnalysis } from "@/lib/ai/schema";
import { FOOD_ANALYSIS_PROMPT } from "@/lib/ai/prompt";
import {
  ProviderError,
  type AnalyzeFoodInput,
  type ProviderCredentials,
} from "@/lib/ai/types";
import { errorFromStatus, parseFoodAnalysis } from "@/lib/ai/utils";

// En orden de preferencia. La saturación y los límites de uso son por modelo.
export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];

// Por defecto 3.8 razona más de lo que hace falta acá, y tarda más. Flash-Lite ya
// usa el mínimo.
const THINKING_CONFIG: Record<string, { thinkingLevel: string }> = {
  "gemini-3.8-flash": { thinkingLevel: "LOW" },
};

export async function analyzeWithGemini(
  input: AnalyzeFoodInput,
  { apiKey, signal, model }: ProviderCredentials
): Promise<RawFoodAnalysis> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: FOOD_ANALYSIS_PROMPT },
            { inline_data: { mime_type: input.mimeType, data: input.base64 } },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        thinkingConfig: THINKING_CONFIG[model],
      },
    }),
    signal,
  });

  if (!response.ok) {
    // Gemini responde 400 (no 401) a una clave inválida o vencida, y 403 a una
    // bloqueada o sin permisos.
    const body = await response.text();
    if (response.status === 403 || body.includes("API_KEY_INVALID")) {
      throw new ProviderError("invalid-key", response.status);
    }
    if (body.includes("location is not supported")) {
      throw new ProviderError("unsupported-region", response.status);
    }
    throw errorFromStatus(response.status, body);
  }

  const data = await response.json();
  return parseFoodAnalysis(data?.candidates?.[0]?.content?.parts?.[0]?.text);
}
