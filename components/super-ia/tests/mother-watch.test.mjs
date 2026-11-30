import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer, webFetch } from "../dist/web/server.js";
import { WatchStore } from "../dist/web/watch/store.js";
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
    assert.ok(r1.categories.includes("🛡️ SÉCURITÉ"));
    const feeds = store.listFeeds();
    assert.equal(feeds.length, 2);
    assert.equal(feeds.find((f) => f.url.includes("cert.ssi.gouv.fr")).category, "🛡️ SÉCURITÉ");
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
