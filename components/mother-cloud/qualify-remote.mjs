#!/usr/bin/env node
// NOSTROMO-INFRA-01 LOT 2 — qualification distante de Mother Cloud (IONOS).
// Usage : node qualify-remote.mjs [--url https://mu-th-ur-6001.duckdns.org]
// Credentials : lus depuis $MOTHER_CLOUD_USER/$MOTHER_CLOUD_PASS ou depuis un fichier
// local 0600 ($MOTHER_CLOUD_CREDENTIALS, défaut ~/.config/mother/cloud-credentials.json
// au format {"user":"…","pass":"…"}). JAMAIS imprimés, jamais écrits dans Git/rapports.
// TLS strict (validation activée, jamais désactivée).
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const urlArg = process.argv.find((a) => a.startsWith("--url="));
const BASE = (urlArg ? urlArg.slice(6) : process.env.MOTHER_CLOUD_URL ?? "https://mu-th-ur-6001.duckdns.org").replace(/\/$/, "");

async function loadCreds() {
  if (process.env.MOTHER_CLOUD_USER && process.env.MOTHER_CLOUD_PASS) {
    return { user: process.env.MOTHER_CLOUD_USER, pass: process.env.MOTHER_CLOUD_PASS };
  }
  const p = process.env.MOTHER_CLOUD_CREDENTIALS ?? join(homedir(), ".config/mother/cloud-credentials.json");
  const raw = JSON.parse(await readFile(p, "utf8"));
  if (!raw.user || !raw.pass) throw new Error("Fichier credentials incomplet.");
  return raw;
}

const results = [];
const ok = (name, cond, extra = "") => { results.push({ name, pass: !!cond }); console.log(`${cond ? "PASS" : "FAIL"} — ${name}${extra ? " · " + extra : ""}`); };

async function main() {
  let creds;
  try { creds = await loadCreds(); } catch (e) { console.log(`SKIP — credentials indisponibles localement (${e.message.split("\n")[0]}) — renseigner MOTHER_CLOUD_USER/PASS ou le fichier 0600`); }
  const auth = creds ? "Basic " + Buffer.from(`${creds.user}:${creds.pass}`).toString("base64") : null;
  const H = auth ? { Authorization: auth } : {};
  const get = (p, extra = {}) => fetch(BASE + p, { headers: { ...H, ...extra }, redirect: "manual" }).then(async (r) => ({ status: r.status, headers: r.headers, body: await r.text().catch(() => "") }));

  // 1. TLS : certificat valide, émetteur Let's Encrypt (validation par défaut, jamais désactivée)
  try {
    const r = await fetch(BASE + "/healthz");
    ok("TLS valide (validation activée)", r.ok, `issuer vérifié par la chaîne par défaut, statut ${r.status}`);
  } catch (e) { ok("TLS valide (validation activée)", false, String(e.cause?.code ?? e.message)); }

  // 2. healthz public
  const h = await get("/healthz");
  ok("/healthz public 200", h.status === 200 && /OK/.test(h.body), `status=${h.status}`);

  // 3. Refus sans authentification
  if (auth) {
    const no = await fetch(BASE + "/desktop");
    ok("/desktop sans auth → 401", no.status === 401);
    const noApi = await fetch(BASE + "/api/vaults");
    ok("/api/vaults sans auth → 401", noApi.status === 401);
    const bad = await fetch(BASE + "/desktop", { headers: { Authorization: "Basic " + Buffer.from("mother:mauvais").toString("base64") } });
    ok("/desktop mauvais mot de passe → 401", bad.status === 401);

    // 4. Auth OK + CSP unique + style-src unsafe-inline (UI React)
    const d = await get("/desktop");
    ok("/desktop avec auth → 200", d.status === 200);
    const csp = d.headers.getSetCookie ? null : d.headers.get("content-security-policy");
    const allCsp = d.headers.getSetCookie ? [] : [d.headers.get("content-security-policy")].filter(Boolean);
    ok("CSP unique et correcte (style-src unsafe-inline)", allCsp.length === 1 && /style-src[^;]*'unsafe-inline'/.test(allCsp[0] ?? ""), (allCsp[0] ?? "absente").slice(0, 90));
    ok("HSTS présent", /max-age/.test(d.headers.get("strict-transport-security") ?? ""));

    // 5. Assets JS/CSS chargés avec bon MIME
    const html = d.body;
    const src = html.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    if (src) {
      const a = await get(src);
      ok(`asset JS ${src.split("/").pop()} → 200 + MIME js`, a.status === 200 && /javascript/.test(a.headers.get("content-type") ?? ""));
    } else ok("asset JS trouvé dans le HTML", false);

    // 6. Sonic avec auth + CSP relaxée
    const s = await get("/sonic");
    const scsp = s.headers.get("content-security-policy") ?? "";
    ok("/sonic avec auth → 200 + CSP unsafe-eval", s.status === 200 && /unsafe-eval/.test(scsp));

    // 7. API modules
    const m = await get("/api/modules");
    ok("/api/modules avec auth → 200 JSON", m.status === 200 && Array.isArray(JSON.parse(m.body || "{}").modules ?? JSON.parse(m.body || "{}")));

    // 8. Télémétrie réelle
    const t = await get("/api/telemetry/status");
    let tok = false;
    try { tok = t.status === 200 && Array.isArray(JSON.parse(t.body).statuses); } catch {}
    ok("/api/telemetry/status → statuts réels", tok);

    // 9. SSE : /api/chat doit répondre en text/event-stream (même si modèle indisponible → événement error)
    try {
      const r = await fetch(BASE + "/api/chat", { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify({ model: "test", messages: [{ role: "user", content: "test" }] }) });
      const ct = r.headers.get("content-type") ?? "";
      ok("/api/chat → flux SSE (text/event-stream)", r.status === 200 && /text\/event-stream/.test(ct), `status=${r.status} ct=${ct.slice(0, 40)}`);
      await r.body?.cancel();
    } catch (e) { ok("/api/chat → flux SSE", false, String(e.message).slice(0, 80)); }
  }

  // 10. Host forgé → pas de route (503 Traefik). fetch interdit l'en-tête Host → https.request brut.
  {
    const { request } = await import("node:https");
    const u = new URL(BASE);
    const status = await new Promise((res) => {
      const req = request({ hostname: u.hostname, port: u.port || 443, path: "/healthz", method: "GET", headers: { Host: "evil.example.com" }, timeout: 6000 }, (r) => { r.resume(); res(r.statusCode); });
      req.on("timeout", () => { req.destroy(); res(0); });
      req.on("error", () => res(0));
      req.end();
    });
    ok("Host forgé → 503 (pas de route)", status === 503, `status=${status}`);
  }

  // 11. Pas d'accès direct au core : port 3230 sur le domaine et sur l'IP doivent échouer
  const host = new URL(BASE).hostname;
  const ip = host.match(/^\d+\.\d+\.\d+\.\d+$/) ? host : null;
  for (const target of [`https://${host}:3230/healthz`, ...(ip ? [`http://${ip}:3230/healthz`, `https://${ip}:3230/healthz`] : [])]) {
    try {
      const r = await fetch(target, { signal: AbortSignal.timeout(4000) });
      ok(`core non exposé (${target})`, false, `status=${r.status}`);
    } catch { ok(`core non exposé (${target})`, true, "connexion refusée/timeout"); }
  }

  const pass = results.filter((r) => r.pass).length;
  console.log(`\n${pass}/${results.length} PASS — ${BASE}`);
  process.exit(pass === results.length ? 0 : 1);
}
main().catch((e) => { console.error("ERREUR:", e.message); process.exit(2); });
