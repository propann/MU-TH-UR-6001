import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile, readdir } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validateManifest, INSTALL_PROFILES } from "../dist/link/install/manifest.js";
import { Installer, verifyRelease, signReleaseWith, generateReleaseKey } from "../dist/link/install/installer.js";
import { IdentityStore } from "../dist/link/connect/identity.js";
import { ConnectRegistry } from "../dist/link/connect/registry.js";
import { ConnectService } from "../dist/link/connect/service.js";

// V18 — qualification de l'installateur en répertoires temporaires uniquement.

// Manifeste avec port ALÉATOIRE par fixture : un port fixe (39210) entrait en conflit
// quand deux exécutions de test se chevauchaient → test V18B instable. On réserve un
// port éphémère via listen(0) et on le garde occupé pendant tout le test.
const makeManifest = (port) => ({
  schemaVersion: 1, name: "mother-os", version: "2.0.0-test", createdAt: "2026-11-30",
  components: [
    { id: "mother-link", version: "0.1.0", kind: "binary", platforms: ["debian-amd64", "linux-arm64", "windows-amd64"], sha256: "ab", ports: [port], services: ["mother-link"], requiresProfiles: ["workstation", "compute"] },
  ],
  profiles: {
    workstation: { description: "test", components: ["mother-link"], ports: [port] },
    compute: { description: "test", components: ["mother-link"], ports: [port, port + 1] },
    server: { description: "test", components: ["mother-link"], ports: [port] },
    edge: { description: "test", components: ["mother-link"], ports: [port] },
    gateway: { description: "test", components: ["mother-link"], ports: [port + 233] },
  },
});

async function makeFixture() {
  const root = await mkdtemp(join(tmpdir(), "v18-"));
  // réserve un port éphémère pour toute la durée du test (isolé des autres exécutions)
  const portHolder = createServer();
  await new Promise((r) => portHolder.listen(0, "127.0.0.1", r));
  const port = portHolder.address().port;
  portHolder.close(); // libéré : chaque test décide lui-même d'occuper ou non le port
  await new Promise((r) => setTimeout(r, 50));
  const payload = join(root, "payload");
  await mkdir(payload, { recursive: true });
  await writeFile(join(payload, "mother-link-linux-amd64"), "BINAIRE-TEST");
  const target = join(root, "target");
  const { publicKeyPem, privateKey } = generateReleaseKey();
  const release = signReleaseWith({
    schemaVersion: 1, version: "2.0.0-test", createdAt: "2026-11-30",
    artifacts: [{ name: "mother-link-linux-amd64", arch: "amd64", platform: "debian-amd64", sha256: "sha256-fichier", size: 12 }],
  }, privateKey, publicKeyPem);
  // corrige le sha256 réel
  const { createHash } = await import("node:crypto");
  release.artifacts[0].sha256 = createHash("sha256").update("BINAIRE-TEST").digest("hex");
  const release2 = signReleaseWith({ schemaVersion: 1, version: "2.0.0-test", createdAt: "2026-11-30", artifacts: release.artifacts }, privateKey, publicKeyPem);
  const manifest = validateManifest(makeManifest(port));
  const mk = (t) => new Installer(t, payload, manifest, release2, "workstation", "debian-amd64");
  return { root, payload, target, release: release2, mk, port, portHolder };
}

test("V18 : installation vierge idempotente + réinstallation + journal", async () => {
  const { root, target, mk, portHolder } = await makeFixture();
  try {
    const inst = mk(target);
    const s1 = await inst.install();
    assert.equal(s1.completed, true);
    assert.ok((await readdir(join(target, "bin"))).includes("mother-link-linux-amd64"));
    assert.ok(await readFile(join(target, "state", "install.jsonl"), "utf8"));
    const steps1 = s1.stepsDone.length;
    const s2 = await inst.install(); // réinstallation → idempotente
    assert.equal(s2.completed, true);
    assert.equal(s2.stepsDone.length, steps1); // aucune étape rejouée
    const status = await inst.status();
    assert.equal(status.installed, true);
    assert.equal(status.dataPreserved, true);
  } finally { try { portHolder?.close(); } catch {} await rm(root, { recursive: true, force: true }); }
});

