/**
 * V09 — Mother Watch : moteur de veille (RSS/Atom, OPML, déduplication, filtres).
 * - Le transport réseau est injecté : en production, webFetch de server.ts
 *   (SSRF : DNS épinglé, adresses privées refusées, redirections re-validées, taille plafonnée).
 * - Aucun traitement IA en fonctionnement courant.
 * - Les articles sont des données non fiables : le HTML est assaini au stockage,
 *   jamais de script exécuté, jamais d'instruction suivie.
 */
import { createHash } from "node:crypto";
import { migrateCategoryV2, RESERVE_CATEGORY, type WatchStore, type ItemState } from "./store.js";

export type FetchImpl = (url: string, maxChars: number) => Promise<string>;

export interface ParsedItem {
  guid: string; url: string; title: string; author: string; publishedAt: string;
  content: string; summary: string; lang: string;
}

const decodeEntities = (s: string): string =>
  s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, ent) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (ent[0] === "#") {
      const code = ent[1]?.toLowerCase() === "x" ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return named[ent] ?? m;
  });

const stripCdata = (s: string): string => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");

/** Assainit le HTML d'un article : retire scripts, styles, iframes, gestionnaires d'événements et javascript:. */
export function sanitizeHtml(html: string): string {
  return html
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)\b[^>]*\/?\s*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/<\s*\/?\s*[a-z0-9]+/gi, (m) => m); // conserve les balises sûres
}

const detectLang = (text: string, declared: string): string => {
  if (/^fr/i.test(declared)) return "fr";
  return /[àâäçéèêëîïôöùûüÿœæ]/i.test(text) ? "fr" : "en";
};

/** Analyse RSS 2.0 et Atom. Lance une erreur sur XML manifestement malformé. */
export function parseFeed(xml: string): { title: string; lang: string; items: ParsedItem[] } {
  if (!xml || !/<(rss|feed|rdf:RDF)[\s>]/i.test(xml)) throw new Error("XML malformé : pas de racine RSS/Atom.");
  const title = decodeEntities(stripCdata((xml.match(/<(?:channel|feed)[^>]*>\s*<title[^>]*>([\s\S]*?)<\/title>/i) || xml.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] ?? "")).trim();
  const lang = (xml.match(/xml:lang\s*=\s*"([^"]+)"/i) || [])[1] ?? "";
  const items: ParsedItem[] = [];
  // RSS 2.0
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const get = (tag: string): string => decodeEntities(stripCdata((block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i")) || [])[1] ?? "")).trim();
    const titleText = get("title") || "(sans titre)";
    const guid = get("guid") || get("link") || createHash("sha256").update(titleText + get("pubDate")).digest("hex");
    items.push({
      guid: guid.slice(0, 300),
      url: get("link"),
      title: titleText,
      author: get("author") || get("dc:creator"),
      publishedAt: get("pubDate") || get("published") || get("updated") || new Date().toISOString(),
      content: sanitizeHtml(get("description") || get("content:encoded")),
      summary: decodeEntities(stripCdata(get("description"))).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 400),
      lang: detectLang(titleText + " " + get("description"), lang),
    });
  }
  // Atom
  if (!items.length) {
    for (const m of xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)) {
      const block = m[0];
      const get = (tag: string): string => decodeEntities(stripCdata((block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i")) || [])[1] ?? "")).trim();
      const link = (block.match(/<link\b[^>]*href\s*=\s*"([^"]*)"/i) || [])[1] ?? get("link");
      const titleText = get("title") || "(sans titre)";
      const guid = get("id") || link || createHash("sha256").update(titleText + get("updated")).digest("hex");
      items.push({
        guid: guid.slice(0, 300),
        url: link,
        title: titleText,
        author: get("name") || get("author"),
        publishedAt: get("published") || get("updated") || new Date().toISOString(),
        content: sanitizeHtml(get("content") || get("summary")),
        summary: decodeEntities(stripCdata(get("summary"))).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 400),
        lang: detectLang(titleText + " " + get("summary"), lang),
      });
    }
  }
  if (!items.length && !/<(item|entry)\b/i.test(xml)) throw new Error("Flux sans article (RSS/Atom attendu).");
  return { title, lang, items };
}

/**
 * Import OPML : retourne les flux déclarés (xmlUrl, titre, catégorie = outline parent
 * le plus proche, migrée vers les catégories V2 ; « reserve » pour la réserve inactive).
 */
export function parseOpml(xml: string): { url: string; title: string; category: string }[] {
  if (!/<opml\b/i.test(xml)) throw new Error("OPML malformé : racine <opml> absente.");
  const out: { url: string; title: string; category: string }[] = [];
  // Pile des dossiers : un outline sans xmlUrl ouvrant pousse sa catégorie, </outline> dépile.
  const stack: string[] = [];
  const tagRe = /<outline\b[^>]*>|<\/outline\s*>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(xml))) {
    const tag = m[0];
    if (/^<\/outline/i.test(tag)) { stack.pop(); continue; }
    const selfClosing = /\/\s*>$/.test(tag);
    const url = (tag.match(/xmlUrl\s*=\s*"([^"]*)"/i) || [])[1] ?? "";
    const title = decodeEntities((tag.match(/title\s*=\s*"([^"]*)"/i) || tag.match(/text\s*=\s*"([^"]*)"/i) || [])[1] ?? url);
    if (!url) {
      if (!selfClosing) stack.push(title); // dossier ouvrant (les dossiers auto-fermants sans fils sont ignorés)
      continue;
    }
    const rawCat = stack.length ? stack[stack.length - 1] : "divers";
    out.push({ url, title, category: migrateCategoryV2(url, rawCat) });
  }
  return out;
}

