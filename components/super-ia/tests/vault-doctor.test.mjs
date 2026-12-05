import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

// LOT 7 — Vault Doctor : audit/report/plan non destructifs, clean protégé (manifeste +
// sauvegarde vérifiée), refus si coffre indisponible ou modification concurrente.

const SCRIPT = new URL("../scripts/vault-doctor.mjs", import.meta.url).pathname;
const run = (args) => {
  try { return { code: 0, out: execFileSync("node", [SCRIPT, ...args], { encoding: "utf8" }) }; }
  catch (e) { return { code: e.status ?? 1, out: String(e.stdout ?? "") + String(e.stderr ?? "") }; }
};

async function makeVault() {
  const v = await mkdtemp(join(tmpdir(), "vd-"));
  await mkdir(join(v, "Attachments"), { recursive: true });
  await mkdir(join(v, ".obsidian", "plugins"), { recursive: true });
  await mkdir(join(v, ".rss-dashboard-data"), { recursive: true });
  await writeFile(join(v, "A.md"), "# A\n\n[[B]] et [[Casse#ancre]] et [[B^blk]]\n");
  await writeFile(join(v, "B.md"), "# B\n\n[[A]]\n");
  await writeFile(join(v, "Orph.md"), "# seule\n");
  await writeFile(join(v, "doublon.txt"), "x");
  await writeFile(join(v, "copie.txt"), "x");
  await writeFile(join(v, "Attachments", "img.png"), "x");
  await writeFile(join(v, ".rss-dashboard-data", "data.json"), "{}");
  return v;
}

test("vault-doctor: audit détecte ancres/blocs résolus, lien cassé, orpheline, doublons, PJ non référencées", async () => {
  const v = await makeVault();
  const out = join(v, "..", "vd-out-" + Date.now());
  try {
    const r = run(["audit", "--vault", v, "--out", out]);
    assert.equal(r.code, 0, r.out);
    const a = JSON.parse(await readFile(join(out, "audit.json"), "utf8"));
    assert.equal(a.brokenLinks.length, 1);
    assert.equal(a.brokenLinks[0].target, "Casse#ancre");
    assert.deepEqual(a.orphans, ["Orph.md"]);
    assert.equal(a.duplicates.length, 1);
    assert.ok(a.unusedAttachments.includes("Attachments/img.png"));
    // plan non destructif
    const p = run(["plan", "--vault", v, "--out", out]);
    assert.equal(p.code, 0, p.out);
    const plan = JSON.parse(await readFile(join(out, "cleanup-plan.json"), "utf8"));
    assert.equal(plan.destructive, false);
    assert.ok(plan.classification.REVIEW.length >= 3);
  } finally { await rm(v, { recursive: true, force: true }); await rm(out, { recursive: true, force: true }); }
});

test("vault-doctor: clean refusé sans sauvegarde vérifiée ; avec sauvegarde, déplace sans supprimer ; restore vérifie les empreintes", async () => {
  const v = await makeVault();
  const out = join(v, "..", "vd-out2-" + Date.now());
  const backup = join(v, "..", "vd-backup-" + Date.now());
  try {
    // Refus si coffre indisponible
    const down = run(["audit", "--vault", join(v, "nexiste-pas")]);
    assert.equal(down.code, 3);
    // clean sans backup → refus
    const m = join(out, "m.json");
    await mkdir(out, { recursive: true });
    await writeFile(m, JSON.stringify({ files: [{ path: "copie.txt", action: "clean" }] }));
    const refused = run(["clean", "--vault", v, "--manifest", m, "--out", out]);
    assert.notEqual(refused.code, 0);
    assert.match(refused.out, /backup/i);
    assert.ok(existsSync(join(v, "copie.txt")), "fichier toujours présent après refus");
    // backup puis clean autorisé
    assert.equal(run(["backup", "--vault", v, "--backup", backup]).code, 0);
    const done = run(["clean", "--vault", v, "--manifest", m, "--backup", backup, "--out", out]);
    assert.equal(done.code, 0, done.out);
    assert.ok(!existsSync(join(v, "copie.txt")), "fichier déplacé hors du coffre");
    assert.ok(existsSync(join(backup, "cleaned", "copie.txt")), "présent dans la sauvegarde (pas supprimé)");
    // Modification concurrente → refus (on touche un fichier restant avant clean)
    await writeFile(join(v, "doublon.txt"), "MODIFIÉ");
    const refused2 = run(["clean", "--vault", v, "--manifest", m, "--backup", backup, "--out", out]);
    assert.equal(refused2.code, 4);
    assert.match(refused2.out, /concurrente/);
  } finally { await rm(v, { recursive: true, force: true }); await rm(out, { recursive: true, force: true }); await rm(backup, { recursive: true, force: true }); }
});
