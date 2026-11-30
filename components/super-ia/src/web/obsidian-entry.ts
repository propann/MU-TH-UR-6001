/** Surface LAN limitée au panneau Obsidian, sans ancien cockpit ni collecteur RSS.
 *  FIX-03 : toute route /ia/* (hors racines publiques de santé) exige un Bearer valide
 *  (module lan-auth). Liste blanche des routes conservée, refus par défaut. */
import { isLanRequestAuthorized } from "./lan-auth.js";

const routes = new Set([
  'GET /api/chat/models', 'POST /api/chat',
  'GET /api/ai/nodes', 'GET /api/ai/metrics',
  'GET /api/modules',
  'GET /api/conversations', 'POST /api/conversations',
  'GET /api/conversations/item', 'POST /api/conversations/delete',
  'GET /api/memory', 'POST /api/memory',
  'GET /api/knowledge/status', 'POST /api/knowledge/reindex',
  'GET /api/vault/status', 'POST /api/vault/search', 'POST /api/vault/draft',
  'GET /api/speech/status', 'POST /api/speech',
  'GET /api/trading/status', 'GET /api/trading/logs', 'GET /api/trading/view',
]);

const PUBLIC_ROOTS = new Set(['/healthz', '/', '/ia', '/ia/']);

export function createObsidianEntry(handler: (request: any, response: any) => void, controlHome?: string) {
  return async (request: any, response: any): Promise<void> => {
    let url: URL;
    try {
      if(typeof request.url !== 'string' || !request.url.startsWith('/') || request.url.startsWith('//'))throw new Error();
      url = new URL(request.url, 'http://obsidian.local');
    } catch {response.statusCode=400;response.end('Requête HTTP invalide.');return;}
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (request.method === 'GET' && PUBLIC_ROOTS.has(url.pathname)) {
      response.end(JSON.stringify({ok: true, mode: 'obsidian', interface: 'Obsidian', rss: 'obsidian-plugin'}));
      return;
    }
    // Origine approuvée : si SUPERIA_LAN_ORIGIN est définie, toute requête avec un
    // en-tête Origin différent est refusée (le Bearer n'est valable que pour cette origine).
    const allowedOrigin = (process.env.SUPERIA_LAN_ORIGIN || '').trim();
    if (allowedOrigin && request.headers.origin && String(request.headers.origin).trim() !== allowedOrigin) {
      response.statusCode = 403;
      response.end(JSON.stringify({error: 'Origine non approuvée pour l’entrée LAN.'}));
      return;
    }
    // Refus par défaut : aucune route /ia/* n'est servie sans Bearer valide (même les SSE).
    if (url.pathname === '/ia' || url.pathname.startsWith('/ia/')) {
      if (!controlHome || !(await isLanRequestAuthorized(request, controlHome))) {
        response.statusCode = 401;
        response.setHeader('WWW-Authenticate', 'Bearer realm="superia-lan"');
        response.end(JSON.stringify({error: 'Jeton Bearer requis sur l’entrée LAN (politique locale authentifiée).'}));
        return;
      }
    }
    const path = url.pathname.startsWith('/ia/') ? url.pathname.slice(3) : '';
    if (!routes.has(request.method + ' ' + path)) {
      response.statusCode = 404;
      response.end(JSON.stringify({error: 'Route non publiée dans Obsidian.'}));
      return;
    }
    request.url = path + url.search;
    // Révocation des sessions SSE ouvertes : re-vérification périodique du jeton.
    const isStream = (request.method + ' ' + path) === 'POST /api/chat' && /stream=1|text\/event-stream/.test(String(request.headers.accept ?? '') + url.search);
    let watcher: ReturnType<typeof setInterval> | undefined;
    if (isStream && controlHome) {
      watcher = setInterval(async () => {
        if (!(await isLanRequestAuthorized(request, controlHome).catch(() => false))) {
          clearInterval(watcher);
          if (typeof response.destroy === 'function') response.destroy(); else response.end();
        }
      }, 5000);
      if (typeof watcher.unref === 'function') watcher.unref();
      response.once('close', () => clearInterval(watcher));
    }
    handler(request, response);
  };
}
