import { ImageResponse } from "next/og";
import { AppLogo } from "@/components/app-logo";

interface AppIconOptions {
  size: number;
  radius?: number;
  scale?: number;
}

/** Ícono de la app como PNG, para el sistema operativo. */
export function appIconResponse({ size, radius = 0, scale }: AppIconOptions) {
  return new ImageResponse(<AppLogo size={size} radius={radius} scale={scale} />, {
    width: size,
    height: size,
  });
}
