import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { startPrivateGateway, generateGatewayToken, saveGatewayToken } from "../dist/web/private-gateway.js";

test("remote chat traverses real Mother handler with isolated inference", { timeout: 15000 }, async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-remote-chat-"));
  const origin = "https://mother-test.example";
  const token = generateGatewayToken();
  let backend, gateway, calls = 0;
  try {
    await saveGatewayToken(home, token);
    backend = await startWebServer({
      host: "127.0.0.1", port: 0, controlHome: home, vaultPath: "", inboxPath: "",
      localChatTransport: async (init) => {
        calls++;
        const body = JSON.parse(init.body);
        assert.equal(body.model, "qwen3:8b");
        assert.equal(body.stream, true);
        return new Response([
          JSON.stringify({ message: { role: "assistant", content: "Bonjour" }, done: false }),
          JSON.stringify({ message: { role: "assistant", content: " Mother" }, done: false }),
          JSON.stringify({ message: { role: "assistant", content: "" }, done: true, eval_count: 2 }),
        ].join("\n") + "\n", { headers: { "content-type": "application/x-ndjson" } });
      },
    });
    gateway = await startPrivateGateway({ port: 0, backendPort: backend.port, controlHome: home, publicOrigins: [origin] });
    const res = await fetch("http://127.0.0.1:" + gateway.port + "/api/chat?stream=1", {
      method: "POST",
      headers: { authorization: "Bearer " + token, origin, "content-type": "application/json" },
      body: JSON.stringify({ model: "qwen3:8b", messages: [{ role: "user", content: "Bonjour" }], vaultContext: false, memoryContext: false, docsContext: false, think: false }),
    });
    const body = await res.text();
    assert.equal(res.status, 200, body);
    assert.match(res.headers.get("content-type"), /text\/event-stream/);
    const events = body.split("\n").filter(line => line.startsWith("data:")).map(line => JSON.parse(line.slice(5)));
    assert.equal(events.filter(e => e.type === "delta").map(e => e.text).join(""), "Bonjour Mother");
    assert.ok(events.some(e => e.type === "done"));
    assert.ok(!events.some(e => e.type === "error"), body);
    assert.equal(calls, 1);
    assert.ok(!body.includes(token));
  } finally {
    await gateway?.close();
    await backend?.close();
    await rm(home, { recursive: true, force: true });
  }
});
