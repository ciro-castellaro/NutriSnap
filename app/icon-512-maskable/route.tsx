import { ImageResponse } from "next/og";

export const contentType = "image/png";
export const dynamic = "force-static";

// Los íconos "maskable" necesitan que el contenido visible quede dentro de una
// zona segura (~80% central), porque el sistema operativo puede recortar el
// resto con formas distintas (círculo, squircle, etc.).
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a0a0a",
          color: "#ffffff",
          fontSize: 190,
          fontWeight: 700,
          fontFamily: "sans-serif",
        }}
      >
        N
      </div>
    ),
    { width: 512, height: 512 }
  );
}
