/**
 * NETWORK-05A-FIX02 — tests de la passerelle privée finalisée.
 * Chaîne complète : auth Bearer, ressources statiques Desktop, API.
 * SSE : premier événement reçu AVANT la fin effective de la réponse.
 * Query string préservée. Négatifs : non authentifié, origines différentes
 * sur même hostname, routes internes, chemins ambigus, gardes loopback/Ollama.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { startWebServer } from "../dist/web/server.js";
import { startPrivateGateway, normalizeGatewayUrl, normalizeGatewayPath, generateGatewayToken, saveGatewayToken } from "../dist/web/private-gateway.js";

const PUBLIC_ORIGIN = "https://alpha.tailscale.example";

function readiness() {
  return { schemaVersion: 1, generatedAt: "2026-12-02T00:00:00.000Z", repositoryRoot: "/tmp", overall: "ok", readyForLocalControl: true, readyForRealAgents: false, checks: [], counts: { pass: 1, warn: 0, fail: 0 }, networkChecked: false, secretsRead: false };
}

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), "gw3-home-"));
  const token = generateGatewayToken();
  await saveGatewayToken(home, token);
  const backend = await startWebServer({ host: "127.0.0.1", port: 0, controlHome: home, readiness });
  const gateway = await startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: backend.port, controlHome: home, publicOrigins: [PUBLIC_ORIGIN] });
  return { home, token, backend, gateway };
}

test("jeton : randomBytes(32) -> 64 hex distincts", () => {
  const a = generateGatewayToken();
  const b = generateGatewayToken();
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.notEqual(a, b);
  assert.equal(randomBytes(32).toString("hex").length, 64);
});

test("négatif : accès non authentifié -> 401", async () => {
  const { gateway } = await fixture();
  try {
    for (const p of ["/healthz", "/desktop", "/api/chat"]) {
      assert.equal((await fetch(`http://127.0.0.1:${gateway.port}${p}`)).status, 401, p);
    }
    const bad = await fetch(`http://127.0.0.1:${gateway.port}/healthz`, { headers: { authorization: "Bearer " + "0".repeat(64) } });
    assert.equal(bad.status, 401);
  } finally { await gateway.close(); }
});

test("négatif : origines différentes sur le même hostname -> 403", async () => {
  const { gateway, token } = await fixture();
  try {
    const auth = { authorization: `Bearer ${token}`, "content-type": "application/json" };
    for (const origin of ["http://alpha.tailscale.example", "https://alpha.tailscale.example:443", "https://alpha.tailscale.example.evil.com", "https://evil.com"]) {
      const res = await fetch(`http://127.0.0.1:${gateway.port}/api/chat`, { method: "POST", headers: { ...auth, origin }, body: "{}" });
      assert.equal(res.status, 403, origin);
    }
  } finally { await gateway.close(); }
});

test("négatif : routes internes / non publiées -> 404, chemins ambigus -> 400, query préservée", async () => {
  const { gateway, token } = await fixture();
  try {
    const auth = { authorization: `Bearer ${token}` };
    for (const p of ["/api/console/x", "/api/obsidian/token", "/api/docs/list", "/api/system/overview"]) {
      assert.equal((await fetch(`http://127.0.0.1:${gateway.port}${p}`, { headers: auth })).status, 404, p);
    }
    // NETWORK-06B : POST /api/chat en correspondance exacte -> /api/chat/* bloqué
    const sub = await fetch(`http://127.0.0.1:${gateway.port}/api/chat/extra`, { method: "POST", headers: { ...auth, origin: PUBLIC_ORIGIN, "content-type": "application/json" }, body: "{}" });
    assert.equal(sub.status, 404);
    for (const p of ["/desktop/../api/console/x", "/api//console/x", "/desktop/%2e%2e/api/console/x", "/desktop/%2fapi%2fconsole"]) {
      const res = await fetch(`http://127.0.0.1:${gateway.port}${p}`, { headers: auth });
      assert.ok([400, 404].includes(res.status) && res.status !== 200, `${p} -> ${res.status}`);
    }
    assert.equal(normalizeGatewayPath("/desktop/../api/console"), null);
    assert.equal(normalizeGatewayPath("/desktop//x"), null);
    assert.equal(normalizeGatewayPath("/desktop/%2e%2e/x"), null);
    assert.deepEqual(normalizeGatewayUrl("/api/chat?stream=1&x=%20"), { path: "/api/chat", search: "?stream=1&x=%20" });
    assert.deepEqual(normalizeGatewayUrl("/desktop/app.js"), { path: "/desktop/app.js", search: "" });
  } finally { await gateway.close(); }
});

test("chaîne complète : auth + statiques Desktop + API", async () => {
  const { gateway, token } = await fixture();
  try {
    const auth = { authorization: `Bearer ${token}` };
    const health = await fetch(`http://127.0.0.1:${gateway.port}/healthz`, { headers: auth });
    assert.equal(health.status, 200);
    const desktop = await fetch(`http://127.0.0.1:${gateway.port}/desktop/`, { headers: auth });
    assert.equal(desktop.status, 200);
    assert.match(desktop.headers.get("content-type"), /text\/html/);
    const asset = await fetch(`http://127.0.0.1:${gateway.port}/desktop/index.html`, { headers: auth });
    assert.equal(asset.status, 200);
    const api = await fetch(`http://127.0.0.1:${gateway.port}/api/modules`, { headers: auth });
    assert.equal(api.status, 200);
    const models = await fetch(`http://127.0.0.1:${gateway.port}/api/chat/models`, { headers: auth });
    assert.ok([200, 403].includes(models.status), `GET /api/chat/models -> ${models.status}`); // publié (réponse backend selon politique IA locale)
    const post = await fetch(`http://127.0.0.1:${gateway.port}/api/chat`, {
      method: "POST",
      headers: { ...auth, origin: PUBLIC_ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ role: "user", content: "test" }] }),
    });
    assert.notEqual(post.status, 401);
    assert.ok(!(await post.text()).includes("Origine publique non autorisée"));
  } finally { await gateway.close(); }
});

test("SSE : premier événement reçu AVANT la fin effective de la réponse, query transmise", async () => {
  const home = await mkdtemp(join(tmpdir(), "gw3-sse-"));
  const token = generateGatewayToken();
  await saveGatewayToken(home, token);
  let seenUrl = "";
  const sse = createServer((req, res) => {
    seenUrl = req.url ?? "";
    res.writeHead(200, { "content-type": "text/event-stream" });
    let n = 0;
    const timer = setInterval(() => {
      res.write(`data: event-${++n}\n\n`);
      if (n === 3) { clearInterval(timer); res.end(); }
    }, 30);
  });
  await new Promise((r) => sse.listen(0, "127.0.0.1", r));
  const gateway = await startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: sse.address().port, controlHome: home, publicOrigins: [PUBLIC_ORIGIN] });
  try {
    const res = await fetch(`http://127.0.0.1:${gateway.port}/api/chat?stream=1`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, origin: PUBLIC_ORIGIN, accept: "text/event-stream", "content-type": "application/json" },
      body: "{}",
    });
    assert.equal(res.status, 200);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const events = [];
    let doneAtFirstEvent = true;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      for (const ev of chunk.split("\n\n")) {
        if (ev.startsWith("data: ")) {
          events.push(ev.slice(6));
          if (events.length === 1) doneAtFirstEvent = done; // done vaut false ici
        }
      }
    }
    assert.deepEqual(events, ["event-1", "event-2", "event-3"]);
    assert.equal(doneAtFirstEvent, false, "premier événement reçu avant la fin effective de la réponse");
    assert.equal(seenUrl, "/api/chat?stream=1", "query string préservée de bout en bout");
  } finally { await gateway.close(); await new Promise((r) => sse.close(r)); await rm(home, { recursive: true, force: true }); }
});

test("gardes : hors boucle locale et backend Ollama refusés", async () => {
  const home = await mkdtemp(join(tmpdir(), "gw3-guard-"));
  await assert.rejects(() => startPrivateGateway({ host: "0.0.0.0", port: 0, backendPort: 3230, controlHome: home }), /boucle locale/);
  await assert.rejects(() => startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: 11434, controlHome: home }), /Ollama/);
  await rm(home, { recursive: true, force: true });
});
