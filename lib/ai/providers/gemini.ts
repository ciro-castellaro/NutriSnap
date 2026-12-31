import type { RawFoodAnalysis } from "@/lib/ai/schema";
import { FOOD_ANALYSIS_PROMPT } from "@/lib/ai/prompt";
import {
  ProviderError,
  type AnalyzeFoodInput,
  type ProviderCredentials,
} from "@/lib/ai/types";
import { errorFromStatus, parseFoodAnalysis } from "@/lib/ai/utils";

const MODEL = "gemini-3.8-flash";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export async function analyzeWithGemini(
  input: AnalyzeFoodInput,
  { apiKey, signal }: ProviderCredentials
): Promise<RawFoodAnalysis> {
  const response = await fetch(ENDPOINT, {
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
      generationConfig: { responseMimeType: "application/json" },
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
    throw errorFromStatus(response.status);
  }

  const data = await response.json();
  return parseFoodAnalysis(data?.candidates?.[0]?.content?.parts?.[0]?.text);
}
