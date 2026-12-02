/**
 * NETWORK-05A — tests de la passerelle privée Mother.
 * Couvre : GET, POST, authentification Bearer, filtrage des routes admin,
 * streaming SSE, refus hors boucle locale et refus du backend Ollama.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { startWebServer } from "../dist/web/server.js";
import { startPrivateGateway, DEFAULT_BLOCKED_PREFIXES } from "../dist/web/private-gateway.js";
import { generateLanToken, saveLanToken } from "../dist/web/lan-auth.js";

function readiness() {
  return { schemaVersion: 1, generatedAt: "2026-12-02T00:00:00.000Z", repositoryRoot: "/tmp", overall: "ok", readyForLocalControl: true, readyForRealAgents: false, checks: [], counts: { pass: 1, warn: 0, fail: 0 }, networkChecked: false, secretsRead: false };
}

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), "gw-home-"));
  const token = generateLanToken();
  await saveLanToken(home, token);
  const backend = await startWebServer({ host: "127.0.0.1", port: 0, controlHome: home, readiness });
  const gateway = await startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: backend.port, controlHome: home });
  return { home, token, backend, gateway };
}

test("GET sans jeton -> 401 avec WWW-Authenticate", async () => {
  const { gateway } = await fixture();
  try {
    const res = await fetch(`http://127.0.0.1:${gateway.port}/healthz`);
    assert.equal(res.status, 401);
    assert.match(String(res.headers.get("www-authenticate")), /Bearer/);
  } finally { await gateway.close(); }
});

test("GET /healthz et / avec jeton -> 200", async () => {
  const { gateway, token } = await fixture();
  try {
    const auth = { authorization: `Bearer ${token}` };
    const health = await fetch(`http://127.0.0.1:${gateway.port}/healthz`, { headers: auth });
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { ok: true, localOnly: true });
    const root = await fetch(`http://127.0.0.1:${gateway.port}/`, { headers: auth });
    assert.equal(root.status, 200);
    assert.match(root.headers.get("content-type"), /text\/html/);
  } finally { await gateway.close(); }
});

test("POST avec Origine loopback (passerelle) accepté, Origine externe -> 403 (CSRF préservé)", async () => {
  const { gateway, token } = await fixture();
  try {
    const auth = { authorization: `Bearer ${token}` };
    const viaGateway = await fetch(`http://127.0.0.1:${gateway.port}/api/modules`, {
      method: "POST", headers: { ...auth, origin: `http://127.0.0.1:${gateway.port}`, "content-type": "application/json" }, body: "{}",
    });
    assert.equal(viaGateway.status, 404); // route atteinte (GET-only -> 404), pas de 403 CSRF
    const crossSite = await fetch(`http://127.0.0.1:${gateway.port}/api/modules`, {
      method: "POST", headers: { ...auth, origin: "https://evil.example", "content-type": "application/json" }, body: "{}",
    });
    assert.equal(crossSite.status, 403); // protection CSRF maintenue
  } finally { await gateway.close(); }
});

test("routes administratives filtrées par la passerelle (403)", async () => {
  const { gateway, token } = await fixture();
  try {
    for (const p of DEFAULT_BLOCKED_PREFIXES) {
      const res = await fetch(`http://127.0.0.1:${gateway.port}${p}/x`, { headers: { authorization: `Bearer ${token}` } });
      assert.equal(res.status, 403, p);
      assert.match(await res.text(), /passerelle privée/);
    }
  } finally { await gateway.close(); }
});

test("streaming SSE traversant sans buffering", async () => {
  const home = await mkdtemp(join(tmpdir(), "gw-sse-"));
  const token = generateLanToken();
  await saveLanToken(home, token);
  const sse = createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    let n = 0;
    const timer = setInterval(() => {
      res.write(`data: event-${++n}\n\n`);
      if (n === 3) { clearInterval(timer); res.end(); }
    }, 10);
  });
  await new Promise((r) => sse.listen(0, "127.0.0.1", r));
  const gateway = await startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: sse.address().port, controlHome: home });
  try {
    const res = await fetch(`http://127.0.0.1:${gateway.port}/stream`, { headers: { authorization: `Bearer ${token}`, accept: "text/event-stream" } });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.match(text, /event-1/); assert.match(text, /event-2/); assert.match(text, /event-3/);
  } finally { await gateway.close(); await new Promise((r) => sse.close(r)); await rm(home, { recursive: true, force: true }); }
});

test("refus hors boucle locale et refus du backend Ollama", async () => {
  const home = await mkdtemp(join(tmpdir(), "gw-guard-"));
  await assert.rejects(() => startPrivateGateway({ host: "0.0.0.0", port: 0, backendPort: 3230, controlHome: home }), /boucle locale/);
  await assert.rejects(() => startPrivateGateway({ host: "127.0.0.1", port: 0, backendPort: 11434, controlHome: home }), /Ollama/);
  await rm(home, { recursive: true, force: true });
});
