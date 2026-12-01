/**
 * NETWORK-EXPANSION-02 LOT 4 — découverte LAN mDNS/DNS-SD (sans dépendance externe).
 *
 * Règles absolues :
 * - La découverte n'est JAMAIS une autorisation : un pair découvert doit encore être
 *   enrôlé (invitation + pair + approbation) et authentifié (empreinte mTLS) avant tout échange.
 * - Annonce `_mother._tcp.local` sur 224.0.0.251:5353 avec TXT : id, empreinte (sha256 tronquée),
 *   port, version. La clé privée ne figure JAMAIS dans les annonces.
 * - Fonctionne hors ligne (LAN sans Internet) ; le Cloud reste un relais facultatif.
 * - Aucune attente infinie : query avec timeout strict.
 *
 * Implémentation en Uint8Array pur (le typage Buffer du projet est un stub) — testable hors réseau.
 */
import { createHash } from "node:crypto";

export const MDNS_ADDR = "224.0.0.251";
export const MDNS_PORT = 5353;
export const SERVICE_TYPE = "_mother._tcp.local";

export interface DiscoveredPeer {
  id: string;
  fingerprintPrefix: string;
  host: string;
  port: number;
  version: string;
  txt: Record<string, string>;
  discoveredAt: string;
  /** Toujours false à la découverte : la découverte n'autorise rien. */
  authorized: false;
}

const te = new TextEncoder();
const td = new TextDecoder();

/** Encode un nom DNS (labels) — pur, testable sans réseau. */
export function encodeName(name: string): Uint8Array {
  const parts = name.split(".").filter(Boolean);
  const out: number[] = [];
  for (const p of parts) {
    const b = te.encode(p);
    if (b.length > 63) throw new Error("label DNS trop long");
    out.push(b.length, ...b);
  }
  out.push(0);
  return new Uint8Array(out);
}

/** Décode un nom DNS à l'offset — pur, testable. */
export function decodeName(buf: Uint8Array, offset: number): { name: string; next: number } {
  const labels: string[] = [];
  let i = offset;
  for (;;) {
    const len = buf[i];
    if (len === 0) { i++; break; }
    if ((len & 0xc0) === 0xc0) {
      const ptr = ((len & 0x3f) << 8) | buf[i + 1];
      const sub = decodeName(buf, ptr);
      labels.push(...sub.name.split(".").filter(Boolean));
      i += 2;
      break;
    }
    labels.push(td.decode(buf.subarray(i + 1, i + 1 + len)));
    i += 1 + len;
  }
  return { name: labels.join("."), next: i };
}

function u16(v: number): number[] { return [v >> 8, v & 0xff]; }
function u32(v: number): number[] { return [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]; }

/** Construit le TXT record mDNS pour notre annonce. */
export function buildTxtRecord(info: { id: string; fingerprint: string; port: number; version: string }): Uint8Array {
  const kv = [
    `id=${info.id}`,
    `fp=${createHash("sha256").update(info.fingerprint).digest("hex").slice(0, 16)}`,
    `port=${info.port}`,
    `v=${info.version}`,
    "auth=pair-required", // la découverte n'autorise jamais
  ];
  const out: number[] = [];
  for (const s of kv) {
    const b = te.encode(s);
    out.push(b.length, ...b);
  }
  return new Uint8Array(out);
}

/** Paquet mDNS de réponse (PTR/SRV/TXT) — testable hors réseau. */
export function buildAnnouncement(info: { id: string; fingerprint: string; host: string; port: number; version: string }): Uint8Array {
  const header = [...u16(0), ...u16(0x8400), ...u16(0), ...u16(3), ...u16(0), ...u16(0)];
  const ptrName = encodeName(SERVICE_TYPE);
  const srvName = encodeName(`mother-${info.id}.${SERVICE_TYPE}`);
  const txt = buildTxtRecord(info);
  const hostName = encodeName(info.host);
  const srvRdata = [...u16(0), ...u16(0), ...u16(info.port), ...hostName];
  const enc = (name: Uint8Array, type: number, rdata: number[]) => [
    ...name, ...u16(type), ...u16(0x8001), ...u32(30), ...u16(rdata.length), ...rdata,
  ];
  const ptrRdata = [...srvName];
  return new Uint8Array([
    ...header,
    ...enc(ptrName, 12, ptrRdata),
    ...enc(srvName, 33, srvRdata),
    ...enc(srvName, 16, [...txt]),
  ]);
}

/** Parse les réponses mDNS reçues → pairs découverts (jamais autorisés). Pur, testable. */
export function parseMdnsResponse(buf: Uint8Array, fromHost: string): DiscoveredPeer[] {
  if (buf.length < 12) return [];
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const an = dv.getUint16(6);
  const qd = dv.getUint16(4);
  const out: DiscoveredPeer[] = [];
  let off = 12;
  for (let i = 0; i < qd; i++) { const n = decodeName(buf, off); off = n.next + 4; }
  for (let i = 0; i < an && off < buf.length; i++) {
    try {
      const n = decodeName(buf, off); off = n.next;
      const type = dv.getUint16(off); const rlen = dv.getUint16(off + 8); off += 10;
      const rdata = buf.subarray(off, off + rlen); off += rlen;
      if (type === 16) { // TXT
        const txt: Record<string, string> = {};
        let p = 0;
        while (p < rdata.length) {
          const l = rdata[p];
          const s = td.decode(rdata.subarray(p + 1, p + 1 + l));
          const eq = s.indexOf("=");
          if (eq > 0) txt[s.slice(0, eq)] = s.slice(eq + 1);
          p += 1 + l;
        }
        if (txt.id) out.push({ id: txt.id, fingerprintPrefix: txt.fp ?? "", host: fromHost, port: Number(txt.port ?? 0), version: txt.v ?? "", txt, discoveredAt: new Date().toISOString(), authorized: false });
      }
    } catch { break; }
  }
  return out;
}
