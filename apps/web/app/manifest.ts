import type { MetadataRoute } from "next";

// Installable PWA: Chrome needs name, start_url, a standalone display and 192/512 PNG icons; no service worker.
// Rename it to the challenge's product along with the metadata in layout.tsx.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hackathon",
    short_name: "Hackathon",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
