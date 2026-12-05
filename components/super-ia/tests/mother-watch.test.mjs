import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer, webFetch } from "../dist/web/server.js";
import { WatchStore, migrateCategoryV2, RESERVE_CATEGORY } from "../dist/web/watch/store.js";
import { WatchEngine, parseFeed, parseOpml, exportOpml, sanitizeHtml } from "../dist/web/watch/engine.js";

// V09 — Mother Watch : moteur testé sur flux synthétiques (aucun réseau réel),
// plus vérifications SSRF du transport réutilisé et restauration de versions (Phase B V08).

const RSS = (items) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Flux Test FR</title><xml:lang="fr">
${items.map((i) => `<item><title>${i.title}</title><link>${i.link}</link><guid>${i.guid}</guid><pubDate>${i.date || "Mon, 30 Nov 2026 10:00:00 GMT"}</pubDate><description>${i.desc || "Résumé " + i.title}</description></item>`).join("\n")}
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en"><title>Atom Test</title>
<entry><title>Atom un</title><id>urn:atom-1</id><link href="https://exemple.test/a1"/><updated>2026-11-30T09:00:00Z</updated><summary>Entry one</summary></entry>
</feed>`;

async function withStore(fn) {
  const home = await mkdtemp(join(tmpdir(), "mother-watch-"));
  const store = await WatchStore.open(join(home, "watch.sqlite"));
  try { return await fn(store, home); } finally { store.close(); await rm(home, { recursive: true, force: true }); }
}

test("parseFeed : RSS, Atom, XML malformé, flux vide", async () => {
  const rss = parseFeed(RSS([{ title: "Article café", link: "https://x.test/1", guid: "g1" }]));
  assert.equal(rss.items.length, 1);
  assert.equal(rss.items[0].lang, "fr"); // détecté via accents + xml:lang
  const atom = parseFeed(ATOM);
  assert.equal(atom.items.length, 1);
  assert.equal(atom.items[0].url, "https://exemple.test/a1");
  assert.throws(() => parseFeed("ceci n'est pas du XML"), /malformé/);
  assert.throws(() => parseFeed('<rss version="2.0"><channel><title>v</title></channel></rss>'), /sans article/);
});

test("sanitizeHtml : scripts, gestionnaires d'événements et javascript: supprimés", () => {
  const dirty = `<p onclick="evil()">Bonjour</p><script>alert(1)</script><a href="javascript:evil()">x</a><img src="x" onerror="evil()">`;
  const clean = sanitizeHtml(dirty);
  assert.doesNotMatch(clean, /script|onclick|onerror|javascript:/i);
  assert.match(clean, /Bonjour/);
});

test("moteur : déduplication, plafond quotidien, budget par catégorie, filtres de titres", async () => {
  await withStore(async (store) => {
    const fetchImpl = async () => RSS([
      { title: "Article A", link: "https://x.test/a", guid: "a" },
      { title: "Article B", link: "https://x.test/b", guid: "b" },
      { title: "Article reddit sponsorisé", link: "https://x.test/c", guid: "c" }, // exclu par mot-clé
    ]);
    const engine = new WatchEngine(store, fetchImpl);
    store.updateSettings({ dailyCap: 2, excludeKeywords: ["reddit", "sponsored"] });
    const feed = store.addFeed("https://x.test/feed", "Flux Test FR", "sciences", 0);
    const r1 = await engine.refreshFeed(feed.id);
    assert.equal(r1.added, 2); // A + B ; C exclu, plafond 2 atteint
    assert.equal(r1.error, undefined);
    const r2 = await engine.refreshFeed(feed.id); // tout est doublon
    assert.equal(r2.added, 0);
    assert.equal(r2.skipped, 3);
    assert.equal(store.countsToday(), 2);
    // Budget par catégorie : sciences a un budget de 2 → un second flux sciences n'ajoute rien.
    const feed2 = store.addFeed("https://x.test/feed2", "Flux 2", "sciences", 0);
    const r3 = await engine.refreshFeed(feed2.id);
    assert.equal(r3.added, 0);
    assert.ok(store.getFeed(feed2.id).lastFetchedAt);
  });
});

test("import RSS Dashboard (lecture seule) : abonnements + catégories, doublons ignorés, JSON invalide refusé", async () => {
  await withStore(async (store) => {
    const engine = new WatchEngine(store, async () => RSS([]));
    const dataJson = JSON.stringify({
      feeds: [
        { title: "CERT-FR Alertes", url: "https://www.cert.ssi.gouv.fr/alerte/feed/", folder: "🛡️ SÉCURITÉ", keywordRules: { rules: [] } },
        { title: "Next INpact", url: "https://www.nextinpact.com/rss/news.xml", folder: "🤖 IA" },
        { title: "Flux invalide", url: "pas-une-url", folder: "divers" },
      ],
    });
    const r1 = await engine.importRssDashboard(dataJson);
    assert.equal(r1.added, 2);
    assert.equal(r1.skipped, 1);
    assert.ok(r1.categories.includes("cybersecurite")); // dossier Obsidian migré V2
    const feeds = store.listFeeds();
    assert.equal(feeds.length, 2);
    assert.equal(feeds.find((f) => f.url.includes("cert.ssi.gouv.fr")).category, "cybersecurite");
    // Re-import : aucun doublon.
    const r2 = await engine.importRssDashboard(dataJson);
    assert.equal(r2.added, 0);
    assert.equal(r2.skipped, 3); // 2 doublons + 1 URL invalide
    assert.equal(store.listFeeds().length, 2);
    await assert.rejects(() => engine.importRssDashboard("pas du json"), /data\.json illisible/);
  });
});

test("moteur : erreur réseau enregistrée sans crash, OPML import/export", async () => {
  await withStore(async (store) => {
    const engine = new WatchEngine(store, async () => { throw new Error("connexion refusée"); });
    const feed = store.addFeed("https://x.test/down", "Flux down", "divers", 0);
    const r = await engine.refreshFeed(feed.id);
    assert.equal(r.added, 0);
    assert.match(r.error, /connexion refusée/);
    assert.match(store.getFeed(feed.id).lastError, /connexion refusée/);

    const opml = `<?xml version="1.0"?><opml version="2.0"><body>
      <outline text="Flux A" xmlUrl="https://a.test/rss"/>
      <outline text="Flux B" xmlUrl="https://b.test/atom"/>
    </body></opml>`;
    const imp = await engine.importOpml(opml);
    assert.equal(imp.added, 2);
    const imp2 = await engine.importOpml(opml);
    assert.equal(imp2.added, 0); // doublons OPML ignorés
    assert.throws(() => parseOpml("<html></html>"), /OPML malformé/);
    const exported = engine.exportOpml();
    assert.match(exported, /<opml version="2.0">/);
    assert.match(exported, /https:\/\/a\.test\/rss/);
    assert.match(exported, /https:\/\/b\.test\/atom/);
    assert.equal(parseOpml(exported).length, 3); // 2 importés + le flux "down" déjà en base
  });
});

test("store : états lu/favori/archivé et filtres de liste", async () => {
  await withStore(async (store) => {
    const engine = new WatchEngine(store, async () => RSS([
      { title: "Un", link: "https://x.test/1", guid: "1" },
      { title: "Deux", link: "https://x.test/2", guid: "2" },
    ]));
    const feed = store.addFeed("https://x.test/f", "F", "divers", 0);
    await engine.refreshFeed(feed.id);
    const items = store.listItems({});
    assert.equal(items.length, 2);
    await engine.setItemState(items[0].id, "favorite");
    await engine.setItemState(items[1].id, "archived");
    assert.equal(store.listItems({ state: "favorite" }).length, 1);
    assert.equal(store.listItems({ state: "archived" }).length, 1);
    assert.equal(store.listItems({ state: "unread" }).length, 0);
    assert.deepEqual(store.counts(), { favorite: 1, archived: 1 });
  });
});

test("SSRF : le transport réutilisé refuse loopback et métadonnées cloud", async () => {
  await assert.rejects(() => webFetch("http://127.0.0.1:3220/healthz", 1000), /privée|privé|port refusé/i);
  await assert.rejects(() => webFetch("http://169.254.169.254/latest/meta-data", 1000), /privée|privé/i);
  await assert.rejects(() => webFetch("http://[::1]/", 1000), /privée|privé|invalide/i);
});

test("API : routes watch, 404 historique préservé, sauvegarde vers Memory, résumé désactivé par défaut", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-watch-api-"));
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    assert.equal((await fetch(`${base}/api/watch/articles?query=test`)).status, 404); // route historique inchangée
    const status = await (await fetch(`${base}/api/watch/status`)).json();
    assert.equal(status.settings.dailyCap, 30);
    assert.equal(status.settings.summaryEnabled, false);
    const feed = await (await post("/api/watch/feeds", { url: "https://veille.test/rss", title: "Veille", category: "ia-locale-code", priority: 1 })).json();
    assert.equal(feed.feed.url, "https://veille.test/rss");
    // Refresh réel vers une URL de test : le DNS échoue (hôte inexistant) → erreur enregistrée, pas de crash.
    const refresh = await (await post("/api/watch/refresh", { id: feed.feed.id })).json();
    assert.ok(refresh.error || refresh.added === 0);
    // Ajout manuel d'article via moteur interne non exposé : on passe par un flux simulé côté store.
    // Sauvegarde vers Memory + résumé désactivé : on insère un article directement en base via une seconde instance.
    const { WatchStore } = await import("../dist/web/watch/store.js");
    const store = await WatchStore.open(join(home, "watch.sqlite"));
    const item = store.addItem(feed.feed.id, { guid: "g1", url: "https://veille.test/a", title: "Article test", author: "", publishedAt: "2026-11-30", content: "<p>contenu</p>", summary: "résumé test", hash: "h1", lang: "fr" });
    store.close();
    const save = await (await post(`/api/watch/items/${item.id}/save`, {})).json();
    assert.equal(save.ok, true);
    assert.match(save.path, /^Veille\//);
    const note = await readFile(join(home, "docs", save.path), "utf8");
    assert.match(note, /Article test/);
    assert.match(note, /status: article-sauvegarde/);
    const summary = await post(`/api/watch/items/${item.id}/summary`, {});
    assert.equal(summary.status, 409); // désactivé par défaut
    const items = await (await fetch(`${base}/api/watch/items?state=unread`)).json();
    assert.equal(items.items.length, 1);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
  }
});

test("webFetch : accepte les content-types de flux réels (rss+xml, atom+xml, feed+json, text/xml)", async () => {
  // Transport simulé : seule la décision de content-type est testée (le DNS réel de example.com est résolu avant).
  const mockTransport = (type) => async () => ({
    statusCode: 200,
    headers: { "content-type": type },
    async *[Symbol.asyncIterator]() { yield Buffer.from(`<?xml version="1.0"?><rss version="2.0"><channel><title>t</title></channel></rss>`); },
  });
  for (const type of ["application/rss+xml; charset=UTF-8", "application/atom+xml", "application/feed+json", "text/xml; charset=utf-8", "application/xml"]) {
    const out = await webFetch("https://example.com/feed", 5000, mockTransport(type));
    assert.match(out, /<rss/);
  }
  await assert.rejects(() => webFetch("https://example.com/bin", 5000, mockTransport("application/octet-stream")), /Contenu non lisible/);
});

test("migration V2 : catégories emoji → 10 centres d'intérêt, réserve inactive, idempotente, données préservées", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-watch-mig-"));
  try {
    let store = await WatchStore.open(join(home, "watch.sqlite"));
    const f1 = store.addFeed("https://www.cert.ssi.gouv.fr/alerte/feed/", "CERT-FR", "🛡️ SÉCURITÉ", 0);
    const f2 = store.addFeed("https://github.com/meshtastic/firmware/releases.atom", "Meshtastic", "🔧 FIRMWARES", 0);
    const f3 = store.addFeed("https://www.bleepingcomputer.com/feed/", "BleepingComputer", "90 — Réserve (manuel)", 0);
    const f4 = store.addFeed("https://example.com/feed", "Divers", "divers", 0);
    store.addItem(f1.id, { guid: "g", url: "https://x.test/1", title: "Article", author: "", publishedAt: "2026-12-04", content: "c", summary: "s", hash: "h", lang: "fr" });
    store.setState(1, "favorite");
    store.close();
    // Réouverture : migration appliquée.
    store = await WatchStore.open(join(home, "watch.sqlite"));
    assert.equal(store.getFeed(f1.id).category, "cybersecurite");
    assert.equal(store.getFeed(f2.id).category, "radio-lora"); // override URL (firmware radio)
    assert.equal(store.getFeed(f3.id).category, RESERVE_CATEGORY);
    assert.equal(store.getFeed(f3.id).active, 0); // réserve inactive
    assert.equal(store.getFeed(f1.id).active, 1); // actif préservé
    assert.equal(store.getFeed(f4.id).category, "divers");
    assert.equal(store.getItem(1).state, "favorite"); // états préservés
    assert.equal(migrateCategoryV2("https://x.test/", "💻 SYSTÈMES"), "linux-os");
    store.close();
    // Idempotence : troisième ouverture, rien ne change.
    store = await WatchStore.open(join(home, "watch.sqlite"));
    assert.equal(store.getFeed(f3.id).category, RESERVE_CATEGORY);
    assert.equal(store.listFeeds().length, 4);
    store.close();
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("OPML imbriqué : catégories de dossiers + réserve inactive à l'import ; export groupé par catégorie", async () => {
  await withStore(async (store) => {
    const engine = new WatchEngine(store, async () => RSS([]));
    const opml = `<?xml version="1.0"?><opml version="2.0"><body>
      <outline text="Cybersécurité" title="Cybersécurité">
        <outline text="CERT-FR" xmlUrl="https://cert.test/feed"/>
      </outline>
      <outline text="90 — Réserve (manuel)" title="90 — Réserve (manuel)">
        <outline text="Vieux flux" xmlUrl="https://old.test/rss"/>
      </outline>
      <outline text="Flux racine" xmlUrl="https://root.test/atom"/>
    </body></opml>`;
    const r = await engine.importOpml(opml);
    assert.equal(r.added, 3);
    const feeds = store.listFeeds();
    const cert = feeds.find((f) => f.url === "https://cert.test/feed");
    const old = feeds.find((f) => f.url === "https://old.test/rss");
    const root = feeds.find((f) => f.url === "https://root.test/atom");
    assert.equal(cert.category, "cybersecurite"); // slug V2 direct conservé via migration (inconnu → inchangé ? non : slug connu)
    assert.equal(old.category, RESERVE_CATEGORY);
    assert.equal(old.active, 0); // réserve importée inactive
    assert.equal(root.category, "divers");
    const exported = engine.exportOpml();
    assert.match(exported, /<outline text="cybersecurite"/);
    assert.match(exported, /<outline text="reserve"/);
    const reparsed = parseOpml(exported);
    assert.equal(reparsed.length, 3);
    assert.equal(reparsed.find((p) => p.url === "https://old.test/rss").category, RESERVE_CATEGORY);
  });
});

test("API : mise à jour flux, marquage collectif, filtre langue, catégories avec compteurs", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-watch-api2-"));
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    const feed = (await (await post("/api/watch/feeds", { url: "https://veille.test/rss", title: "Veille", category: "divers", priority: 0 })).json()).feed;
    // Mise à jour : catégorie + désactivation.
    const upd = (await (await post("/api/watch/feeds/update", { id: feed.id, category: "Cybersécurité", active: false })).json()).feed;
    assert.equal(upd.category, "cybersecurite");
    assert.equal(upd.active, 0);
    const nf = (await (await post("/api/watch/feeds/update", { id: 9999, active: true })).json());
    assert.ok(nf.error);
    // Articles insérés directement en base ( moteur interne non exposé en écriture).
    const store = await WatchStore.open(join(home, "watch.sqlite"));
    const i1 = store.addItem(feed.id, { guid: "g1", url: "https://veille.test/a", title: "Article café", author: "", publishedAt: "2026-12-04", content: "c", summary: "s1", hash: "h1", lang: "fr" });
    const i2 = store.addItem(feed.id, { guid: "g2", url: "https://veille.test/b", title: "Article tea", author: "", publishedAt: "2026-12-04", content: "c", summary: "s2", hash: "h2", lang: "en" });
    store.close();
    // Filtre langue.
    const fr = await (await fetch(`${base}/api/watch/items?lang=fr&state=unread`)).json();
    assert.equal(fr.items.length, 1);
    assert.equal(fr.items[0].id, i1.id);
    // Filtre source.
    const byFeed = await (await fetch(`${base}/api/watch/items?feed=${feed.id}`)).json();
    assert.equal(byFeed.items.length, 2);
    // Marquage collectif : tout sauf favoris → lu, filtré par catégorie.
    const bulk = await (await post("/api/watch/items/state", { state: "read", currentState: "unread", category: "cybersecurite" })).json();
    assert.equal(bulk.updated, 2);
    const unread = await (await fetch(`${base}/api/watch/items?state=unread`)).json();
    assert.equal(unread.items.length, 0);
    // Marquage collectif par ids.
    const bulk2 = await (await post("/api/watch/items/state", { state: "favorite", ids: [i2.id] })).json();
    assert.equal(bulk2.updated, 1);
    // Catégories avec compteurs.
    const cats = await (await fetch(`${base}/api/watch/categories`)).json();
    const cat = cats.categories.find((c) => c.category === "cybersecurite");
    assert.equal(cat.feeds, 1);
    assert.equal(cat.activeFeeds, 0);
    assert.equal(cat.total, 2);
    assert.equal(cat.unread, 0);
    // État invalide refusé.
    const bad = await post("/api/watch/items/state", { state: "bogus" });
    assert.equal(bad.status, 400);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
  }
});

test("Phase B (V08) : restauration d'une ancienne version documentaire via l'API", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-versions-"));
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    const put = (b) => fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
    await post("/api/docs/file", { path: "note.md", content: "version 1\n" });
    const v1 = await (await fetch(`${base}/api/docs/file?path=note.md`)).json();
    await put({ path: "note.md", content: "version 2\n", baseSha256: v1.sha256 });
    const versions = await (await fetch(`${base}/api/docs/versions?path=note.md`)).json();
    assert.equal(versions.versions.length, 1); // v1 archivée
    const restore = await (await post("/api/docs/versions/restore", { path: "note.md", version: versions.versions[0].version })).json();
    assert.equal(restore.ok, true);
    const after = await (await fetch(`${base}/api/docs/file?path=note.md`)).json();
    assert.match(after.content, /version 1/);
    // La restauration a elle-même créé une version de "version 2".
    const versions2 = await (await fetch(`${base}/api/docs/versions?path=note.md`)).json();
    assert.equal(versions2.versions.length, 2);
    // Version invalide → 400/404.
    assert.equal((await post("/api/docs/versions/restore", { path: "note.md", version: "../../x" })).status, 400);
    assert.equal((await post("/api/docs/versions/restore", { path: "note.md", version: "1999-01-01T00-00-00Z" })).status, 404);
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
  }
});
