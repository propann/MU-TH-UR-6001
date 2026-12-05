import React from 'react';

/**
 * NOSTROMO-01 LOT 3 — Bibliothèque vectorielle SVG native (aucune lib graphique).
 * Tous les composants prennent des DONNÉES RÉELLES en props ; la prop `demo`
 * identifie explicitement un rendu de démonstration (données fictives).
 */

const C = {
  phosphore: 'var(--phosphore)',
  lumiere: 'var(--lumiere)',
  ambre: 'var(--ambre)',
  alarme: 'var(--alarme)',
  cyan: 'var(--cyan)',
  carbone: 'var(--carbone)',
  circuit: 'var(--circuit)',
  ivoire: 'var(--ivoire)',
  muted: 'var(--muted)',
};

export const PRESENCE_COLOR: Record<string, string> = {
  standby: C.cyan, nominal: C.phosphore, analysis: C.cyan, creative: C.ambre,
  warning: C.ambre, critical: C.alarme, offline: C.alarme,
};

/** Pastille d'état + libellé textuel (couleur jamais seule). */
export function StatusDot({ state, label, demo = false, size = 10, intensity = 1, pulse = false }: { state: string; label?: string; demo?: boolean; size?: number; intensity?: number; pulse?: boolean }) {
  const color = PRESENCE_COLOR[state] ?? C.phosphore;
  // intensité lumineuse modulée (Presence V2) ; pas d'animation en mode statique/reduced-motion
  const glow = Math.max(0, Math.min(1, intensity));
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const style: React.CSSProperties = pulse && !reduced
    ? { animation: `nostromo-pulse ${1.6 / Math.max(0.3, glow)}s ease-in-out infinite` }
    : {};
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined}>
      <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" style={{ filter: `drop-shadow(0 0 ${2 + 6 * glow}px ${color})`, opacity: 0.55 + 0.45 * glow, ...style }}>
        <circle cx="5" cy="5" r="4" fill="none" stroke={color} strokeWidth="1.2" />
        <circle cx="5" cy="5" r="2.4" fill={color} />
      </svg>
      {label && <span style={{ fontSize: 10, letterSpacing: '.08em', textTransform: 'uppercase', color, opacity: 0.6 + 0.4 * glow }}>{label}</span>}
    </span>
  );
}

/** Indicateur de présence complet : état backend + intensité modulée + curseur de streaming. */
export function PresenceIndicator({ state, label, intensity = 0.6, streaming = false, mode = 'immersif' }: { state: string; label: string; intensity?: number; streaming?: boolean; mode?: 'immersif' | 'discret' | 'statique' | 'silence' }) {
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const anim = mode === 'immersif' && !reduced;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <StatusDot state={state} label={label} intensity={intensity} pulse={anim && streaming} />
      {streaming && anim && <span aria-hidden="true" style={{ color: C.cyan, animation: 'nostromo-pulse 0.9s ease-in-out infinite' }}>▌</span>}
      {streaming && !anim && <span aria-hidden="true" style={{ color: C.cyan }}>▌</span>}
    </span>
  );
}

/** Jauge vectorielle 0..1 avec valeur textuelle. */
export function Gauge({ value, label, demo = false, width = 120 }: { value: number; label?: string; demo?: boolean; width?: number }) {
  const v = Math.max(0, Math.min(1, value));
  const color = v > 0.9 ? C.alarme : v > 0.7 ? C.ambre : C.phosphore;
  return (
    <span data-demo={demo || undefined} style={{ display: 'inline-block' }} title={demo ? 'DÉMONSTRATION — données fictives' : undefined}>
      <svg width={width} height={26} viewBox="0 0 120 26" role="img" aria-label={label ? `${label} ${Math.round(v * 100)}%` : `${Math.round(v * 100)}%`}>
        <rect x="1" y="10" width="118" height="6" fill="none" stroke={C.circuit} strokeWidth="1" />
        <rect x="1" y="10" width={118 * v} height="6" fill={color} opacity="0.85" />
        {[0.25, 0.5, 0.75].map((t) => <line key={t} x1={1 + 118 * t} y1="8" x2={1 + 118 * t} y2="18" stroke={C.ivoire} strokeWidth="0.6" opacity="0.5" />)}
      </svg>
      {label && <span style={{ fontSize: 10, color: C.muted ?? C.ivoire }}>{label} {Math.round(v * 100)}%</span>}
    </span>
  );
}

