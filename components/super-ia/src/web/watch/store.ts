/**
 * V09 — Mother Watch : stockage SQLite local de la veille (flux, articles, réglages).
 * Base dans le home de contrôle (jamais dans le coffre documentaire ni le vault).
 */
import { DatabaseSync } from "node:sqlite";
import { chmod, lstat, mkdir, realpath } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export type ItemState = "unread" | "read" | "favorite" | "archived";

export interface FeedRow {
  id: number; url: string; title: string; category: string; priority: number;
  active: number; addedAt: string; lastFetchedAt: string | null; lastError: string | null;
}

export interface ItemRow {
  id: number; feedId: number; guid: string; url: string; title: string; author: string;
  publishedAt: string; content: string; summary: string; hash: string; state: ItemState;
  lang: string; fetchedAt: string; feedTitle: string; feedCategory: string;
}

export const DEFAULT_SETTINGS = {
  dailyCap: 30, // objectif de lecture quotidien (indicatif, hérité de la feuille de route RSS)
  refreshMinutes: 120,
  preferFrench: true, // objectif indicatif ~70 % de sources francophones
  maxArticleBytes: 200_000,
  summaryEnabled: false, // résumés IA locaux : jamais automatiques, sur demande explicite uniquement
  excludeKeywords: ["reddit", "sponsored", "promo", "crypto", "rumeur"] as string[],
  categoryBudgets: {
    "linux-os": 6, "reseaux-tssr": 4, "cybersecurite": 5, "ia-locale": 4, "dev": 3,
    "electronique": 4, "radio-lora": 2, "photo": 2, "musique-synthes": 3, "economie-trading": 2,
  } as Record<string, number>,
};

/** Migration V2 : anciens dossiers emoji Obsidian + libellés FR → 10 centres d'intérêt MU-TH-UR 6001. */
export const CATEGORY_MIGRATION_V2: Record<string, string> = {
  "🛡️ SÉCURITÉ": "cybersecurite",
  "☠️ CYBER & PIRATAGE": "cybersecurite",
  "🔐 CHIFFREMENT": "cybersecurite",
  "💻 SYSTÈMES": "linux-os",
  "🌐 RÉSEAU": "reseaux-tssr",
  "🏠 HOMELAB": "reseaux-tssr",
  "☁️ CLOUD": "reseaux-tssr",
  "🔧 FIRMWARES": "electronique",
  "🛠️ MAKER": "electronique",
  "🎹 MUSIQUE": "musique-synthes",
  "📷 PHOTO": "photo",
  "🕹️ RÉTRO & JEUX": "electronique",
  "🛸 DRONES & RADIO": "radio-lora",
  "🤖 IA": "ia-locale",
  "🪙 CRYPTO & TRADING": "economie-trading",
  "🖥️ MATOS": "electronique",
  // Libellés français usuels (imports OPML externes).
  "Cybersécurité": "cybersecurite",
  "Linux & systèmes": "linux-os",
  "Linux et systèmes d'exploitation": "linux-os",
  "Réseaux & TSSR": "reseaux-tssr",
  "Réseaux et administration TSSR": "reseaux-tssr",
  "IA locale": "ia-locale",
  "Intelligence artificielle locale": "ia-locale",
  "Développement": "dev",
  "Développement informatique": "dev",
  "Électronique · ESP32 · RPi": "electronique",
  "Électronique, ESP32 et Raspberry Pi": "electronique",
  "Radio · LoRa · Meshtastic": "radio-lora",
  "Radio, LoRa et Meshtastic": "radio-lora",
  "Photo": "photo",
  "Photographie argentique et numérique": "photo",
  "Musique & synthés": "musique-synthes",
  "Musique électronique et synthétiseurs": "musique-synthes",
  "Économie & trading": "economie-trading",
  "Économie et trading": "economie-trading",
};

/** Normalise une catégorie (forme canonique NFKC, sélecteurs de variation retirés, espaces compactés). */
const normalizeCategory = (c: string): string => c.normalize("NFKC").replace(/\uFE0F/g, "").replace(/\s+/g, " ").trim();

