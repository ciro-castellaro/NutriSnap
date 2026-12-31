export interface AnalyzeFoodInput {
  base64: string;
  mimeType: string;
}

export interface ProviderCredentials {
  apiKey: string;
  signal: AbortSignal;
  /** Número de reintento; 0 en el primer intento. */
  retry: number;
}

export type ProviderErrorKind =
  | "invalid-key"
  | "forbidden"
  | "quota"
  | "unreadable"
  | "rejected"
  | "unsupported-region"
  | "timeout"
  | "unavailable"
  | "network";

/** Falla de un proveedor. No lleva la respuesta original: podría citar la clave. */
export class ProviderError extends Error {
  constructor(
    readonly kind: ProviderErrorKind,
    readonly status?: number
  ) {
    super(status ? `${kind} (${status})` : kind);
    this.name = "ProviderError";
  }
}

/** Aviso de que el análisis espera para volver a intentar. */
export interface AnalysisRetry {
  /** Qué pasó, ej. "Gemini está saturado". */
  reason: string;
  retry: number;
  maxRetries: number;
}

/** Error final del análisis, con los textos para mostrarle al usuario. */
export class AnalyzeFoodError extends Error {
  constructor(
    readonly title: string,
    message: string,
    /** Si se resuelve en Ajustes, con las claves de IA. */
    readonly fixInSettings: boolean
  ) {
    super(message);
    this.name = "AnalyzeFoodError";
  }
}