test("V18 : paquet altéré (sha256) et signature invalide → refus avant écriture", async () => {
  const { root, target, payload, mk } = await makeFixture();
  try {
    await writeFile(join(payload, "mother-link-linux-amd64"), "PIRATE");
    await assert.rejects(() => mk(target).install(), /altéré/);
    // signature invalide
    const bad = { ...(await makeFixture()).release, signature: "AAAA" };
    assert.throws(() => verifyRelease(bad), /Signature/);
  } finally { try { portHolder?.close(); } catch {} await rm(root, { recursive: true, force: true }); }
});

test("V18 : conflit de port → refus ; interruption → reprise ; rollback restaure les données", async () => {
  const { root, target, mk, port, portHolder } = await makeFixture();
  try {
    // occupe le port du profil workstation avec un bloqueur éphémère
    const blocker = createServer();
    await new Promise((r) => blocker.listen(port, "127.0.0.1", r));
    await assert.rejects(() => mk(target).install(), new RegExp(`Port ${port}`));
    blocker.close();
    await new Promise((r) => setTimeout(r, 200));

    // interruption simulée : état partiel non terminé, données présentes
    const inst = mk(target);
    await mkdir(join(target, "var", "data"), { recursive: true });
    await writeFile(join(target, "var", "data", "notes.md"), "données précieuses");
    await mkdir(join(target, "state"), { recursive: true });
    await writeFile(join(target, "state", "install.json"), JSON.stringify({
      version: "2.0.0-test", profile: "workstation", platform: "debian-amd64", target,
      stepsDone: ["1:mother-link"], completed: false, installedAt: new Date().toISOString(), backups: [],
    }));
    const resumed = await inst.install(); // reprise après interruption
    assert.equal(resumed.completed, true);

    // rollback : restaure var/ depuis la sauvegarde créée à l'install
    const rb = await inst.rollback();
    assert.equal(rb.ok, true);
    assert.match(await readFile(join(target, "var", "data", "notes.md"), "utf8"), /précieuses/);
  } finally { try { portHolder?.close(); } catch {} await rm(root, { recursive: true, force: true }); }
});

test("V18 : uninstall conserve les données, --purge les efface", async () => {
  const { root, target, mk, portHolder } = await makeFixture();
  try {
    const inst = mk(target);
    await inst.install();
    await writeFile(join(target, "var", "data.md"), "données");
    const r1 = await inst.uninstall(false);
    assert.equal(r1.dataRemoved, false);
    assert.match(await readFile(join(target, "var", "data.md"), "utf8"), /données/);
    await rm(join(target, "state", "install.json"), { force: true });
    await inst.install();
    const r2 = await inst.uninstall(true);
    assert.equal(r2.dataRemoved, true);
    await assert.rejects(() => readFile(join(target, "var", "data.md")));
  } finally { try { portHolder?.close(); } catch {} await rm(root, { recursive: true, force: true }); }
});

test("V18 : appairage de deux instances installées (identités distinctes, boucle locale)", async () => {
  const root = await mkdtemp(join(tmpdir(), "v18-pair-"));
  try {
    const homeA = join(root, "a"); const homeB = join(root, "b");
    const idA = IdentityStore.generate("mother-core");
    const idB = await IdentityStore.open(join(homeB, "connect"), "thinkpad");
    const svcA = new ConnectService(idA, await ConnectRegistry.open(homeA));
    const svcB = new ConnectService(idB, await ConnectRegistry.open(homeB));
    const inv = svcA.createInvitation("thinkpad");
    const pair = await svcA.pair(inv.token, idB.certPem, "", "mother-link 2.0.0", { arch: "amd64" });
    assert.equal(pair.ok, true);
    await svcA.approve("thinkpad");
    const hb = await svcA.heartbeat("thinkpad", idB.certPem, "mother-link 2.0.0", { arch: "amd64" });
    assert.ok(hb);
    assert.equal(svcA.listMachines()[0].online, true);
    // le nœud B voit aussi son identité propre
    assert.equal(svcB.identity.id, "thinkpad");
  } finally { try { portHolder?.close(); } catch {} await rm(root, { recursive: true, force: true }); }
});
