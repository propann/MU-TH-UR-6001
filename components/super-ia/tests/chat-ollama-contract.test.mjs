/**
 * NETWORK-10A — régression du contrat Ollama simulé (cause du HTTP 500 NETWORK-06B/09B).
 * Le faux moteur DOIT implémenter /api/tags (name+digest) et /api/show (capabilities
 * incluant "completion") ; sinon LocalOllama.verify échoue et /api/chat renvoie 500.
 * Ici le contrat est respecté -> /api/chat?stream=1 doit renvoyer 200 + flux SSE.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { startWebServer } from "../dist/web/server.js";

const MODEL = "qwen3:8b";
const DIGEST = "a".repeat(64);

function readiness() {
  return { schemaVersion: 1, generatedAt: "2026-12-02T00:00:00.000Z", repositoryRoot: "/tmp", overall: "ok", readyForLocalControl: true, readyForRealAgents: false, checks: [], counts: { pass: 1, warn: 0, fail: 0 }, networkChecked: false, secretsRead: false };
}

test("contrat Ollama simulé respecté -> /api/chat SSE 200 (pas de 500)", async () => {
  const home = await mkdtemp(join(tmpdir(), "n10a-chat-"));
  process.env.SUPERIA_LOCAL_CHAT_TARGETS = JSON.stringify([{ port: 11435, model: MODEL, digest: DIGEST }]);
  const fake = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      if (req.url === "/api/tags") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ models: [{ name: MODEL, digest: DIGEST }] }));
      } else if (req.url === "/api/show" && req.method === "POST") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ capabilities: ["completion", "embedding"] }));
      } else if (req.url === "/api/chat" && req.method === "POST") {
        res.writeHead(200, { "content-type": "application/x-ndjson" });
        res.write(JSON.stringify({ message: { role: "assistant", content: "OK" }, done: false }) + "\n");
        res.end(JSON.stringify({ message: { role: "assistant", content: "" }, done: true }) + "\n");
      } else {
        res.writeHead(404); res.end("{}");
      }
    });
  });
  await new Promise((r) => fake.listen(11435, "127.0.0.1", r));
  const backend = await startWebServer({ host: "127.0.0.1", port: 0, controlHome: home, readiness });
  try {
    const res = await fetch(`http://127.0.0.1:${backend.port}/api/chat?stream=1`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: `http://127.0.0.1:${backend.port}` },
      body: JSON.stringify({ model: MODEL, messages: [{ role: "user", content: "test" }], stream: true }),
    });
    assert.equal(res.status, 200, "contrat respecté -> 200, pas de 500");
    const text = await res.text();
    assert.match(text, /data: /);
    assert.match(text, /OK/);
  } finally {
    await backend.close();
    await new Promise((r) => fake.close(r));
    await rm(home, { recursive: true, force: true });
    delete process.env.SUPERIA_LOCAL_CHAT_TARGETS;
  }
});
