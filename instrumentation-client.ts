import { config } from "zod";

// Zod prueba si puede usar eval para acelerar las validaciones. La política de
// seguridad (ver next.config.ts) lo bloquea y cada intento ensucia la consola.
config({ jitless: true });
