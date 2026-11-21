/** Lecture directe de Quant Core. Aucune commande de trading et aucun appel à Veille. */
function tradingBase(): URL {
  const url = new URL(process.env.QUANT_CORE_URL || 'http://127.0.0.1:3000/quant');
  if (url.protocol !== 'http:' || !['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) || url.username || url.password || url.search || url.hash) {
    throw new Error('QUANT_CORE_URL doit désigner une API HTTP en boucle locale, sans identifiant.');
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/';
  return url;
}

async function read(path: string): Promise<any> {
  const response = await fetch(new URL(path, tradingBase()), {method: 'GET', signal: AbortSignal.timeout(5_000), redirect: 'error'});
  if (!response.ok) throw new Error('Quant Core HTTP ' + response.status);
  let text = '', bytes = 0;
  const reader = response.body?.getReader();
  if (reader) {
    const decoder = new TextDecoder();
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 256_000) {await reader.cancel();throw new Error('Réponse Quant Core trop volumineuse.');}
        text += decoder.decode(chunk.value, {stream: true});
      }
      text += decoder.decode();
    } finally {reader.releaseLock();}
  }

  return JSON.parse(text);
}

export async function readTradingLogs(limit = 50): Promise<any> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) throw new Error('Limite de journaux attendue entre 1 et 200.');
  const data = await read('api/bot/logs?limit=' + limit);
  if (!Array.isArray(data?.messages)) throw new Error('Journaux Quant Core illisibles.');
  return {online: true, dataMode: data.dataMode, messages: data.messages.slice(-limit).map(String)};
}

export async function readTradingStatus(): Promise<any> {
  const result: any = {online: false, bot_state: null, version: null};
  try {await read('api/health');result.online = true;} catch {return result;}
  const [logs, control] = await Promise.allSettled([readTradingLogs(100), read('api/bot/control')]);
  if (logs.status === 'fulfilled') {
    for (const line of [...logs.value.messages].reverse()) {
      const match = /Bot heartbeat\..*?version='([^']+)',\s*state='([^']+)'/.exec(line);
      if (match) {result.version = match[1];result.bot_state = match[2];break;}
    }
  }
  const fields: Record<string, string> = {status: 'engine_status', exchange: 'exchange', tradingMode: 'trading_mode', dryRun: 'dry_run', stakeCurrency: 'stake_currency', openTradesCount: 'open_trades', profitTotal: 'profit_total', profitPct: 'profit_pct', strategy: 'strategy', stale: 'stale', degraded: 'degraded', lastUpdated: 'last_updated'};
  if (control.status === 'fulfilled' && control.value && typeof control.value === 'object' && !Array.isArray(control.value)) {
    for (const [source, target] of Object.entries(fields)) if (control.value[source] !== undefined && control.value[source] !== null) result[target] = control.value[source];
  } else result.degraded = true;
  return result;
}

/** Destination fixe : pas de proxy arbitraire ni d’action de trading. */
export async function readTradingView(params: URLSearchParams): Promise<any> {
  const section = params.get('section') || 'overview';
  if (!['overview','history','strategy','candles','backtests'].includes(section)) throw new Error('Section de trading refusée.');
  const query = new URLSearchParams({section});
  if (section === 'history') {
    const offset = Number(params.get('offset') ?? 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 100000) throw new Error('Pagination invalide.');
    query.set('offset', String(offset));
  }
  if (section === 'candles') {
    const pair = params.get('pair') || '', timeframe = params.get('timeframe') || '';
    if (!/^[A-Za-z0-9._-]{1,30}\/[A-Za-z0-9._-]{1,30}(?::[A-Za-z0-9._-]{1,30})?$/.test(pair) || !/^\d{1,3}[mhdwM]$/.test(timeframe)) throw new Error('Paire ou période invalide.');
    query.set('pair',pair);query.set('timeframe',timeframe);
  }
  const result = await read('api/obsidian?' + query);
  if (result?.readOnly !== true || result?.dryRun !== true || !result.data || typeof result.data !== 'object') throw new Error('Contrat de lecture dry-run non confirmé.');
  return result;
}
