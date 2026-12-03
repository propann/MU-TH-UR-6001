import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";

// FIX-02 : non-régression du point d'entrée sécurisé.
// Aucune écoute hors boucle locale, adresse par défaut 127.0.0.1, commandes de
// démarrage cohérentes, routes HTTP existantes intactes.

async function withEnv(pairs, fn) {
  const saved = {};
  for (const key of Object.keys(pairs)) { saved[key] = process.env[key]; process.env[key] = pairs[key]; }
  try { return await fn(); } finally { for (const key of Object.keys(saved)) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; } }
}

test("toute écoute hors boucle locale est refusée, même avec les anciennes variables d'environnement", async () => {
  await assert.rejects(() => startWebServer({ host: "0.0.0.0", port: 0 }), /refuse toute écoute hors boucle locale/);
  await assert.rejects(() => startWebServer({ host: "::", port: 0 }), /refuse toute écoute hors boucle locale/);
  await withEnv({ ALLOW_REMOTE: "1", SUPERIA_ALLOW_REMOTE: "1" }, async () => {
    await assert.rejects(() => startWebServer({ host: "0.0.0.0", port: 0 }), /refuse toute écoute hors boucle locale/);
    // L'ancienne option allowRemote, si elle est encore passée, ne change rien.
    await assert.rejects(() => startWebServer({ host: "0.0.0.0", port: 0, allowRemote: true }), /refuse toute écoute hors boucle locale/);
  });
});

test("l'adresse d'écoute par défaut est la boucle locale et /healthz répond", async () => {
  const home = await mkdtemp(join(tmpdir(), "superia-secure-"));
  try {
    const server = await startWebServer({ port: 0, controlHome: home });
    try {
      assert.equal(server.host, "127.0.0.1");
      const response = await fetch(`http://127.0.0.1:${server.port}/healthz`);
      assert.equal(response.status, 200);
      const health = await response.json();
      assert.equal(health.ok, true);
      assert.equal(health.localOnly, true);
      // MES-02 LOT 5 : métadonnées de build présentes quand dist/build-info.json existe.
      if (health.build) {
        assert.equal(health.build.name, "super-ia");
        assert.match(health.build.sha, /^[0-9a-f]{40}$/);
      }
    } finally {
      await server.close();
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

test("le tableau de bord et une route métier existante répondent toujours (contrat HTTP/SSE préservé)", async () => {
  const home = await mkdtemp(join(tmpdir(), "superia-secure-"));
  // Environnement sans Ollama (CI) : on simule la réponse du moteur local.
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith("http://127.0.0.1:11434/")) return Response.json({ models: [{ name: "qwen3:8b" }] });
    return originalFetch(url, init);
  };
  try {
    const server = await startWebServer({ port: 0, controlHome: home });
    try {
      const base = `http://127.0.0.1:${server.port}`;
      const page = await fetch(`${base}/`);
      assert.equal(page.status, 200);
      assert.match(String(page.headers.get("content-type")), /text\/html/);
      const models = await fetch(`${base}/api/chat/models`);
      assert.equal(models.status, 200);
      const body = await models.json();
      assert.ok(Array.isArray(body.models));
    } finally {
      await server.close();
    }
  } finally {
    globalThis.fetch = originalFetch;
    await rm(home, { recursive: true, force: true });
  }
});

test("l'ancien point d'entrée racine n'expose plus le réseau (0.0.0.0, allowRemote, noAuth, tokenPath absents)", async () => {
  const source = await readFile(new URL("../server.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /0\.0\.0\.0/);
  assert.doesNotMatch(source, /allowRemote/);
  assert.doesNotMatch(source, /noAuth/);
  assert.doesNotMatch(source, /tokenPath/);
  assert.match(source, /startWebServer\(\{\}\)/);
});

test("npm start et npm run dev restent compatibles et cohérents", async () => {
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(pkg.scripts.start, pkg.scripts.dev);
  assert.match(pkg.scripts.start, /server\.ts/);
  assert.equal(pkg.scripts.test, "npm run build && node --test tests/*.test.mjs");
});
