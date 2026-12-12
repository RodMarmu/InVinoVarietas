import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "InVinoVarietas",
        short_name: "InVino",
        description: "Ma cave à vin : scan d'étiquette, fiches, prix et valeur de la cave.",
        lang: "fr",
        theme_color: "#6d1431",
        background_color: "#f6f1ee",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    // En local, `vercel dev` sert /api ; on peut aussi pointer vers un déploiement.
    proxy: process.env.API_PROXY ? { "/api": process.env.API_PROXY } : undefined,
  },
});
