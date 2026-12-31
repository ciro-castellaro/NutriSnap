import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    lang: "es-AR",
    name: "NutriSnap",
    short_name: "NutriSnap",
    description: "Registrá tus comidas y estimá calorías con una foto.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0e1510",
    theme_color: "#0e1510",
    icons: [
      { src: "/icon-192", sizes: "192x192", type: "image/png" },
      { src: "/icon-512", sizes: "512x512", type: "image/png" },
      {
        src: "/icon-512-maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
