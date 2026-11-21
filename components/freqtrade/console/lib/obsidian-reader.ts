/** Contrat borné et sans commande pour la vue native Obsidian. */
import { freqtradeGet } from './freqtrade-client';
type ObjectData = Record<string, any>;
type Reader = (path: string) => Promise<any>;
const fields = (value: ObjectData, names: string[]) => Object.fromEntries(names.map(key => [key, value?.[key] ?? null]));
const numeric = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
const trades = (value: any): ObjectData[] => (Array.isArray(value) ? value : []).slice(0, 100).map(trade => ({
  ...fields(trade, ['trade_id', 'pair', 'is_short', 'open_rate', 'current_rate', 'close_rate', 'amount', 'stake_amount', 'profit_abs', 'profit_pct', 'close_profit_abs', 'close_profit_pct', 'open_date', 'close_date', 'exit_reason', 'stop_loss_abs']),
  orders: (Array.isArray(trade.orders) ? trade.orders : []).slice(-20).map((order: ObjectData) => fields(order, ['order_id', 'status', 'ft_order_side', 'order_type', 'price', 'amount', 'filled', 'order_filled_date'])),
}));
export async function readObsidian(section: string, params: URLSearchParams, get: Reader = freqtradeGet) {
  if (!['overview', 'history', 'strategy', 'candles', 'backtests'].includes(section)) throw new Error('Section refusée');
  const config = await get('/show_config');
  // Ne pas substituer un mode simulé à un mode absent ou réel.
  if (config.dry_run !== true) throw new Error('Lecture détaillée disponible uniquement en dry-run confirmé');
  const unavailable: string[] = [];
  const optional = async (path: string) => { try {return await get(path);} catch {unavailable.push(path.split('?')[0]);return null;} };
  let data: ObjectData;
  if (section === 'overview') {
    const [positions, balance, profit, daily] = await Promise.all([optional('/status'), optional('/balance'), optional('/profit'), optional('/daily?timescale=7')]);
    const active = trades(positions);
    data = {
      ...fields(config, ['state', 'dry_run', 'exchange', 'strategy', 'timeframe', 'stake_currency', 'max_open_trades']),
      positions: positions === null ? null : active,
      balance: balance ? fields(balance, ['total', 'total_bot', 'total_stake', 'stake']) : null,
      profit: profit ? fields(profit, ['profit_all_coin', 'profit_all_percent', 'profit_closed_coin', 'profit_closed_percent']) : null,
      daily: Array.isArray(daily?.data) ? daily.data.slice(0, 7).map((row: ObjectData) => fields(row, ['date', 'abs_profit', 'rel_profit', 'trade_count'])) : null,
      exposure: positions !== null && active.every(trade => numeric(trade.stake_amount) !== null) ? active.reduce((sum, trade) => sum + trade.stake_amount, 0) : null,
    };
  } else if (section === 'history') {
    const offset = Number(params.get('offset') ?? 0);
    if (!Number.isInteger(offset) || offset < 0 || offset > 100000) throw new Error('Pagination invalide');
    const result = await optional('/trades?limit=50&offset=' + offset + '&order_by_id=true');
    data = {trades: result ? trades(result.trades) : null, total: numeric(result?.total_trades), offset};
  } else if (section === 'strategy') {
    const [white, black, locks] = await Promise.all([optional('/whitelist'), optional('/blacklist'), optional('/locks')]);
    data = { ...fields(config, ['strategy', 'timeframe', 'trading_mode', 'dry_run', 'stake_currency', 'stake_amount', 'max_open_trades', 'stoploss', 'trailing_stop', 'minimal_roi', 'use_exit_signal', 'enable_protections']),
      whitelist: Array.isArray(white?.whitelist) ? white.whitelist.slice(0, 500).map(String) : null,
      blacklist: Array.isArray(black?.blacklist) ? black.blacklist.slice(0, 500).map(String) : null,
      locks: Array.isArray(locks?.locks) ? locks.locks.slice(0, 200).map((lock: ObjectData) => fields(lock, ['id', 'pair', 'side', 'reason', 'lock_end_time', 'active'])) : null,
    };
  } else if (section === 'candles') {
    const pair = params.get('pair') || '';
    const timeframe = params.get('timeframe') || config.timeframe;
    if (!/^[A-Za-z0-9._-]{1,30}\/[A-Za-z0-9._-]{1,30}(?::[A-Za-z0-9._-]{1,30})?$/.test(pair) || !/^\d{1,3}[mhdwM]$/.test(timeframe)) throw new Error('Paire ou période invalide');
    const result = await optional('/pair_candles?' + new URLSearchParams({pair, timeframe, limit: '200'}));
    const columns = Array.isArray(result?.columns) ? result.columns : [];
    const names = ['date', 'open', 'high', 'low', 'close', 'volume', 'enter_long', 'exit_long', 'enter_short', 'exit_short'];
    const [active, history] = await Promise.all([optional('/status'), optional('/trades?limit=100&offset=0&order_by_id=true')]);
    const executions = [...trades(active), ...trades(history?.trades)].filter(trade => trade.pair === pair);
    data = {pair, timeframe, executions, candles: result && Array.isArray(result.data) ? result.data.slice(-200).map((row: any[]) => Object.fromEntries(names.map(key => [key, row[columns.indexOf(key)] ?? null]))) : null};
  } else {
    const result = await optional('/backtest/history');
    const rows = Array.isArray(result) ? result : Array.isArray(result?.history) ? result.history : null;
    data = {results: rows?.slice(0, 100).map((row: ObjectData) => fields(row, ['filename', 'strategy', 'run_id', 'backtest_start_time', 'backtest_end_time', 'timeframe', 'profit_total', 'total_trades'])) ?? null};
  }
  return {readOnly: true, dryRun: true, observedAt: new Date().toISOString(), stale: false, degraded: unavailable.length > 0, unavailable, data};
}
