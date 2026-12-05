import { useState } from 'react';

type Market = {coin:string;mark_price:number;change_24h_pct:number|null;funding_hourly_pct:number|null;volume_24h_usdc:number|null;open_interest_base:number|null;mark_oracle_basis_pct:number|null};
type Snapshot = {observed_at:string;markets:Market[];diagnostic:{regime_24h:string;positive_breadth:number|null;median_change_24h_pct:number|null;limitations:string[]};coverage:{expected:number;observed:number;with_24h_change:number}};
const fmt = (n:number|null, digits=2) => typeof n==='number' && Number.isFinite(n) ? n.toLocaleString('fr-FR',{maximumFractionDigits:digits}) : '—';
const regime:Record<string,string> = {broad_rise:'Hausse généralisée',broad_decline:'Baisse généralisée',mixed:'Marché mixte',insufficient_data:'Données insuffisantes'};

export default function MotherQuant() {
  const [data,setData] = useState<Snapshot|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function refresh() {
    setBusy(true);setError('');setData(null);
    try {
      const r=await fetch('/quant/api/market',{cache:'no-store'});
      if(!r.ok) throw Error('Marché Hyperliquid indisponible');
      const p=await r.json();
      if(!Array.isArray(p.markets)||!p.diagnostic||!p.coverage) throw Error('Rapport invalide');
      setData(p);
    } catch(e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  function exportReport() {
    if(!data)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='mother-quant-market.json';a.click();URL.revokeObjectURL(url);
  }
  return <section className="panel mqi">
    <div className="panel__head"><div><p className="eyebrow">MOTHER QUANT INTELLIGENCE / public</p><h2>Hyperliquid — diagnostic marché</h2></div><button type="button" className="button button--primary" disabled={busy} onClick={()=>void refresh()}>{busy?'Collecte…':'Observer le marché'}</button></div>
    {error&&<p role="alert" className="form-error">{error}</p>}
    {!data&&!error&&<p className="muted">Collecte publique à la demande. Aucun accès au portefeuille.</p>}
    {data&&<>
      <p className="muted">Observé : {new Date(data.observed_at).toLocaleString('fr-FR')} · {data.coverage.observed}/{data.coverage.expected} actifs</p>
      <h3>{regime[data.diagnostic.regime_24h]||'Indéterminé'}</h3>
      <p>Variation médiane 24h : {fmt(data.diagnostic.median_change_24h_pct)} % · Actifs en hausse : {fmt(data.diagnostic.positive_breadth===null?null:data.diagnostic.positive_breadth*100)} %</p>
      <div className="mqi-table"><table><thead><tr><th>Actif</th><th>Mark (USDC)</th><th>24h %</th><th>Funding/h %</th><th>Volume 24h (USDC)</th><th>OI (actif)</th><th>Base oracle %</th></tr></thead><tbody>{data.markets.map(m=><tr key={m.coin}><th>{m.coin}</th><td>{fmt(m.mark_price,6)}</td><td>{fmt(m.change_24h_pct)}</td><td>{fmt(m.funding_hourly_pct,6)}</td><td>{fmt(m.volume_24h_usdc,0)}</td><td>{fmt(m.open_interest_base,2)}</td><td>{fmt(m.mark_oracle_basis_pct,4)}</td></tr>)}</tbody></table></div>
      <button type="button" className="button button--secondary" onClick={exportReport}>Exporter le contexte JSON</button>
    </>}
    <p className="form-note">Heuristique descriptive sur 24h, pas un modèle prédictif. Le funding affiché est indicatif, non réalisé. Aucun ordre ni accès aux secrets.</p>
  </section>;
}
