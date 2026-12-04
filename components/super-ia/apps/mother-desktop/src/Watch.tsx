// Mother Watch — lecteur de veille quotidien (MU-TH-UR 6001).
// Navigation par catégories, filtres source/langue, vues compacte/détaillée,
// favoris/archives, marquage lu individuel ou collectif, gestion des abonnements,
// import/export OPML. Le contenu des articles est assaini côté serveur et affiché en texte.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiGetText, apiPost } from './api';

interface Feed { id: number; url: string; title: string; category: string; priority: number; active: number; lastFetchedAt: string | null; lastError: string | null }
interface Item { id: number; feedId: number; title: string; url: string; author: string; publishedAt: string; summary: string; state: string; lang: string; fetchedAt: string; feedTitle: string; feedCategory: string; content: string }
interface Settings { dailyCap: number; refreshMinutes: number; preferFrench: boolean; maxArticleBytes: number; summaryEnabled: boolean; excludeKeywords: string[]; categoryBudgets: Record<string, number> }
interface CategoryInfo { category: string; feeds: number; activeFeeds: number; unread: number; total: number }

const CATEGORY_LABELS: Record<string, string> = {
  'linux-os': 'Linux & systèmes',
  'reseaux-tssr': 'Réseaux & TSSR',
  'cybersecurite': 'Cybersécurité',
  'ia-locale': 'IA locale',
  'dev': 'Développement',
  'electronique': 'Électronique · ESP32 · RPi',
  'radio-lora': 'Radio · LoRa · Meshtastic',
  'photo': 'Photo',
  'musique-synthes': 'Musique & synthés',
  'economie-trading': 'Économie & trading',
  'reserve': 'Réserve',
  'divers': 'Divers',
};
const catLabel = (c: string) => CATEGORY_LABELS[c] ?? c;

const STATE_FILTERS = [
  { value: 'unread', label: 'Non lus' },
  { value: '', label: 'Tous' },
  { value: 'favorite', label: 'Favoris' },
  { value: 'read', label: 'Lus' },
  { value: 'archived', label: 'Archives' },
] as const;

