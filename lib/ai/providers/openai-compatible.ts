import type { RawFoodAnalysis } from "@/lib/ai/schema";
import { FOOD_ANALYSIS_PROMPT } from "@/lib/ai/prompt";
import {
  ProviderError,
  type AnalyzeFoodInput,
  type ProviderCredentials,
} from "@/lib/ai/types";
import { errorFromStatus, parseFoodAnalysis } from "@/lib/ai/utils";

interface OpenAICompatibleOptions extends ProviderCredentials {
  baseUrl: string;
}

export async function analyzeWithOpenAICompatible(
  input: AnalyzeFoodInput,
  { baseUrl, model, apiKey, signal }: OpenAICompatibleOptions
): Promise<RawFoodAnalysis> {
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: FOOD_ANALYSIS_PROMPT },
            {
              type: "image_url",
              image_url: { url: `data:${input.mimeType};base64,${input.base64}` },
            },
          ],
        },
      ],
    }),
    signal,
  });

  if (!response.ok) {
    // Groq responde 400 cuando el modelo no logró generar un JSON válido.
    const body = await response.text();
    if (body.includes("json_validate_failed")) {
      throw new ProviderError("unreadable", response.status);
    }
    throw errorFromStatus(response.status, body);
  }

  const data = await response.json();
  const choice = data?.choices?.[0];

  // OpenRouter puede responder 200 y traer el error adentro del cuerpo.
  const error = data?.error ?? choice?.error;
  if (error) throw errorFromStatus(Number(error.code) || 502, JSON.stringify(error));

  return parseFoodAnalysis(choice?.message?.content);
}
