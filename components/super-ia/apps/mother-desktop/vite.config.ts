import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mother Desktop : servi en local uniquement. Base '/desktop/' quand servi
// par le serveur Mother ; en dev, proxy des API vers 127.0.0.1:3210 (port distinct).
export default defineConfig({
  base: '/desktop/',
  plugins: [react()],
  define: { __MOTHER_CLOUD__: JSON.stringify(process.env.MOTHER_DESKTOP_PROFILE === 'cloud') },
  build: { outDir: 'dist', sourcemap: false },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3210', '/healthz': 'http://127.0.0.1:3210' },
  },
  preview: { port: 5174, strictPort: true },
});