/** Réserve : catégorie d'origine « 90 — Réserve (manuel) » → slug "reserve", flux inactif (jamais supprimé). */
export const RESERVE_CATEGORY = "reserve";
const isReserveCategory = (c: string): boolean => /^90\s*[-—]\s*réserve/i.test(c) || /^reserve$/i.test(c) || /^réserve$/i.test(c);

/** Ajustements fins par URL (firmwares radio → radio-lora, routeurs → reseaux-tssr, etc.). */
const FEED_CATEGORY_OVERRIDES: [RegExp, string][] = [
  [/meshtastic|expresslrs|edgetx|betaflight|oscarliang|rtl-sdr/i, "radio-lora"],
  [/openwrt|opnsense|netgate|pfsense|proxmox|docker|aws\.|azure\.|cloudflare|apnic|ripe|bortzmeyer|selfh\.st/i, "reseaux-tssr"],
  [/lemagit|it-connect/i, "reseaux-tssr"],
  [/godot|libretro|retroarch/i, "dev"],
  [/magiclantern/i, "photo"],
  [/op1repacker|op-forums|teenageengineering/i, "musique-synthes"],
];

/** Catégorie V2 d'un flux : override URL, sinon mapping de catégorie (normalisé), sinon inchangé. */
export function migrateCategoryV2(url: string, category: string): string {
  if (isReserveCategory(category)) return RESERVE_CATEGORY; // la réserve prime sur tout
  for (const [re, target] of FEED_CATEGORY_OVERRIDES) if (re.test(url)) return target;
  const norm = normalizeCategory(category);
  if (CATEGORY_MIGRATION_V2[norm] !== undefined) return CATEGORY_MIGRATION_V2[norm];
  for (const [k, v] of Object.entries(CATEGORY_MIGRATION_V2)) {
    if (normalizeCategory(k) === norm) return v;
  }
  return category;
}

export class WatchStore {
  private db: DatabaseSync;
  private constructor(db: DatabaseSync) { this.db = db; }

