import type { MetadataRoute } from "next";

// Installable PWA: Chrome needs name, start_url, a standalone display and 192/512 PNG icons; no service worker.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fogo à Vista",
    short_name: "Fogo à Vista",
    start_url: "/",
    display: "standalone",
    background_color: "#faf6ef",
    theme_color: "#3e5c3a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
