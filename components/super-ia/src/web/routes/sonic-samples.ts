/**
 * SAMPLES FIX 01 — sert la banque Azothwave EXISTANTE (~/.superia/sonic-lab,
 * surcharge SUPERIA_SONIC_LAB_DIR) au cockpit Mother, en lecture seule.
 * Aucun nouveau banque, aucune écriture dans le stock. Boucle locale uniquement.
 * Contrat identique au bridge Obsidian (essential.json azoth-essential-v1 + WAV).
 */
import {createHash} from "node:crypto";
import {realpath, readFile, stat, appendFile, open} from "node:fs/promises";
import {join, relative, resolve, sep, isAbsolute} from "node:path";

const PAGE = 40;
const MAX_CATALOG = 64 * 1024 * 1024;
const MAX_WAV = 8 * 1024 * 1024;
const MAX_REGISTRY = 16 * 1024 * 1024;
const FAMILIES = new Set(["BASS", "CYMBALS", "KICKS", "LOOPS", "MELODIES", "PERC", "SFX", "SNARES", "SYNTHS", "VOIX"]);

const norm = (s: string) => String(s).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const soundIdOf = (data: Uint8Array) => "az_" + createHash("sha256").update(data).digest("hex");

type CatalogEntry = { path: string; name: string; family: string; duration?: number; bpmHint?: number | null; bytes: number; mtimeMs: number };
type Catalog = { stamp: number; root: string; entries: CatalogEntry[] };

async function loadCatalog(base: string): Promise<Catalog> {
  const root = await realpath(join(base, "samples"));
  const file = join(base, "essential.json");
  const st = await stat(file).catch(() => { throw Object.assign(new Error("Azothwave : index essential.json absent. Configurer la banque locale."), { status: 503 }); });
  if (st.size > MAX_CATALOG) throw Object.assign(new Error("Catalogue trop volumineux"), { status: 500 });
  const c = JSON.parse(await readFile(file, "utf8"));
  if (c.format !== "azoth-essential-v1" || !Array.isArray(c.active) || c.active.length > 150000) throw Object.assign(new Error("Catalogue Azothwave invalide"), { status: 500 });
  if (c.source !== root) throw Object.assign(new Error("Azothwave : index créé pour un autre chemin. Réindexer la banque locale."), { status: 503 });
  const entries: CatalogEntry[] = c.active.map((e: any) => {
    if (typeof e?.path !== "string" || typeof e?.name !== "string" || typeof e?.family !== "string" || !FAMILIES.has(e.family)) throw Object.assign(new Error("Entrée catalogue invalide"), { status: 500 });
    return { path: e.path, name: e.name, family: e.family, duration: e.duration, bpmHint: e.bpmHint ?? null, bytes: e.bytes, mtimeMs: e.mtimeMs };
  });
  return { stamp: st.mtimeMs, root, entries };
}

function checkFolder(folder: unknown): string | null {
  if (folder === undefined || folder === null) return null;
  if (typeof folder !== "string" || folder.length > 2048 || folder.startsWith("/") || folder.includes("\\") || folder.includes("\0")) throw Object.assign(new Error("Dossier invalide"), { status: 400 });
  if (folder.split("/").some((x) => x === ".." || x === ".")) throw Object.assign(new Error("Dossier invalide"), { status: 400 });
  return folder;
}