  static async open(path: string): Promise<WatchStore> {
    const target = resolve(path);
    await mkdir(dirname(target), { recursive: true });
    const parent = await realpath(dirname(target));
    const existing = await lstat(target).catch(() => null);
    if (existing && (!existing.isFile() || existing.isSymbolicLink())) throw new Error("Base Watch non régulière.");
    const db = new DatabaseSync(target);
    await chmod(target, 0o600).catch(() => {});
    db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=DELETE;");
    db.exec(`CREATE TABLE IF NOT EXISTS feeds(
      id INTEGER PRIMARY KEY, url TEXT UNIQUE NOT NULL, title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'divers', priority INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1, addedAt TEXT NOT NULL, lastFetchedAt TEXT, lastError TEXT);`);
    db.exec(`CREATE TABLE IF NOT EXISTS items(
      id INTEGER PRIMARY KEY, feedId INTEGER NOT NULL, guid TEXT NOT NULL, url TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL, author TEXT NOT NULL DEFAULT '', publishedAt TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', hash TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'unread', lang TEXT NOT NULL DEFAULT '', fetchedAt TEXT NOT NULL,
      UNIQUE(feedId, guid))`);
    db.exec("CREATE INDEX IF NOT EXISTS idx_items_state ON items(state, fetchedAt);");
    db.exec(`CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);`);
    const store = new WatchStore(db);
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
      db.prepare("INSERT OR IGNORE INTO settings VALUES (?,?)").run(k, JSON.stringify(v));
    }
    store.migrateCategoriesV2();
    return store;
  }

  /**
   * Migration V2 (MU-TH-UR 6001 LOT 02), rejouée à chaque ouverture : idempotente par
   * construction (les slugs V2 sont laissés tels quels). Recatégorise les anciens dossiers
   * emoji Obsidian vers les 10 centres d'intérêt et passe la réserve en inactif.
   * Aucun abonnement supprimé, aucun article supprimé, les états (lus/favoris/archives) sont préservés.
   */
  private migrateCategoriesV2(): void {
    const rows = this.db.prepare("SELECT id, url, category, active FROM feeds").all() as { id: number; url: string; category: string; active: number }[];
    const updCat = this.db.prepare("UPDATE feeds SET category=? WHERE id=?");
    const updActive = this.db.prepare("UPDATE feeds SET active=0 WHERE id=?");
    for (const r of rows) {
      if (isReserveCategory(r.category) && r.active) updActive.run(r.id);
      const cat = migrateCategoryV2(r.url, r.category);
      if (cat !== r.category) updCat.run(cat, r.id);
    }
  }

  close(): void { this.db.close(); }

  settings(): Record<string, unknown> {
    const rows = this.db.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
    const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const r of rows) { try { out[r.key] = JSON.parse(r.value); } catch { /* ignore */ } }
    return out;
  }

  updateSettings(patch: Record<string, unknown>): Record<string, unknown> {
    const current = this.settings();
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in DEFAULT_SETTINGS)) continue; // clés inconnues refusées
      current[k] = v;
      this.db.prepare("INSERT OR REPLACE INTO settings VALUES (?,?)").run(k, JSON.stringify(v));
    }
    return current;
  }

  listFeeds(): FeedRow[] {
    return this.db.prepare("SELECT * FROM feeds ORDER BY category, priority DESC, title").all() as unknown as FeedRow[];
  }

  addFeed(url: string, title: string, category: string, priority: number): FeedRow {
    const info = this.db.prepare("INSERT INTO feeds(url,title,category,priority,addedAt) VALUES (?,?,?,?,?)")
      .run(url, title, category, priority, new Date().toISOString());
    return this.db.prepare("SELECT * FROM feeds WHERE id=?").get(Number(info.lastInsertRowid)) as unknown as FeedRow;
  }

  getFeed(id: number): FeedRow | undefined {
    return this.db.prepare("SELECT * FROM feeds WHERE id=?").get(id) as unknown as FeedRow | undefined;
  }

  deleteFeed(id: number): void {
    this.db.prepare("DELETE FROM items WHERE feedId=?").run(id);
    this.db.prepare("DELETE FROM feeds WHERE id=?").run(id);
  }

  markFetched(id: number, error: string | null): void {
    this.db.prepare("UPDATE feeds SET lastFetchedAt=?, lastError=? WHERE id=?").run(new Date().toISOString(), error, id);
  }

  findItem(feedId: number, guid: string): ItemRow | undefined {
    return this.db.prepare("SELECT * FROM items WHERE feedId=? AND guid=?").get(feedId, guid) as unknown as ItemRow | undefined;
  }

  /** Insertion avec déduplication ; retourne null si doublon. */
  addItem(feedId: number, item: { guid: string; url: string; title: string; author: string; publishedAt: string; content: string; summary: string; hash: string; lang: string }): ItemRow | null {
    if (this.findItem(feedId, item.guid)) return null;
    const info = this.db.prepare(`INSERT INTO items(feedId,guid,url,title,author,publishedAt,content,summary,hash,state,lang,fetchedAt)
      VALUES (?,?,?,?,?,?,?,?,?,'unread',?,?)`)
      .run(feedId, item.guid, item.url, item.title.slice(0, 500), item.author.slice(0, 200), item.publishedAt, item.content, item.summary.slice(0, 2000), item.hash, item.lang, new Date().toISOString());
    return this.db.prepare("SELECT i.*, f.title AS feedTitle, f.category AS feedCategory FROM items i JOIN feeds f ON f.id=i.feedId WHERE i.id=?")
      .get(Number(info.lastInsertRowid)) as unknown as ItemRow;
  }

  countsToday(): number {
    return (this.db.prepare("SELECT COUNT(*) AS n FROM items WHERE date(fetchedAt)=date('now')").get() as { n: number }).n;
  }

  countsByCategoryToday(): Record<string, number> {
    const rows = this.db.prepare("SELECT f.category AS c, COUNT(*) AS n FROM items i JOIN feeds f ON f.id=i.feedId WHERE date(i.fetchedAt)=date('now') GROUP BY f.category").all() as { c: string; n: number }[];
    return Object.fromEntries(rows.map((r) => [r.c, r.n]));
  }

  listItems(filter: { state?: string; category?: string; q?: string; feedId?: number; lang?: string; limit?: number }): ItemRow[] {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.state) { where.push("i.state=?"); params.push(filter.state); }
    if (filter.category) { where.push("f.category=?"); params.push(filter.category); }
    if (filter.feedId) { where.push("i.feedId=?"); params.push(filter.feedId); }
    if (filter.lang) { where.push("i.lang=?"); params.push(filter.lang); }
    if (filter.q) { where.push("(i.title LIKE ? OR i.summary LIKE ?)"); params.push(`%${filter.q}%`, `%${filter.q}%`); }
    const limit = Math.min(filter.limit ?? 200, 500);
    return this.db.prepare(`SELECT i.*, f.title AS feedTitle, f.category AS feedCategory FROM items i JOIN feeds f ON f.id=i.feedId ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY i.fetchedAt DESC LIMIT ?`)
      .all(...params, limit) as unknown as ItemRow[];
  }

  getItem(id: number): ItemRow | undefined {
    return this.db.prepare("SELECT i.*, f.title AS feedTitle, f.category AS feedCategory FROM items i JOIN feeds f ON f.id=i.feedId WHERE i.id=?").get(id) as unknown as ItemRow | undefined;
  }

  setState(id: number, state: ItemState): void {
    this.db.prepare("UPDATE items SET state=? WHERE id=?").run(state, id);
  }

  /** Mise à jour d'un abonnement (titre, catégorie, priorité, actif). Aucun flux supprimé ici. */
  updateFeed(id: number, patch: { title?: string; category?: string; priority?: number; active?: boolean }): FeedRow | undefined {
    const feed = this.getFeed(id);
    if (!feed) return undefined;
    this.db.prepare("UPDATE feeds SET title=?, category=?, priority=?, active=? WHERE id=?").run(
      patch.title !== undefined ? String(patch.title).slice(0, 200) : feed.title,
      patch.category !== undefined ? migrateCategoryV2(feed.url, String(patch.category).slice(0, 60)) : feed.category,
      patch.priority !== undefined ? Math.max(0, Math.min(99, Number(patch.priority) || 0)) : feed.priority,
      patch.active !== undefined ? (patch.active ? 1 : 0) : feed.active,
      id,
    );
    return this.getFeed(id);
  }

  /** Marquage collectif : par ids explicites ou par filtre (catégorie, flux, recherche, état courant). */
  setStateFiltered(state: ItemState, filter: { ids?: number[]; category?: string; feedId?: number; q?: string; currentState?: string }): number {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.ids?.length) { where.push(`i.id IN (${filter.ids.map(() => "?").join(",")})`); params.push(...filter.ids); }
    if (filter.category) { where.push("f.category=?"); params.push(filter.category); }
    if (filter.feedId) { where.push("i.feedId=?"); params.push(filter.feedId); }
    if (filter.currentState) { where.push("i.state=?"); params.push(filter.currentState); }
    if (filter.q) { where.push("(i.title LIKE ? OR i.summary LIKE ?)"); params.push(`%${filter.q}%`, `%${filter.q}%`); }
    const sql = `UPDATE items SET state=? WHERE id IN (SELECT i.id FROM items i JOIN feeds f ON f.id=i.feedId ${where.length ? "WHERE " + where.join(" AND ") : ""})`;
    return Number(this.db.prepare(sql).run(state, ...params).changes);
  }

  /** Catégories avec compteurs de flux et d'articles non lus (navigation latérale). */
  categoriesWithCounts(): { category: string; feeds: number; activeFeeds: number; unread: number; total: number }[] {
    const rows = this.db.prepare(`SELECT f.category AS c, COUNT(DISTINCT f.id) AS feeds, SUM(DISTINCT f.active) AS activeFeeds,
      SUM(CASE WHEN i.state='unread' THEN 1 ELSE 0 END) AS unread, COUNT(i.id) AS total
      FROM feeds f LEFT JOIN items i ON i.feedId=f.id GROUP BY f.category ORDER BY f.category`).all() as { c: string; feeds: number; activeFeeds: number; unread: number; total: number }[];
    return rows.map((r) => ({ category: r.c, feeds: r.feeds, activeFeeds: r.activeFeeds ?? 0, unread: r.unread ?? 0, total: r.total ?? 0 }));
  }

  counts(): Record<string, number> {
    const rows = this.db.prepare("SELECT state, COUNT(*) AS n FROM items GROUP BY state").all() as { state: string; n: number }[];
    return Object.fromEntries(rows.map((r) => [r.state, r.n]));
  }
}
