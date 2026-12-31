export interface AnalyzeFoodInput {
  base64: string;
  mimeType: string;
}

export interface ProviderCredentials {
  apiKey: string;
  signal: AbortSignal;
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

/** Error final del análisis, con un mensaje para mostrarle al usuario. */
export class AnalyzeFoodError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnalyzeFoodError";
  }
}
