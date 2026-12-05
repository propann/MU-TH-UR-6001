import test from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";

// V07 : non-régression du cockpit Mother Desktop servi par le serveur local.
// Le build Vite doit rester local (aucun CDN), le cheminement de répertoires
// refusé, et le registre de modules doit exposer les modules planifiés.

async function withServer(fn) {
  const home = await mkdtemp(join(tmpdir(), "superia-desktop-"));
  try {
    const server = await startWebServer({ port: 0, controlHome: home });
    try { return await fn(`http://127.0.0.1:${server.port}`); } finally { await server.close(); }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

test("GET /desktop sert la page du cockpit en HTML local", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/desktop`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /text\/html/);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const html = await response.text();
    assert.match(html, /\/desktop\/assets\/index-[^"]+\.js/);
    assert.match(html, /\/desktop\/assets\/index-[^"]+\.css/);
    // Aucune ressource externe : pas de CDN, pas de télémétrie.
    assert.doesNotMatch(html, /https?:\/\//);
  });
});

test("les assets du cockpit sont servis avec leur type MIME", async () => {
  await withServer(async (base) => {
    const page = await (await fetch(`${base}/desktop`)).text();
    const js = page.match(/\/desktop\/assets\/index-[^"]+\.js/)[0];
    const css = page.match(/\/desktop\/assets\/index-[^"]+\.css/)[0];
    const jsResponse = await fetch(`${base}${js}`);
    assert.equal(jsResponse.status, 200);
    assert.match(jsResponse.headers.get("content-type"), /text\/javascript/);
    const cssResponse = await fetch(`${base}${css}`);
    assert.equal(cssResponse.status, 200);
    assert.match(cssResponse.headers.get("content-type"), /text\/css/);
  });
});

test("le cheminement de répertoires hors du cockpit est refusé", async () => {
  await withServer(async (base) => {
    // fetch normalise les ".." du chemin : on envoie le chemin brut via node:http.
    const { port } = new URL(base);
    const status = await new Promise((resolve, reject) => {
      const req = request({ host: "127.0.0.1", port, path: "/desktop/../../package.json", method: "GET" }, (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode));
      });
      req.on("error", reject);
      req.end();
    });
    // new URL normalise les ".." : la requête atteint le serveur sous /package.json (404).
    // L'essentiel est qu'aucun fichier hors du cockpit ne soit divulgué.
    assert.notEqual(status, 200);
    const encoded = await fetch(`${base}/desktop/%2e%2e/%2e%2e/package.json`);
    assert.notEqual(encoded.status, 200);
    assert.doesNotMatch(await encoded.text(), /super-ia/);
  });
});

test("une ressource inconnue du cockpit renvoie 404", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/desktop/assets/inexistant.js`);
    assert.equal(response.status, 404);
  });
});

test("le registre de modules expose les modules planifiés du cockpit", async () => {
  await withServer(async (base) => {
    const response = await fetch(`${base}/api/modules`);
    assert.equal(response.status, 200);
    const payload = await response.json();
    const ids = payload.modules.map((module) => module.id);
    for (const attendu of ["mother-desktop", "photo-lab", "darkroom", "creative-lab", "asset-store"]) {
      assert.ok(ids.includes(attendu), `module planifié absent du registre : ${attendu}`);
    }
    const photoLab = payload.modules.find((module) => module.id === "photo-lab");
    assert.equal(photoLab.state, "active"); // V15 livrée
    const darkroom = payload.modules.find((module) => module.id === "darkroom");
    assert.equal(darkroom.state, "active"); // V16 livrée
    const desktop = payload.modules.find((module) => module.id === "mother-desktop");
    assert.equal(desktop.state, "active");
  });
});
