import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom')) {
              return 'vendor-react';
            }
            if (id.includes('@tauri-apps')) {
              return 'vendor-tauri';
            }
            if (id.includes('lucide-react') || id.includes('zustand')) {
              return 'vendor-ui';
            }
          }
          if (
            id.includes('src/data/teams') ||
            id.includes('src/data/serieB2Teams') ||
            id.includes('src/data/foreignTier2AndGerTeams')
          ) {
            return 'data-teams';
          }
          if (
            id.includes('src/data/lbaRealRosters') ||
            id.includes('src/data/a2RealRosters') ||
            id.includes('src/data/serieBRealRosters') ||
            id.includes('src/data/serieB2RealRosters')
          ) {
            return 'data-rosters-ita';
          }
          if (
            id.includes('src/data/espRealRosters') ||
            id.includes('src/data/espFeb1RealRosters') ||
            id.includes('src/data/fraRealRosters') ||
            id.includes('src/data/fraProBRealRosters') ||
            id.includes('src/data/greRealRosters') ||
            id.includes('src/data/greA2RealRosters') ||
            id.includes('src/data/turRealRosters') ||
            id.includes('src/data/turTblRealRosters') ||
            id.includes('src/data/gerBblRealRosters') ||
            id.includes('src/data/euroRestRealRosters')
          ) {
            return 'data-rosters-eur';
          }
          return undefined;
        },
      },
    },
  },
}));
