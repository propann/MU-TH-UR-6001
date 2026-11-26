import { useEffect, useRef, useState } from 'react';
import MotherQuant from './MotherQuant';

type Strategy = {file: string; name: string; sha256?: string; timeframe?: string; stoploss?: number; can_short?: boolean; freqai?: boolean; reference?: boolean; unavailable?: boolean};
type Source = {file: string; sha256: string; code: string};
const endpoint = '/quant/api/studio';

export default function StrategyStudio() {
  const [items, setItems] = useState<Strategy[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Source | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ticket = useRef(0);
  const dirty = selected !== null && selected.code !== draft;
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, {cache:'no-store', signal:controller.signal}).then(async r => {
      if (!r.ok) throw Error('Inventaire indisponible');
      const p = await r.json();
      if (!Array.isArray(p.strategies)) throw Error('Inventaire invalide');
      setItems(p.strategies);
    }).catch(e => {if (!controller.signal.aborted) setError(e.message);});
    return () => {controller.abort(); ticket.current++;};
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {e.preventDefault(); e.returnValue = '';};
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  async function open(item: Strategy) {
    if (dirty && !window.confirm('Abandonner le brouillon non exporté ?')) return;
    const id = ++ticket.current;
    setBusy(true);setError('');
    try {
      const r = await fetch(endpoint + '?file=' + encodeURIComponent(item.file), {cache:'no-store'});
      if (!r.ok) throw Error('Source indisponible');
      const p: Source = await r.json();
      if (p.file !== item.file || p.sha256 !== item.sha256 || typeof p.code !== 'string') throw Error('Source modifiée : rouvrir le studio');
      if (id === ticket.current) {setSelected(p);setDraft(p.code);}
    } catch(e) {if (id === ticket.current) setError((e as Error).message);}
    finally {if (id === ticket.current) setBusy(false);}
  }
  function download() {
    if (!selected) return;
    const url = URL.createObjectURL(new Blob([draft], {type:'text/plain;charset=utf-8'}));
    const a = document.createElement('a');a.href=url;a.download='draft-' + selected.file;a.click();URL.revokeObjectURL(url);
  }
  const visible = items.filter(x => (x.name+' '+x.file).toLowerCase().includes(query.toLowerCase()));
  const meta = items.find(x => x.file === selected?.file);
  return <section className="studio">
    <div className="page-heading"><div><p className="eyebrow">Recherche / lecture seule serveur</p><h1>Strategy Studio</h1></div><span className="mode mode--dry">BROUILLONS LOCAUX</span></div>
    {error && <p role="alert" className="form-error">{error}</p>}
    <div className="studio-grid">
      <aside className="panel studio-library">
        <h2>Bibliothèque · {items.length}</h2>
        <input aria-label="Rechercher une stratégie" placeholder="Rechercher…" value={query} onChange={e=>setQuery(e.target.value)}/>
        <div className="studio-list">{visible.map((x,i)=><button type="button" className={'studio-item '+(selected?.file===x.file?'studio-item--active':'')} key={x.file+':'+x.name+':'+i} disabled={x.unavailable} onClick={()=>void open(x)}>
          <strong>{x.name}</strong><small>{x.reference?'Référence ICHI · ':''}{x.freqai?'FreqAI · ':''}{x.timeframe||'Timeframe non déclaré'}{x.unavailable?' · Indisponible':''}</small>
        </button>)}</div>
        {!visible.length && <p className="muted">Aucune stratégie affichée.</p>}
      </aside>
      <article className="panel studio-editor">
        <h2>{selected?.file || 'Choisir une stratégie'}</h2>
        {selected && <>
          <p className="muted">SHA-256 : {selected.sha256.slice(0,16)}… · {dirty?'Brouillon modifié':'Source originale'}</p>
          <p>Timeframe : {meta?.timeframe||'—'} · Stoploss : {typeof meta?.stoploss==='number'?(meta.stoploss*100).toFixed(2)+' %':'—'} · Short : {meta?.can_short===true?'déclaré':meta?.can_short===false?'non':'non déclaré'}</p>
          <textarea aria-label="Code Python du brouillon" spellCheck={false} value={draft} onChange={e=>setDraft(e.target.value)} />
          <div className="control-row"><button type="button" className="button button--primary" onClick={download} disabled={busy}>Exporter le brouillon</button><button type="button" className="button button--secondary" disabled={!dirty||busy} onClick={()=>{if(window.confirm('Restaurer la source originale ?'))setDraft(selected.code);}}>Restaurer</button></div>
        </>}
        {busy && <p role="status">Lecture de la source…</p>}
        <p className="form-note">Aucune écriture serveur ni exécution Python. Le fichier exporté doit être revu et testé dans un environnement isolé avant toute promotion.</p>
      </article>
    </div>
    <MotherQuant />
    <section className="panel"><h2>Hyperliquid · laboratoire</h2><p>Configuration futures isolées en dry-run présente dans Git. Données historiques, frais, funding et exécution à qualifier. Aucun ordre depuis cet atelier.</p></section>
  </section>;
}
