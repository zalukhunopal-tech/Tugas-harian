import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  base: "/",
  plugins: [
    react(),
    VitePWA({
      // "prompt": versi baru diunduh diam-diam, lalu aplikasi menampilkan "Versi baru siap" (lib/pembaruanAplikasi.ts).
      registerType: "prompt",
      includeAssets: ["icon.svg", "apple-touch-icon.png", "pwa-192x192.png", "pwa-512x512.png"],
      manifest: {
        id: "/",
        name: "Catatan Keuangan Harian",
        short_name: "Keuangan",
        description:
          "Aplikasi pencatatan keuangan harian, pelacakan aset (emas, kripto, JMO, investasi), anggaran, dan sinkronisasi Google Sheets.",
        theme_color: "#060a18",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Service worker baru menunggu sampai pengguna mengetuk "Muat ulang" (atau aplikasi dibuka lagi).
        skipWaiting: false,
        clientsClaim: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,woff,woff2}"],
        // Wallpaper tokoh besar (sekitar 80 KB per gambar), jadi tidak ikut dipasang sekaligus: hanya yang pernah dipilih
        // disimpan untuk mode offline.
        // Mesin OCR scan struk (ocr/, sekitar 19 MB) tidak ikut dipasang sekaligus; disimpan saat pertama dipakai.
        globIgnores: ["**/wallpaper-*.webp", "**/ocr/**"],
        runtimeCaching: [
          {
            urlPattern: /\/ocr\/[^/]+\.(js|traineddata)$/,
            handler: "CacheFirst",
            options: {
              cacheName: "mesin-ocr",
              expiration: { maxEntries: 12 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/wallpaper-[^/]+\.webp$/,
            handler: "CacheFirst",
            options: {
              cacheName: "wallpaper-tokoh",
              expiration: { maxEntries: 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: "module",
      },
    }),
  ],
  server: {
    host: "0.0.0.0",
    port: 3000,
  },
  preview: {
    host: "0.0.0.0",
    port: 3000,
  },
});