export default function WatchSpace() {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [today, setToday] = useState(0);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [selectedCat, setSelectedCat] = useState<string>('');
  const [selectedFeed, setSelectedFeed] = useState<number | ''>('');
  const [stateFilter, setStateFilter] = useState<string>('unread');
  const [langFilter, setLangFilter] = useState<string>('');
  const [query, setQuery] = useState('');
  const [view, setView] = useState<'compact' | 'detail'>('compact');
  const [current, setCurrent] = useState<Item | null>(null);
  const [newUrl, setNewUrl] = useState('');
  const [newCat, setNewCat] = useState<string>('divers');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const [f, s, st, c] = await Promise.all([
        apiGet<{ feeds: Feed[] }>('/api/watch/feeds'),
        apiGet<Settings>('/api/watch/settings'),
        apiGet<{ counts: Record<string, number>; today: number }>('/api/watch/status'),
        apiGet<{ categories: CategoryInfo[] }>('/api/watch/categories'),
      ]);
      setFeeds(f.feeds); setSettings(s); setCounts(st.counts); setToday(st.today); setCategories(c.categories);
      setError('');
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, []);

  const reloadItems = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (stateFilter) params.set('state', stateFilter);
      if (selectedCat) params.set('category', selectedCat);
      if (selectedFeed !== '') params.set('feed', String(selectedFeed));
      if (langFilter) params.set('lang', langFilter);
      if (query.trim()) params.set('q', query.trim());
      const data = await apiGet<{ items: Item[] }>(`/api/watch/items?${params}`);
      setItems(data.items);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  }, [stateFilter, selectedCat, selectedFeed, langFilter, query]);

  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => { void reloadItems(); }, [reloadItems]);

  const refresh = async (id?: number) => {
    setBusy(true);
    try {
      const r = await apiPost<unknown>('/api/watch/refresh', id ? { id } : {});
      const rs = (r as { results?: { added: number; skipped: number; error?: string }[] }).results;
      if (rs) {
        const added = rs.reduce((n, x) => n + x.added, 0);
        const errs = rs.filter((x) => x.error).length;
        setStatus(`Actualisation : ${added} article(s) nouveau(x), ${errs} flux en erreur.`);
      } else {
        const one = r as { added: number; error?: string };
        setStatus(one.error ? `Flux en erreur : ${one.error}` : `Actualisation : ${one.added} article(s) nouveau(x).`);
      }
      await reload(); await reloadItems();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const addFeed = async () => {
    if (!newUrl.trim()) return;
    try {
      await apiPost('/api/watch/feeds', { url: newUrl.trim(), title: newUrl.trim(), category: newCat });
      setNewUrl(''); setStatus('Flux ajouté.'); await reload();
    } catch (e) { setError((e as Error).message); }
  };

  const updateFeed = async (feed: Feed, patch: { active?: boolean; category?: string }) => {
    try {
      await apiPost('/api/watch/feeds/update', { id: feed.id, ...patch });
      await reload();
    } catch (e) { setError((e as Error).message); }
  };

  const removeFeed = async (feed: Feed) => {
    try {
      await apiPost('/api/watch/feeds/delete', { id: feed.id });
      setStatus(`Abonnement supprimé : ${feed.title || feed.url}`);
      await reload();
    } catch (e) { setError((e as Error).message); }
  };

  const setState = async (item: Item, state: string) => {
    try {
      await apiPost(`/api/watch/items/${item.id}/state`, { state });
      if (current?.id === item.id) setCurrent({ ...current, state });
      void reload(); void reloadItems();
    } catch (e) { setError((e as Error).message); }
  };

  const markAllRead = async () => {
    try {
      const r = await apiPost<{ updated: number }>('/api/watch/items/state', {
        state: 'read', currentState: 'unread',
        ...(selectedCat ? { category: selectedCat } : {}),
        ...(selectedFeed !== '' ? { feedId: selectedFeed } : {}),
        ...(query.trim() ? { q: query.trim() } : {}),
      });
      setStatus(`${r.updated} article(s) marqué(s) comme lu.`);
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

  const importOpmlFile = async (file: File) => {
    try {
      const xml = await file.text();
      const r = await fetch('/api/watch/opml/import', { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: xml });
      const data = await r.json();
      if (!r.ok) throw new Error(data?.error || `HTTP ${r.status}`);
      setStatus(`Import OPML : ${data.added} flux ajouté(s), ${data.skipped} ignoré(s).`);
      await reload();
    } catch (e) { setError((e as Error).message); }
  };

  const exportOpml = async () => {
    try {
      const opml = await apiGetText('/api/watch/opml/export');
      const blob = new Blob([opml], { type: 'text/x-opml' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'mother-watch.opml';
      a.click();
      URL.revokeObjectURL(a.href);
      setStatus('Export OPML téléchargé.');
    } catch (e) { setError((e as Error).message); }
  };

  const stateBadge = (s: string) => (s === 'favorite' ? '★' : s === 'archived' ? '🗄' : s === 'read' ? '✓' : '●');
  const unreadByCat = (c: string) => categories.find((x) => x.category === c)?.unread ?? 0;
  const catFeeds = feeds.filter((f) => (selectedCat === '' ? true : f.category === selectedCat));

  return (
    <div>
      <h1>Watch</h1>
      <div className="row" style={{ marginBottom: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="primary" onClick={() => void refresh()} disabled={busy}>↻ Actualiser tout</button>
        <button onClick={markAllRead}>✓ Tout marquer comme lu</button>
        <button onClick={() => fileRef.current?.click()}>⬆ Import OPML</button>
        <button onClick={() => void exportOpml()}>⬇ Export OPML</button>
        <input ref={fileRef} type="file" accept=".opml,.xml" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void importOpmlFile(f); e.target.value = ''; }} />
        <input placeholder="Rechercher…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ minWidth: 150 }} />
        <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} title="État">
          {STATE_FILTERS.map((s) => <option key={s.value} value={s.value}>{s.label}{s.value === 'unread' && counts.unread ? ` (${counts.unread})` : ''}</option>)}
        </select>
        <select value={langFilter} onChange={(e) => setLangFilter(e.target.value)} title="Langue">
          <option value="">Toutes langues</option>
          <option value="fr">Français</option>
          <option value="en">Anglais</option>
        </select>
        <select value={selectedFeed} onChange={(e) => setSelectedFeed(e.target.value === '' ? '' : Number(e.target.value))} title="Source">
          <option value="">Toutes les sources</option>
          {catFeeds.map((f) => <option key={f.id} value={f.id}>{f.title || f.url}</option>)}
        </select>
        <span className="muted" style={{ marginLeft: 'auto' }}>
          {view === 'compact' ? <button className="linklike" onClick={() => setView('detail')}>vue détaillée</button> : <button className="linklike" onClick={() => setView('compact')}>vue compacte</button>}
          {' · '}{today}/{settings?.dailyCap ?? 30} aujourd'hui
        </span>
      </div>
      {error && <p className="error">{error}</p>}
      {status && <p className="muted">{status}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: '210px 1fr 1.4fr', gap: 12, alignItems: 'start' }}>
        <div className="panel" style={{ maxHeight: '72vh', overflow: 'auto' }}>
          <strong>Catégories</strong>
          <button className={`treebtn ${selectedCat === '' ? 'active' : ''}`} onClick={() => { setSelectedCat(''); setSelectedFeed(''); }}>
            Toutes ({feeds.filter((f) => f.active).length} flux actifs)
          </button>
          {categories.map((c) => (
            <button key={c.category} className={`treebtn ${selectedCat === c.category ? 'active' : ''}`} onClick={() => { setSelectedCat(c.category === selectedCat ? '' : c.category); setSelectedFeed(''); }}>
              {catLabel(c.category)} {c.unread > 0 && <span className="muted">({c.unread})</span>}
            </button>
          ))}
          <hr />
          <strong>Abonnements</strong>
          <div className="row" style={{ flexWrap: 'wrap', margin: '6px 0' }}>
            <input placeholder="URL du flux RSS/Atom…" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} style={{ flex: 1, minWidth: 110, fontSize: 12 }} />
            <select value={newCat} onChange={(e) => setNewCat(e.target.value)} style={{ fontSize: 12 }}>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button onClick={() => void addFeed()}>+</button>
          </div>
          {feeds.map((f) => (
            <div key={f.id} style={{ fontSize: 11, borderBottom: '1px solid var(--line)', padding: '3px 0' }}>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                <input type="checkbox" checked={!!f.active} title={f.active ? 'Flux actif' : 'Flux inactif (réserve)'} onChange={() => void updateFeed(f, { active: !f.active })} />
                <span className={f.active ? '' : 'muted'} style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.title || f.url}</span>
                {f.lastError && <span className="error" style={{ margin: 0 }} title={f.lastError}>err</span>}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <select value={f.category} style={{ fontSize: 10, maxWidth: 110 }} onChange={(e) => void updateFeed(f, { category: e.target.value })}>
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <button className="linklike" onClick={() => void refresh(f.id)} title="Actualiser ce flux" disabled={busy}>↻</button>
                <button className="linklike" onClick={() => void removeFeed(f)} title="Se désabonner">✕</button>
              </div>
            </div>
          ))}
        </div>
        <div className="panel" style={{ maxHeight: '72vh', overflow: 'auto' }}>
          <strong>Articles ({items.length})</strong>
          {items.length === 0 && <p className="muted">Aucun article.</p>}
          {items.map((it) => (
            <div key={it.id} style={{ borderBottom: '1px solid var(--line)', padding: '5px 0' }}>
              <button className={`treebtn ${current?.id === it.id ? 'active' : ''}`} onClick={() => void openItem(it)} style={{ fontWeight: it.state === 'unread' ? 600 : 400 }}>
                {stateBadge(it.state)} {it.lang === 'fr' ? '🇫🇷 ' : ''}{it.title.slice(0, view === 'compact' ? 90 : 140)}
              </button>
              <div className="muted" style={{ fontSize: 11, marginLeft: 8 }}>
                {it.feedTitle} · {catLabel(it.feedCategory)} · {it.publishedAt.slice(0, 10)}
                {view === 'detail' && it.summary && <div style={{ marginTop: 2 }}>{it.summary.slice(0, 180)}</div>}
              </div>
            </div>
          ))}
        </div>
        <div className="panel" style={{ maxHeight: '72vh', overflow: 'auto' }}>
          {current ? (
            <>
              <strong>{current.title}</strong>
              <p className="muted" style={{ fontSize: 11 }}>
                {current.feedTitle} · {current.author} · {current.publishedAt.slice(0, 10)} ·{' '}
                <a href={current.url} target="_blank" rel="noreferrer" className="linklike">ouvrir l'article ↗</a>
              </p>
              <p>{current.summary}</p>
              <details>
                <summary className="muted">Contenu</summary>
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
            <p className="muted">Sélectionne un article pour le lire.</p>
          )}
        </div>
      </div>
    </div>
  );
}
