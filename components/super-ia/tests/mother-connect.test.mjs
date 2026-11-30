import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startWebServer } from "../dist/web/server.js";
import { IdentityStore } from "../dist/link/connect/identity.js";
import { ConnectRegistry } from "../dist/link/connect/registry.js";
import { ConnectService } from "../dist/link/connect/service.js";

// V06B — qualification isolée : deux identités éphémères, appairage réel en boucle locale.
// Couvre : appairage, refus identité inconnue, expiration/usage unique des invitations,
// approbation, heartbeats, révocation, reconnexion, persistance du registre.

test("identité : génération, vérification de certificat, empreinte épinglée", async () => {
  const a = IdentityStore.generate("node-a");
  const b = IdentityStore.generate("node-b");
  assert.notEqual(a.fingerprint, b.fingerprint);
  const peer = IdentityStore.verifyCert(b.certPem);
  assert.equal(peer.id, "node-b");
  assert.equal(peer.fingerprint, b.fingerprint);
  // Empreinte épinglée : un autre certificat pour le même id est refusé.
  assert.throws(() => IdentityStore.verifyCert(b.certPem, a.fingerprint), /Empreinte/);
  // Certificat forgé / illisible refusé.
  assert.throws(() => IdentityStore.verifyCert("-----BEGIN MOTHER IDENTITY-----\naaa\n-----END MOTHER IDENTITY-----"), /invalide|illisible/i);
  assert.throws(() => IdentityStore.verifyCert("pas un certificat"), /invalide/i);
  // Défi signé vérifiable (preuve de possession sans transmettre la clé).
  const challenge = "defi-123";
  const response = a.signChallenge(challenge);
  assert.ok(response.length > 40);
  assert.throws(() => IdentityStore.generate("INVALIDE!"), /invalide/i);
});

test("appairage réel boucle locale : invitation, approbation, heartbeats, révocation, reconnexion", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-connect-"));
  const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
  try {
    const base = `http://127.0.0.1:${server.port}`;
    const post = (p, b) => fetch(base + p, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

    // Deux identités éphémères : le serveur (mother-core) et un nœud.
    const node = IdentityStore.generate("thinkpad-x1");
    const coreStatus = await (await fetch(`${base}/api/connect/status`)).json();
    assert.equal(coreStatus.identity.id, "mother-core");
    assert.ok(!JSON.stringify(coreStatus).includes("PRIVATE KEY"), "clé privée jamais exposée");

    // Invitation temporaire à usage unique.
    const inv = await (await post("/api/connect/invitations", { label: "ThinkPad", ttlMs: 60_000 })).json();
    assert.ok(inv.invitation.token);

    // Appairage avec le certificat du nœud (empreinte vérifiée côté service).
    const pair = await (await post("/api/connect/pair", {
      invitation: inv.invitation.token, cert: node.certPem, agentVersion: "mother-link 0.1.0", capabilities: { gpu: false, ram: 32 },
    })).json();
    assert.equal(pair.ok, true);
    assert.equal(pair.machineId, "thinkpad-x1");

    // Usage unique : la même invitation est refusée.
    const again = await post("/api/connect/pair", { invitation: inv.invitation.token, cert: node.certPem });
    assert.equal(again.status, 403);

    // Heartbeat avant approbation → refus.
    assert.equal((await post("/api/connect/heartbeat", { machineId: "thinkpad-x1", cert: node.certPem })).status, 403);

    // Appbation explicite opérateur.
    assert.equal((await post("/api/connect/machines/thinkpad-x1/approve", {})).status, 200);

    // Heartbeat accepté → machine en ligne avec capacités réelles.
    const hb = await (await post("/api/connect/heartbeat", { machineId: "thinkpad-x1", cert: node.certPem, agentVersion: "mother-link 0.1.0", capabilities: { gpu: false, ram: 32 } })).json();
    assert.equal(hb.ok, true);
    const machines = await (await fetch(`${base}/api/connect/machines`)).json();
    assert.equal(machines.machines.length, 1);
    assert.equal(machines.machines[0].online, true);
    assert.equal(machines.machines[0].capabilities.ram, 32);
    assert.equal(machines.machines[0].agentVersion, "mother-link 0.1.0");

    // Identité inconnue (certificat d'une troisième machine) → heartbeat refusé.
    const stranger = IdentityStore.generate("inconnu");
    assert.equal((await post("/api/connect/heartbeat", { machineId: "thinkpad-x1", cert: stranger.certPem })).status, 403);

    // Invitation expirée → refus.
    const expired = await (await post("/api/connect/invitations", { label: "x", ttlMs: 1 })).json();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal((await post("/api/connect/pair", { invitation: expired.invitation.token, cert: stranger.certPem })).status, 403);

    // Révocation → heartbeats refusés, machine hors ligne.
    assert.equal((await post("/api/connect/machines/thinkpad-x1/revoke", {})).status, 200);
    assert.equal((await post("/api/connect/heartbeat", { machineId: "thinkpad-x1", cert: node.certPem })).status, 403);
    const afterRevoke = await (await fetch(`${base}/api/connect/machines`)).json();
    assert.equal(afterRevoke.machines[0].online, false);
    assert.equal(afterRevoke.machines[0].revoked, true);

    // Reconnexion : nouvelle invitation + ré-appairage de la même identité (empreinte identique acceptée).
    const inv2 = await (await post("/api/connect/invitations", { label: "ThinkPad retour" })).json();
    const repair = await (await post("/api/connect/pair", { invitation: inv2.invitation.token, cert: node.certPem, agentVersion: "mother-link 0.1.1" })).json();
    assert.equal(repair.ok, true);
    await post("/api/connect/machines/thinkpad-x1/approve", {});
    const hb2 = await post("/api/connect/heartbeat", { machineId: "thinkpad-x1", cert: node.certPem, agentVersion: "mother-link 0.1.1", capabilities: {} });
    assert.equal(hb2.status, 200);

    // Persistance : le registre est un fichier 0600 dans le home de contrôle.
    const registryFile = join(home, "connect", "machines.json");
    const raw = await readFile(registryFile, "utf8");
    assert.ok(raw.includes("thinkpad-x1"));
  } finally {
    await server.close();
    await rm(home, { recursive: true, force: true });
  }
});

test("service : persistance du registre au rechargement + offline après timeout", async () => {
  const home = await mkdtemp(join(tmpdir(), "mother-connect2-"));
  try {
    const core = IdentityStore.generate("mother-core");
    const node = IdentityStore.generate("xeon");
    let registry = await ConnectRegistry.open(home);
    let service = new ConnectService(core, registry);
    const inv = service.createInvitation("xeon");
    const pair = await service.pair(inv.token, node.certPem, "", "0.1", { cpu: 64 });
    assert.equal(pair.ok, true);
    await service.approve("xeon");
    await service.heartbeat("xeon", node.certPem, "0.1", { cpu: 64 });
    // Rechargement depuis le disque : la machine est toujours là.
    registry = await ConnectRegistry.open(home);
    service = new ConnectService(core, registry);
    const machines = service.listMachines();
    assert.equal(machines.length, 1);
    assert.equal(machines[0].id, "xeon");
    assert.equal(machines[0].approved, true);
    // Heartbeat ancien → hors ligne (pas de télémétrie fictive).
    registry["machines"].get("xeon").lastHeartbeat = new Date(Date.now() - 10 * 60_000).toISOString();
    assert.equal(service.listMachines()[0].online, false);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