/** Export OPML des abonnements actuels, groupés par catégorie (outlines imbriqués). */
export function exportOpml(feeds: { url: string; title: string; category: string }[]): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const byCat = new Map<string, { url: string; title: string; category: string }[]>();
  for (const f of feeds) {
    const list = byCat.get(f.category) ?? [];
    list.push(f);
    byCat.set(f.category, list);
  }
  const cats = [...byCat.keys()].sort();
  const body = cats.map((c) => {
    const items = (byCat.get(c) ?? []).map((f) => `      <outline text="${esc(f.title)}" title="${esc(f.title)}" type="rss" xmlUrl="${esc(f.url)}"/>`).join("\n");
    return `    <outline text="${esc(c)}" title="${esc(c)}">\n${items}\n    </outline>`;
  }).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head><title>Mother Watch — abonnements</title></head>\n  <body>\n${body}\n  </body>\n</opml>\n`;
}

const itemHash = (it: ParsedItem): string => createHash("sha256").update(`${it.guid}|${it.title}|${it.url}`.toLowerCase()).digest("hex");

export class WatchEngine {
  constructor(private store: WatchStore, private fetchImpl: FetchImpl) {}

  /** Filtre éditorial : mots-clés d'exclusion sur le titre (hérité de la feuille de route RSS). */
  private excluded(title: string, keywords: string[]): boolean {
    const t = title.toLowerCase();
    return keywords.some((k) => k && t.includes(k.toLowerCase()));
  }

  async refreshFeed(feedId: number): Promise<{ added: number; skipped: number; error?: string }> {
    const feed = this.store.getFeed(feedId);
    if (!feed) return { added: 0, skipped: 0, error: "Flux inconnu." };
    const settings = this.store.settings();
    try {
      const xml = await this.fetchImpl(feed.url, Number(settings.maxArticleBytes) * 10);
      const parsed = parseFeed(xml);
      if (!feed.title && parsed.title) {
        // mise à jour du titre du flux si vide
      }
      let added = 0, skipped = 0;
      const todayCount = () => this.store.countsToday();
      const catCount = this.store.countsByCategoryToday();
      const cap = Number(settings.dailyCap);
      const budgets = (settings.categoryBudgets ?? {}) as Record<string, number>;
      for (const item of parsed.items) {
        if (todayCount() >= cap) { skipped++; continue; }
        const budget = budgets[feed.category];
        if (budget !== undefined && (catCount[feed.category] ?? 0) >= budget) { skipped++; continue; }
        if (this.excluded(item.title, (settings.excludeKeywords ?? []) as string[])) { skipped++; continue; }
        const hash = itemHash(item);
        const stored = this.store.addItem(feedId, { ...item, hash });
        if (stored) added++; else skipped++;
      }
      this.store.markFetched(feedId, null);
      return { added, skipped };
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.store.markFetched(feedId, message.slice(0, 300));
      return { added: 0, skipped: 0, error: message.slice(0, 300) };
    }
  }

  async refreshAll(): Promise<{ feedId: number; added: number; skipped: number; error?: string }[]> {
    const results = [];
    for (const feed of this.store.listFeeds().filter((f) => f.active)) {
      results.push({ feedId: feed.id, ...(await this.refreshFeed(feed.id)) });
    }
    return results;
  }

  async importOpml(xml: string): Promise<{ added: number; skipped: number }> {
    const entries = parseOpml(xml);
    let added = 0, skipped = 0;
    for (const entry of entries) {
      try {
        if (this.store.listFeeds().some((f) => f.url === entry.url)) { skipped++; continue; }
        const feed = this.store.addFeed(entry.url.slice(0, 500), entry.title.slice(0, 200), entry.category, 0);
        if (entry.category === RESERVE_CATEGORY) this.store.updateFeed(feed.id, { active: false }); // réserve importée inactive, jamais supprimée
        added++;
      } catch { skipped++; }
    }
    return { added, skipped };
  }

  /**
   * Import lecture seule d'un export RSS Dashboard (plugin Obsidian) :
   * data.json → abonnements (url, titre, dossier → catégorie).
   * Les états d'articles (lus/favoris) suivent à la prochaine actualisation des flux.
   * Aucun champ n'est écrit dans le coffre d'origine.
   */
  async importRssDashboard(dataJson: string): Promise<{ added: number; skipped: number; categories: string[] }> {
    let parsed: any;
    try { parsed = JSON.parse(dataJson); } catch { throw Object.assign(new Error("data.json illisible."), { status: 400 }); }
    const feeds = Array.isArray(parsed?.feeds) ? parsed.feeds : [];
    let added = 0, skipped = 0;
    const categories = new Set<string>();
    for (const f of feeds) {
      const url = String(f?.url || "").trim();
      if (!/^https?:\/\/.+/.test(url)) { skipped++; continue; }
      const title = String(f?.title || url).slice(0, 200);
      const category = migrateCategoryV2(url, String(f?.folder || "divers").slice(0, 60));
      categories.add(category);
      try {
        if (this.store.listFeeds().some((x) => x.url === url)) { skipped++; continue; }
        const feed = this.store.addFeed(url.slice(0, 500), title, category, 0);
        if (category === RESERVE_CATEGORY) this.store.updateFeed(feed.id, { active: false });
        added++;
      } catch { skipped++; }
    }
    return { added, skipped, categories: [...categories] };
  }

  exportOpml(): string {
    return exportOpml(this.store.listFeeds().map((f) => ({ url: f.url, title: f.title || f.url, category: f.category })));
  }

  async setItemState(id: number, state: ItemState): Promise<boolean> {
    const item = this.store.getItem(id);
    if (!item) return false;
    this.store.setState(id, state);
    return true;
  }
}
