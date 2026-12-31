import { appIconResponse } from "@/components/app-icon";

export const contentType = "image/png";
export const dynamic = "force-static";

// Los íconos "maskable" necesitan que el contenido visible quede dentro de una
// zona segura (~80% central), porque el sistema operativo puede recortar el
// resto con formas distintas (círculo, squircle, etc.).
export function GET() {
  return appIconResponse({ size: 512, scale: 0.78 });
}
