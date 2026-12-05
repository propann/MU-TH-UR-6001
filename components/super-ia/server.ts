import { startWebServer } from "./dist/web/server.js";
import { syncRepositoryToGlobalControl } from "./dist/control/repository-sync.js";

// Point d'entrée historique conservé pour `npm start` / `npm run dev`.
// FIX-02 : écoute strictement en boucle locale (127.0.0.1:3210 par défaut),
// aucune option d'exposition réseau historique ; toute adresse hors boucle
// locale est refusée par startWebServer. Les routes HTTP/SSE et le port
// Obsidian (--obsidian-port via la CLI `web`) sont inchangés.
try {
  await syncRepositoryToGlobalControl(process.cwd());
} catch {
  // Ignore sync error
}

const running = await startWebServer({});

console.log(`SUPER IA Web server active: http://${running.host}:${running.port}`);
