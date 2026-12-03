import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// MOTHER Command Arcade — build autonome, aucune ressource externe (fonts système,
// musiques locales embarquées via import.meta.glob('/musique/*'), aucune dépendance CDN).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // DESKTOP-RESTORE-02 : servi par Mother sous /arcade/ (route statique du serveur web).
  base: '/arcade/',
  build: { outDir: 'dist', sourcemap: false },
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
});