/** Courbe / sparkline depuis un tableau réel de nombres. */
export function Sparkline({ data, width = 120, height = 32, color, demo = false, label }: { data: number[]; width?: number; height?: number; color?: string; demo?: boolean; label?: string }) {
  const pts = data.length > 1 ? data : [0, 0];
  const max = Math.max(1e-9, ...pts);
  const step = width / (pts.length - 1 || 1);
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(height - 2 - (p / max) * (height - 4)).toFixed(1)}`).join(' ');
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined} style={{ display: 'inline-block' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label ?? 'courbe'}>
      <path d={d} fill="none" stroke={color ?? C.phosphore} strokeWidth="1.4" />
    </svg>
    </span>
  );
}

/** Histogramme depuis un tableau de bins réels. */
export function Histogram({ bins, width = 120, height = 40, demo = false, label }: { bins: number[]; width?: number; height?: number; demo?: boolean; label?: string }) {
  const max = Math.max(1, ...bins);
  const bw = width / bins.length;
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined} style={{ display: 'inline-block' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label ?? 'histogramme'}>
      {bins.map((b, i) => (
        <rect key={i} x={i * bw + 0.5} y={height - (b / max) * (height - 2)} width={Math.max(0.5, bw - 1)} height={Math.max(0.5, (b / max) * (height - 2))} fill={C.phosphore} opacity="0.8" />
      ))}
    </svg>
    </span>
  );
}

/** Oscilloscope : points récents, balayage vectoriel discret. */
export function Scope({ samples, width = 160, height = 40, demo = false }: { samples: number[]; width?: number; height?: number; demo?: boolean }) {
  const n = Math.max(2, samples.length);
  const step = width / (n - 1);
  const mid = height / 2;
  const d = samples.map((s, i) => `${i === 0 ? 'M' : 'L'}${(i * step).toFixed(1)},${(mid - Math.max(-1, Math.min(1, s)) * (mid - 2)).toFixed(1)}`).join(' ');
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined} style={{ display: 'inline-block' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="oscilloscope">
      <line x1="0" y1={mid} x2={width} y2={mid} stroke={C.circuit} strokeWidth="1" />
      <path d={d} fill="none" stroke={C.cyan} strokeWidth="1.2" />
    </svg>
    </span>
  );
}

/** Symbole machine (nœud Mother Connect) — données réelles : id, état, charge. */
export function MachineGlyph({ id, state, loadPct, demo = false }: { id: string; state: string; loadPct?: number; demo?: boolean }) {
  const color = PRESENCE_COLOR[state] ?? C.phosphore;
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined} style={{ display: 'inline-block' }}>
      <svg width="46" height="40" viewBox="0 0 46 40" role="img" aria-label={`machine ${id}`}>
      <rect x="3" y="4" width="40" height="26" rx="2" fill="none" stroke={color} strokeWidth="1.4" />
      <line x1="3" y1="12" x2="43" y2="12" stroke={color} strokeWidth="1" />
      <circle cx="8" cy="8" r="1.6" fill={color} />
      <text x="23" y="23" textAnchor="middle" fontSize="8" fill={C.ivoire} fontFamily="monospace">{id.slice(0, 8)}</text>
      {loadPct !== undefined && <rect x="3" y="33" width={40 * Math.max(0, Math.min(1, loadPct / 100))} height="3" fill={color} />}
    </svg>
    </span>
  );
}

/** Symbole service : oktagon + état. */
export function ServiceGlyph({ label, ok, demo = false }: { label: string; ok: boolean; demo?: boolean }) {
  const color = ok ? C.phosphore : C.alarme;
  const pts = [12, 2, 22, 2, 30, 10, 30, 20, 22, 28, 12, 28, 4, 20, 4, 10].map((v, i, a) => `${a[i] ?? 0},${v}`).join(' ');
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined} style={{ display: 'inline-block' }}>
      <svg width="32" height="32" viewBox="0 0 32 32" role="img" aria-label={`service ${label} ${ok ? 'ok' : 'ko'}`}>
      <polygon points={pts} fill="none" stroke={color} strokeWidth="1.4" />
      <text x="16" y="19" textAnchor="middle" fontSize="7" fill={C.ivoire} fontFamily="monospace">{label.slice(0, 4)}</text>
    </svg>
    </span>
  );
}

/** Connecteur réseau entre deux nœuds (ligne + flèche), état réel. */
export function Connector({ from, to, active, demo = false }: { from: { x: number; y: number }; to: { x: number; y: number }; active: boolean; demo?: boolean }) {
  return (
    <line x1={from.x} y1={from.y} x2={to.x} y2={to.y}
      stroke={active ? C.phosphore : C.alarme} strokeWidth="1.4"
      strokeDasharray={active ? undefined : '4 3'} data-demo={demo || undefined} />
  );
}

/** Barre de progression avec pourcentage textuel. */
export function Progress({ value, label, demo = false, width = 140 }: { value: number; label?: string; demo?: boolean; width?: number }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <span data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined}>
      <svg width={width} height={10} viewBox={`0 0 ${width} 10`} role="img" aria-label={label ? `${label} ${Math.round(v * 100)}%` : undefined}>
        <rect x="0.5" y="0.5" width={width - 1} height="9" fill="none" stroke={C.circuit} />
        <rect x="1" y="1" width={(width - 2) * v} height="8" fill={C.phosphore} opacity="0.7" />
      </svg>
      {label && <span style={{ fontSize: 10, color: C.ivoire }}> {label} {Math.round(v * 100)}%</span>}
    </span>
  );
}

/** Carte de capacité : nom + état réel + métrique. */
export function CapabilityCard({ name, available, detail, demo = false }: { name: string; available: boolean; detail?: string; demo?: boolean }) {
  return (
    <div style={{ border: `1px solid ${available ? C.phosphore : C.alarme}`, padding: '6px 8px', borderRadius: 3, display: 'inline-flex', gap: 8, alignItems: 'center' }}
      data-demo={demo || undefined} title={demo ? 'DÉMONSTRATION — données fictives' : undefined}>
      <StatusDot state={available ? 'nominal' : 'offline'} label={available ? 'OK' : 'KO'} />
      <span style={{ fontSize: 11 }}>{name}</span>
      {detail && <span style={{ fontSize: 10, color: C.muted ?? C.ivoire }}>{detail}</span>}
    </div>
  );
}
