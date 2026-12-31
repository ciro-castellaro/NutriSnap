import { appIconResponse } from "@/components/app-icon";

export const contentType = "image/png";
export const dynamic = "force-static";

export function GET() {
  return appIconResponse({ size: 192, radius: 22 });
}
