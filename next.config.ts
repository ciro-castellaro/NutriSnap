import type { NextConfig } from "next";

// Los únicos servidores externos con los que habla el navegador. Al agregar un
// proveedor en lib/ai/providers hay que sumar su origen acá.
const AI_PROVIDER_ORIGINS = [
  "https://generativelanguage.googleapis.com",
  "https://openrouter.ai",
  "https://api.groq.com",
];

// React usa eval en desarrollo para mostrar mejor los errores.
const DEV_SCRIPT_SOURCES = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";

// Las claves de IA están en localStorage: esto limita qué podría hacer un script
// inyectado y a dónde podría mandarlas.
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  // Next incluye scripts inline distintos en cada página. Como son estáticas no se
  // puede usar un nonce, así que hace falta 'unsafe-inline'.
  `script-src 'self' 'unsafe-inline'${DEV_SCRIPT_SOURCES}`,
  // Bloquea igual los inline en atributos (onerror, onclick): React no los usa.
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${AI_PROVIDER_ORIGINS.join(" ")}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// Sacar la foto usa la cámara del sistema (input con capture), que no necesita permiso.
const BLOCKED_FEATURES = [
  "camera",
  "microphone",
  "geolocation",
  "display-capture",
  "payment",
  "usb",
  "serial",
  "hid",
  "bluetooth",
  "midi",
];

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Solo el origen, nunca la ruta: Google lo usa para validar las claves de Gemini
  // que el usuario haya restringido a este sitio.
  { key: "Referrer-Policy", value: "strict-origin" },
  {
    key: "Permissions-Policy",
    value: BLOCKED_FEATURES.map((feature) => `${feature}=()`).join(", "),
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Permite probar la app desde el celular por la IP de red local en desarrollo.
  // Se define en .env.local (no se commitea) para no hardcodear la IP en el repo.
  allowedDevOrigins: process.env.DEV_LAN_IP ? [process.env.DEV_LAN_IP] : undefined,
  async headers() {
    return [
      { source: "/(.*)", headers: SECURITY_HEADERS },
      {
        // El nombre incluye un hash del contenido: nunca hace falta volver a pedirlo.
        source: "/foods/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
