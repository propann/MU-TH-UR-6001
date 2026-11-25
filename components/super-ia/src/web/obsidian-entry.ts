/** Surface LAN limitée au panneau Obsidian, sans ancien cockpit ni collecteur RSS. */
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const SONIC_DIST = fileURLToPath(new URL("../../integrations/sonic-repl/dist/", import.meta.url));
const SONIC_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};
const SONIC_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; media-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' app://obsidian.md capacitor://localhost";

async function serveSonic(pathname: string, method: string, response: any): Promise<boolean> {
  if (!pathname.startsWith("/ia/sonic/")) return false;
  if (method !== "GET" && method !== "HEAD") { response.statusCode = 405; response.end(); return true; }
  const raw = normalize(pathname.slice("/ia/sonic/".length)).replace(/^([/\\])+/, "");
  const rel = raw === "." ? "" : raw;
  if (rel.includes("..")) { response.statusCode = 400; response.end("Chemin invalide."); return true; }
  const file = join(SONIC_DIST, rel === "" ? "index.html" : rel);
  if (!file.startsWith(SONIC_DIST)) { response.statusCode = 400; response.end("Chemin invalide."); return true; }
  try {
    const body = await readFile(file);
    response.setHeader("Content-Type", SONIC_TYPES[extname(file).toLowerCase()] ?? "application/octet-stream");
    response.setHeader("Content-Security-Policy", SONIC_CSP);
    response.end(method === "HEAD" ? undefined : body);
  } catch {
    response.statusCode = 404; response.end("Ressource Sonic introuvable.");
  }
  return true;
}

const routes = new Set([
  'GET /api/chat/models', 'POST /api/chat',
  'GET /api/conversations', 'POST /api/conversations',
  'GET /api/conversations/item', 'POST /api/conversations/delete',
  'GET /api/memory', 'POST /api/memory',
  'GET /api/knowledge/status', 'POST /api/knowledge/reindex',
  'GET /api/vault/status', 'POST /api/vault/search', 'POST /api/vault/draft',
  'GET /api/speech/status', 'POST /api/speech',
  'GET /api/trading/status', 'GET /api/trading/logs', 'GET /api/trading/view',
]);

export function createObsidianEntry(handler: (request: any, response: any) => void) {
  return async (request: any, response: any): Promise<void> => {
    let url: URL;
    try {
      if(typeof request.url !== 'string' || !request.url.startsWith('/') || request.url.startsWith('//'))throw new Error();
      url = new URL(request.url, 'http://obsidian.local');
    } catch {response.statusCode=400;response.end('Requête HTTP invalide.');return;}
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (request.method === 'GET' && ['/healthz', '/', '/ia', '/ia/'].includes(url.pathname)) {
      response.end(JSON.stringify({ok: true, mode: 'obsidian', interface: 'Obsidian', rss: 'obsidian-plugin'}));
      return;
    }
    if ((await serveSonic(url.pathname, request.method, response))) return;
    const path = url.pathname.startsWith('/ia/') ? url.pathname.slice(3) : '';
    if (!routes.has(request.method + ' ' + path)) {
      response.statusCode = 404;
      response.end(JSON.stringify({error: 'Route non publiée dans Obsidian.'}));
      return;
    }
    request.url = path + url.search;
    handler(request, response);
  };
}
