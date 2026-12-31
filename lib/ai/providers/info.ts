// Proveedores en el orden en que se prueban al analizar una foto.
export const AI_PROVIDERS = [
  { id: "gemini", name: "Gemini", keyUrl: "https://aistudio.google.com/apikey" },
  { id: "openrouter", name: "OpenRouter", keyUrl: "https://openrouter.ai/keys" },
  { id: "groq", name: "Groq", keyUrl: "https://console.groq.com/keys" },
] as const;

export type AiProvider = (typeof AI_PROVIDERS)[number];
export type AiProviderId = AiProvider["id"];