export async function handleSonicSamplesRoute(
  request: any,
  url: URL,
  sendJson: (response: any, status: number, payload: unknown) => void,
  response: any,
  controlHome: string,
): Promise<boolean> {
  const path = url.pathname;
  if (!path.startsWith("/api/sonic/samples")) return false;
  const base = process.env.SUPERIA_SONIC_LAB_DIR || join(controlHome, "sonic-lab");
  try {
    if (path === "/api/sonic/samples/search" && request.method === "GET") {
      const c = await loadCatalog(base);
      const q = norm(url.searchParams.get("q") ?? "").trim().slice(0, 120);
      const family = url.searchParams.get("family") ?? "ALL";
      const offset = Number(url.searchParams.get("offset") ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset > 150000) throw Object.assign(new Error("Pagination invalide"), { status: 400 });
      const folder = checkFolder(url.searchParams.get("folder") ?? null);
      if (family !== "ALL" && !FAMILIES.has(family)) throw Object.assign(new Error("Famille invalide"), { status: 400 });
      const prefix = folder ? folder + "/" : "";
      const found: unknown[] = []; const folders = new Map<string, number>(); let total = 0;
      for (let key = 0; key < c.entries.length; key++) {
        const e = c.entries[key]; const rel = e.path;
        if (family !== "ALL" && e.family !== family) continue;
        if (q && !norm(e.name).includes(q) && !norm(rel).includes(q)) continue;
        if (folder !== null && !rel.startsWith(prefix)) continue;
        const remainder = folder === null ? rel : rel.slice(prefix.length);
        const slash = remainder.indexOf("/");
        if (folder !== null && slash >= 0) { const name = remainder.slice(0, slash); if (name) folders.set(name, (folders.get(name) ?? 0) + 1); continue; }
        if (total >= offset && found.length < PAGE) {
          found.push({ key, stamp: c.stamp, name: e.name.slice(0, 220), folder: rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "", family: e.family, duration: e.duration ?? 0, bpmHint: e.bpmHint });
        }
        total++;
      }
      const dirs = [...folders].sort((a, b) => a[0].localeCompare(b[0], "fr", { numeric: true })).map(([name, count]) => ({ name, count }));
      sendJson(response, 200, { ok: true, total, entries: found, folders: dirs.slice(0, 500), folderCount: dirs.length });
      return true;
    }
    if (path === "/api/sonic/samples/read" && request.method === "GET") {
      const c = await loadCatalog(base);
      const stamp = Number(url.searchParams.get("stamp"));
      const key = Number(url.searchParams.get("key"));
      if (stamp !== c.stamp || !Number.isSafeInteger(key) || key < 0 || key >= c.entries.length) throw Object.assign(new Error("Catalogue changé : relancer la recherche"), { status: 409 });
      const e = c.entries[key];
      const bytes = await readWav(c.root, e);
      const soundId = soundIdOf(bytes);
      await appendFile(join(base, "sample-references.jsonl"), JSON.stringify({ id: soundId, path: e.path }) + "\n", { mode: 0o600 } as any).catch(() => {});
      response.statusCode = 200;
      response.setHeader("Content-Type", "audio/wav");
      response.setHeader("X-Sonic-Soundid", soundId);
      response.setHeader("X-Sonic-Stamp", String(c.stamp));
      response.setHeader("Cache-Control", "no-store");
      response.end(bytes);
      return true;
    }
    if (path === "/api/sonic/samples/resolve-alias" && request.method === "GET") {
      const alias = url.searchParams.get("alias") ?? "";
      if (!["bd","sd","hh","cp","piano"].includes(alias)) throw Object.assign(new Error("Alias interdit"), { status: 400 });
      const c = await loadCatalog(base);
      const file = join(base, "instrument-aliases.json");
      const st = await stat(file).catch(() => null);
      if (!st || !st.isFile() || st.size > 16384) throw Object.assign(new Error("Registre instruments indisponible"), { status: 404 });
      const map = JSON.parse(await readFile(file, "utf8"));
      const entry = map.format === "sonic-instruments-v1" && map.aliases?.[alias];
      if (!entry || !/^az_[a-f0-9]{64}$/.test(entry.id) || typeof entry.path !== "string") throw Object.assign(new Error("Instrument local non configuré"), { status: 404 });
      if (alias === "piano" && entry.root !== "c3") throw Object.assign(new Error("Fondamentale piano non qualifiée"), { status: 409 });
      const e = c.entries.find(x => x.path === entry.path);
      if (!e) throw Object.assign(new Error("Instrument absent du catalogue"), { status: 404 });
      const bytes = await readWav(c.root, e);
      const id = soundIdOf(bytes);
      if (id !== entry.id) throw Object.assign(new Error("Contenu instrument modifié"), { status: 409 });
      response.statusCode = 200;
      response.setHeader("Content-Type", "audio/wav");
      response.setHeader("X-Sonic-Soundid", id);
      if (alias === "piano") response.setHeader("X-Sonic-Root", "c3");
      response.setHeader("Cache-Control", "no-store");
      response.end(bytes);
      return true;
    }
    if (path === "/api/sonic/samples/resolve" && request.method === "GET") {
      const id = url.searchParams.get("id") ?? "";
      if (!/^az_[a-f0-9]{64}$/.test(id)) throw Object.assign(new Error("Identifiant invalide"), { status: 400 });
      const c = await loadCatalog(base);
      const reg = join(base, "sample-references.jsonl");
      const st = await stat(reg).catch(() => null);
      if (!st || st.size > MAX_REGISTRY) throw Object.assign(new Error("Sample local introuvable : " + id), { status: 404 });
      const rows = (await readFile(reg, "utf8")).split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } });
      const match = rows.reverse().find((x: any) => x?.id === id);
      const e = match && c.entries.find((x) => x.path === match.path);
      if (!e) throw Object.assign(new Error("Sample local introuvable : " + id), { status: 404 });
      const key = c.entries.indexOf(e);
      sendJson(response, 200, { ok: true, key, stamp: c.stamp });
      return true;
    }
    throw Object.assign(new Error("Route samples inconnue"), { status: 404 });
  } catch (err: any) {
    const status = err?.status ?? 500;
    sendJson(response, status, { ok: false, error: String(err?.message ?? err).slice(0, 200) });
    return true;
  }
}

async function readWav(root: string, e: CatalogEntry): Promise<Uint8Array> {
  const p = resolve(root, e.path);
  const rel = relative(root, p);
  if (!rel || rel === ".." || rel.startsWith(".." + sep) || isAbsolute(rel) || !p.toLowerCase().endsWith(".wav")) throw Object.assign(new Error("Chemin sample interdit"), { status: 400 });
  const resolved = await realpath(p).catch(() => { throw Object.assign(new Error("WAV absent du disque local"), { status: 404 }); });
  if (resolved !== p) throw Object.assign(new Error("Chemin sample symbolique interdit"), { status: 400 });
  const f = await open(p, "r");
  try {
    const s = await f.stat();
    if (!s.isFile() || s.size !== e.bytes || s.mtimeMs !== e.mtimeMs || s.size > MAX_WAV) throw Object.assign(new Error("Sample modifié ou trop grand"), { status: 409 });
    const data = await f.readFile();
    const after = await f.stat();
    if (after.size !== s.size || after.mtimeMs !== s.mtimeMs) throw Object.assign(new Error("Sample modifié"), { status: 409 });
    return data;
  } finally { await f.close(); }
}
