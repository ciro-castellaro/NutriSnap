const VIEWFINDER =
  "M14 32V22a8 8 0 0 1 8-8h10M68 14h10a8 8 0 0 1 8 8v10M86 68v10a8 8 0 0 1-8 8H68M32 86H22a8 8 0 0 1-8-8V68";
const SKIN =
  "M50 21c-8 0-12 6-14 15-2 8-9 13-9 23a23 21 0 0 0 46 0c0-10-7-15-9-23-2-9-6-15-14-15z";
const FLESH =
  "M50 27c-5 0-7.5 4-9 11-2 8-8.5 12-8.5 21a17.5 15.5 0 0 0 35 0c0-9-6.5-13-8.5-21-1.5-7-4-11-9-11z";

interface AppLogoProps {
  size: number;
  /** Redondeo de las esquinas, sobre 100. Con 0 el recorte lo hace el sistema. */
  radius?: number;
  /** Tamaño del dibujo respecto del ícono. */
  scale?: number;
}

/**
 * Logo de la app: una palta dentro del visor de una cámara. También se usa para
 * generar los íconos (app-icon.tsx), así que no puede depender de clases CSS.
 */
export function AppLogo({ size, radius = 22, scale = 1 }: AppLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <rect width="100" height="100" rx={radius} fill="#123524" />
      <g transform={`translate(50 50) scale(${scale}) translate(-50 -50)`}>
        <path
          d={VIEWFINDER}
          fill="none"
          stroke="#ffffff"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <g transform="rotate(18 50 50)">
          <path d={SKIN} fill="#5a9c36" />
          <path d={FLESH} fill="#e4efa0" />
          <circle cx="50" cy="58" r="10" fill="#8a4f2a" />
          <circle cx="46.5" cy="54.5" r="2.8" fill="#d9a77f" />
        </g>
      </g>
    </svg>
  );
}
