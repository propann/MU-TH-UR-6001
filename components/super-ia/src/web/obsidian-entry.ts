/** Surface LAN limitée au panneau Obsidian, sans ancien cockpit ni collecteur RSS. */
const routes = new Set([
  'GET /api/chat/models', 'POST /api/chat',
  'GET /api/ai/nodes', 'GET /api/ai/metrics',
  'GET /api/conversations', 'POST /api/conversations',
  'GET /api/conversations/item', 'POST /api/conversations/delete',
  'GET /api/memory', 'POST /api/memory',
  'GET /api/knowledge/status', 'POST /api/knowledge/reindex',
  'GET /api/vault/status', 'POST /api/vault/search', 'POST /api/vault/draft',
  'GET /api/speech/status', 'POST /api/speech',
  'GET /api/trading/status', 'GET /api/trading/logs', 'GET /api/trading/view',
]);

export function createObsidianEntry(handler: (request: any, response: any) => void) {
  return (request: any, response: any): void => {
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
