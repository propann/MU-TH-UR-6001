// V09 — Mother Watch : veille RSS/Atom intégrée (3 panneaux : catégories, articles, lecture).
// Aucun script externe issu des articles : le contenu HTML est assaini côté serveur et affiché en texte.
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from './api';

interface Feed { id: number; url: string; title: string; category: string; priority: number; active: number; lastFetchedAt: string | null; lastError: string | null }
interface Item { id: number; feedId: number; title: string; url: string; author: string; publishedAt: string; summary: string; state: string; lang: string; fetchedAt: string; feedTitle: string; feedCategory: string; content: string }
interface Settings { dailyCap: number; refreshMinutes: number; preferFrench: boolean; maxArticleBytes: number; summaryEnabled: boolean; excludeKeywords: string[]; categoryBudgets: Record<string, number> }

export default function WatchSpace() {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [today, setToday] = useState(0);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [selectedCat, setSelectedCat] = useState<string>('');
  const [stateFilter, setStateFilter] = useState<string>('unread');
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState<Item | null>(null);
  const [newUrl, setNewUrl] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [f, s, st] = await Promise.all([
        apiGet<{ feeds: Feed[] }>('/api/watch/feeds'),
        apiGet<Settings>('/api/watch/settings'),
        apiGet<{ counts: Record<string, number>; today: number }>('/api/watch/status'),
      ]);
      setFeeds(f.feeds); setSettings(s); setCounts(st.counts); setToday(st.today);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);

  const reloadItems = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (stateFilter) params.set('state', stateFilter);
      if (selectedCat) params.set('category', selectedCat);
      if (query.trim()) params.set('q', query.trim());
      const data = await apiGet<{ items: Item[] }>(`/api/watch/items?${params}`);
      setItems(data.items);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [stateFilter, selectedCat, query]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void reloadItems(); }, [reloadItems]);

  const refresh = async (id?: number) => {
    try {
      const r = await apiPost<unknown>('/api/watch/refresh', id ? { id } : {});
      setStatus(`Actualisation : ${JSON.stringify(r).slice(0, 160)}`);
      void reload(); void reloadItems();
    } catch (e) { setError((e as Error).message); }
  };

  const addFeed = async () => {
    if (!newUrl.trim()) return;
    try {
      await apiPost('/api/watch/feeds', { url: newUrl.trim(), title: newUrl.trim(), category: selectedCat || 'divers' });
      setNewUrl(''); setStatus('Flux ajouté.'); void reload();
    } catch (e) { setError((e as Error).message); }
  };

  const setState = async (item: Item, state: string) => {
    try {
      await apiPost(`/api/watch/items/${item.id}/state`, { state });
      if (current?.id === item.id) setCurrent({ ...current, state });
      void reload(); void reloadItems();
    } catch (e) { setError((e as Error).message); }
  };

  const saveToMemory = async (item: Item) => {
    try {
      const r = await apiPost<{ ok: boolean; path: string }>(`/api/watch/items/${item.id}/save`, {});
      setStatus(r.ok ? `Article sauvegardé dans Memory : ${r.path}` : 'Échec sauvegarde');
    } catch (e) { setError((e as Error).message); }
  };

  const openItem = async (item: Item) => {
    try {
      const full = await apiGet<{ item: Item }>(`/api/watch/items/${item.id}`);
      setCurrent(full.item);
      if (full.item.state === 'unread') void setState(full.item, 'read');
    } catch (e) { setError((e as Error).message); }
  };

  const categories = [...new Set(feeds.map((f) => f.category))].sort();
  const stateBadge = (s: string) => (s === 'favorite' ? '★' : s === 'archived' ? '🗄' : s === 'read' ? '✓' : '●');

  return (
    <div>
      <h1>Watch</h1>
      <div className="row" style={{ marginBottom: 10, flexWrap: 'wrap' }}>
        <input placeholder="URL du flux RSS/Atom…" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} style={{ minWidth: 260 }} />
        <button onClick={() => void addFeed()}>+ Abonner</button>
        <button onClick={() => void refresh()}>↻ Actualiser tout</button>
        <input placeholder="Filtrer…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ minWidth: 140 }} />
        <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
          <option value="unread">Non lus</option>
          <option value="">Tous</option>
          <option value="favorite">Favoris</option>
          <option value="archived">Archives</option>
          <option value="read">Lus</option>
        </select>
        <span className="muted">{today}/{settings?.dailyCap ?? 30} aujourd'hui</span>
      </div>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: '180px 1fr 1.4fr', gap: 12, alignItems: 'start' }}>
        <div className="panel" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          <strong>Catégories</strong>
          <button className={`treebtn ${selectedCat === '' ? 'active' : ''}`} onClick={() => setSelectedCat('')}>Toutes ({feeds.length} flux)</button>
          {categories.map((c) => (
            <button key={c} className={`treebtn ${selectedCat === c ? 'active' : ''}`} onClick={() => setSelectedCat(c)}>{c}</button>
          ))}
          <hr />
          <strong>Flux</strong>
          {feeds.map((f) => (
            <div key={f.id} style={{ fontSize: 11 }}>
              <div className="muted">{f.title || f.url}</div>
              <div>
                <button className="linklike" onClick={() => void refresh(f.id)}>↻</button>{' '}
                <button className="linklike" onClick={async () => { await apiPost('/api/watch/feeds/delete', { id: f.id }); void reload(); }}>✕</button>
                {f.lastError && <span className="error" title={f.lastError}>err</span>}
              </div>
            </div>
          ))}
        </div>
        <div className="panel" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          <strong>Articles ({items.length})</strong>
          {items.length === 0 && <p className="muted">Aucun article.</p>}
          {items.map((it) => (
            <div key={it.id} style={{ borderBottom: '1px solid var(--line)', padding: '6px 0' }}>
              <button className={`treebtn ${current?.id === it.id ? 'active' : ''}`} onClick={() => void openItem(it)}>
                {stateBadge(it.state)} {it.lang === 'fr' ? '🇫🇷 ' : ''}{it.title.slice(0, 80)}
              </button>
              <div className="muted" style={{ fontSize: 11, marginLeft: 8 }}>{it.feedTitle} · {it.feedCategory}</div>
            </div>
          ))}
        </div>
        <div className="panel" style={{ maxHeight: '70vh', overflow: 'auto' }}>
          {current ? (
            <>
              <strong>{current.title}</strong>
              <p className="muted" style={{ fontSize: 11 }}>{current.feedTitle} · {current.author} · {current.publishedAt.slice(0, 10)} · <a href={current.url} target="_blank" rel="noreferrer" className="linklike">source ↗</a></p>
              <p>{current.summary}</p>
              <details>
                <summary className="muted">Contenu assaini (texte)</summary>
                <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{current.content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 3000)}</pre>
              </details>
              <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
                <button onClick={() => void setState(current, 'unread')}>● Non lu</button>
                <button onClick={() => void setState(current, 'read')}>✓ Lu</button>
                <button onClick={() => void setState(current, current.state === 'favorite' ? 'read' : 'favorite')}>★ Favori</button>
                <button onClick={() => void setState(current, 'archived')}>🗄 Archiver</button>
                <button className="primary" onClick={() => void saveToMemory(current)}>💾 Sauvegarder dans Memory</button>
              </div>
            </>
          ) : (
            <p className="muted">Sélectionne un article pour le lire. Le contenu des articles n'exécute jamais de script.</p>
          )}
        </div>
      </div>
    </div>
  );
}
