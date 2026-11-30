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
    "linux-devops": 6, "ia-locale-code": 5, "securite-reseau": 4, "electronique": 4,
    "audio": 3, "photo": 2, "quant": 2, "radio-drones-jeux": 2, "sciences": 2,
  } as Record<string, number>,
};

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
    return store;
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

  listItems(filter: { state?: string; category?: string; q?: string; feedId?: number; limit?: number }): ItemRow[] {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.state) { where.push("i.state=?"); params.push(filter.state); }
    if (filter.category) { where.push("f.category=?"); params.push(filter.category); }
    if (filter.feedId) { where.push("i.feedId=?"); params.push(filter.feedId); }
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

  counts(): Record<string, number> {
    const rows = this.db.prepare("SELECT state, COUNT(*) AS n FROM items GROUP BY state").all() as { state: string; n: number }[];
    return Object.fromEntries(rows.map((r) => [r.state, r.n]));
  }
}
