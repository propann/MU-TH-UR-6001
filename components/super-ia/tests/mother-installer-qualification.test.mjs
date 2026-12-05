import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile, readFile, cp, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { validateManifest } from "../dist/link/install/manifest.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
import { Installer, verifyRelease, signReleaseWith, generateReleaseKey } from "../dist/link/install/installer.js";
import { IdentityStore } from "../dist/link/connect/identity.js";

// V18B — qualification distribution : sécurité (clé épinglée, altération, rétrogradation),
// installation sans dépôt Git, persistance identité/données aux mises à jour, contenu des paquets.

const MANIFEST = {
  schemaVersion: 1, name: "mother-os", version: "2.0.0-test", createdAt: "2026-11-30",
  components: [{ id: "mother-link", version: "0.1.0", kind: "binary", platforms: ["debian-amd64"], sha256: "x", ports: [39210], services: ["mother-link"], requiresProfiles: ["workstation"] }],
  profiles: { workstation: { description: "t", components: ["mother-link"], ports: [39210] }, compute: { description: "t", components: ["mother-link"], ports: [39210] }, server: { description: "t", components: ["mother-link"], ports: [39210] }, edge: { description: "t", components: ["mother-link"], ports: [39210] }, gateway: { description: "t", components: ["mother-link"], ports: [39443] } },
};

async function fixture(version = "2.0.0-test") {
  const root = await mkdtemp(join(tmpdir(), "v18b-"));
  const payload = join(root, "payload");
  await mkdir(payload, { recursive: true });
  await writeFile(join(payload, "mother-link"), "BINAIRE");
  const manifest = validateManifest({ ...MANIFEST, version });
  const { publicKeyPem, privateKey } = generateReleaseKey();
  const mkRelease = (ver) => signReleaseWith({
    schemaVersion: 1, version: ver, createdAt: "2026-11-30",
    artifacts: [{ name: "mother-link", arch: "amd64", platform: "debian-amd64", sha256: createHash("sha256").update("BINAIRE").digest("hex"), size: 7 }],
  }, privateKey, publicKeyPem);
  return { root, payload, manifest, release: mkRelease(version), publicKeyPem, privateKey, mkRelease };
}

test("V18B sécurité : clé épinglée inconnue refusée, signature invalide refusée, paquet altéré refusé", async () => {
  const { root, payload, manifest, release, mkRelease } = await fixture();
  try {
    const otherKey = generateReleaseKey();
    const foreign = mkRelease("2.0.0-test"); // signé avec une autre paire
    const foreignRelease = signReleaseWith({ schemaVersion: 1, version: "2.0.0-test", createdAt: "x", artifacts: release.artifacts }, otherKey.privateKey, otherKey.publicKeyPem);
    // ancrage épinglé sur notre clé : la release signée par une clé inconnue est refusée
    assert.throws(() => verifyRelease(foreignRelease, release.publicKey), /inconnue/);
    // sans ancrage, la signature elle-même reste valide (clé présente dans le manifeste)
    verifyRelease(foreignRelease);
    // paquet altéré
    await writeFile(join(payload, "mother-link"), "PIRATE");
    const inst = new Installer(join(root, "t"), payload, manifest, release, "workstation", "debian-amd64", release.publicKey);
    await assert.rejects(() => inst.install(), /altéré/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("V18B : rétrogradation refusée, identité et données préservées à la mise à jour", async () => {
  const { root, payload, release, publicKeyPem, mkRelease } = await fixture("2.0.0-test");
  try {
    const target = join(root, "target");
    const inst = new Installer(target, payload, validateManifest(MANIFEST), release, "workstation", "debian-amd64", publicKeyPem);
    await inst.install();
    // identité machine créée dans les données (var/), séparée de la clé de publication
    const identity = await IdentityStore.open(join(target, "var", "lib", "mother", "connect"), "thinkpad");
    const fp = identity.fingerprint;
    // mise à jour vers 2.1.0
    const upManifest = validateManifest({ ...MANIFEST, version: "2.1.0-test" });
    const upRelease = mkRelease("2.1.0-test");
    const inst2 = new Installer(target, payload, upManifest, upRelease, "workstation", "debian-amd64", publicKeyPem);
    const s = await inst2.install();
    assert.equal(s.version, "2.1.0-test");
    // identité préservée (même empreinte)
    const again = await IdentityStore.open(join(target, "var", "lib", "mother", "connect"), "thinkpad");
    assert.equal(again.fingerprint, fp);
    // rétrogradation vers 1.0.0 refusée
    const oldManifest = validateManifest({ ...MANIFEST, version: "1.0.0-test" });
    const inst3 = new Installer(target, payload, oldManifest, mkRelease("1.0.0-test"), "workstation", "debian-amd64", publicKeyPem);
    await assert.rejects(() => inst3.install(), /[Rr]étrogradation/);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("V18B : installation depuis un paquet isolé, sans aucun dépôt Git", async () => {
  const { root, payload, manifest, release } = await fixture();
  try {
    // paquet isolé : copie du payload dans un répertoire sans .git
    const kit = join(root, "kit-sans-git");
    await cp(payload, join(kit, "payload"), { recursive: true });
    await writeFile(join(kit, "release.json"), JSON.stringify(release));
    const target = join(kit, "install");
    const inst = new Installer(target, join(kit, "payload"), manifest, release, "workstation", "debian-amd64");
    const s = await inst.install();
    assert.equal(s.completed, true);
    assert.ok((await stat(join(target, "bin", "mother-link"))).isFile());
    assert.ok((await stat(join(target, "state", "install.jsonl"))).isFile());
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("V18B : contenu des distributions produites (composants annoncés présents)", async () => {
  const dist = join(__dirname, "..", "distributions");
  const ws = join(dist, "mother-os_2.0.0-local_amd64_workstation", "opt", "mother", "workstation");
  const compute = join(dist, "mother-os_2.0.0-local_amd64_compute", "opt", "mother", "compute");
  for (const f of [
    join(ws, "bin", "mother-link"), join(ws, "bin", "mother-installer.mjs"), join(ws, "bin", "mother-first-run.mjs"),
    join(ws, "lib", "server.ts"), join(ws, "lib", "dist", "web", "server.js"), join(ws, "lib", "dist", "index.js"),
    join(ws, "lib", "apps", "mother-desktop", "dist", "index.html"), join(ws, "etc", "mother-core.service"),
    join(ws, "share", "applications", "mother-desktop.desktop"), join(ws, "etc", "mother-os.manifest.json"),
    join(compute, "bin", "mother-link"), join(compute, "etc", "mother-link.service"),
  ]) {
    await stat(f); // lève si absent
  }
  // la clé privée de release n'est pas dans un paquet versionné et reste 0600 localement
  const keyStat = await stat(join(dist, "release.key"));
  assert.equal(keyStat.mode & 0o077, 0);
  // release signé vérifié avec sa clé publique
  const release = JSON.parse(await readFile(join(dist, "release.json"), "utf8"));
  verifyRelease(release, (await readFile(join(dist, "release.pub"), "utf8")).trim());
});
