import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kumaş Dükkanı",
    short_name: "Kumaş",
    description: "Koltuk kumaşını 3D modelde ve fotoğrafta deneyin.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f3eee7",
    theme_color: "#241c16",
    lang: "tr",
    orientation: "any",
    categories: ["business", "lifestyle"],
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
