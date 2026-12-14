import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Campers Republic",
    short_name: "Campers Republic",
    description: "Honest camping gear guides, packing checklists and RV tips.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f1",
    theme_color: "#24422b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
