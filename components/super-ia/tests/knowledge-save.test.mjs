/** KNOWLEDGE-SAVE — régression du défaut de sauvegarde de Knowledge Studio.
 *
 * Le brouillon ne doit jamais servir de référence de "contenu enregistré" :
 * la référence confirmée provient de la note chargée puis de chaque écriture
 * réussie (contenu envoyé + SHA256 renvoyé). Couvre : bouton/Writer/Ctrl+S/
 * autosave via un parcours unique, édition pendant une sauvegarde en vol,
 * 409, échec réseau, changement de note pendant une requête.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SaveController } from "../dist/web/save-controller.js";
import { startWebServer } from "../dist/web/server.js";

const sha256Of = (s) => createHash("sha256").update(s, "utf8").digest("hex");

/** Transport factice : enregistre les appels et permet de différer les réponses. */
function fakeTransport(behavior = {}) {
  const calls = [];
  const deferred = [];
  return {
    calls,
    deferred,
    async put(vault, path, content, baseSha256) {
      calls.push({ vault, path, content, baseSha256 });
      if (behavior.delay) {
        await new Promise((resolve) => deferred.push(resolve));
      }
      if (behavior.failWith) throw behavior.failWith;
      if (behavior.conflictSha && baseSha256 !== behavior.conflictSha) {
        const err = new Error("conflit");
        err.status = 409;
        err.data = { currentSha256: behavior.conflictSha };
        throw err;
      }
      return { ok: true, path, sha256: sha256Of(content), conflict: false };
    },
  };
}

test("la référence confirmée suit la note chargée puis chaque écriture réussie", async () => {
  const t = fakeTransport();
  const ctrl = new SaveController(t);
  ctrl.open("memory", "a.md", "# A\n", sha256Of("# A\n"));
  assert.equal(ctrl.isDirty("# A\n"), false);
  assert.equal(ctrl.isDirty("# A modifié\n"), true);

  const r = await ctrl.save("memory", "a.md", "# A modifié\n");
  assert.equal(r, "saved");
  // Seul le contenu envoyé est confirmé, avec le SHA de ce contenu.
  assert.equal(ctrl.confirmedContent, "# A modifié\n");
  assert.equal(ctrl.confirmedSha, sha256Of("# A modifié\n"));
  assert.equal(ctrl.isDirty("# A modifié\n"), false);
  assert.equal(t.calls.length, 1);
  assert.equal(t.calls[0].baseSha256, sha256Of("# A\n"));
});

test("édition pendant une sauvegarde en vol : seul le texte envoyé est confirmé, la suite est renvoyée avec le nouveau SHA", async () => {
  const t = fakeTransport({ delay: true });
  const ctrl = new SaveController(t);
  ctrl.open("memory", "a.md", "base\n", sha256Of("base\n"));

  const tick = () => new Promise((r) => setImmediate(r));
  const p1 = ctrl.save("memory", "a.md", "base + un\n");
  // L'utilisateur continue de taper pendant la requête : pas d'écriture concurrente.
  const r2 = await ctrl.save("memory", "a.md", "base + un + deux\n");
  assert.equal(r2, "skipped");
  assert.equal(t.calls.length, 1);

  // Le premier succès arrive : il confirme uniquement "base + un\n".
  t.deferred.shift()();
  await tick(); await tick();
  assert.equal(ctrl.confirmedContent, "base + un\n");
  assert.equal(ctrl.confirmedSha, sha256Of("base + un\n"));

  // La suite du brouillon est automatiquement renvoyée avec le SHA confirmé.
  assert.equal(t.calls.length, 2);
  assert.equal(t.calls[1].content, "base + un + deux\n");
  assert.equal(t.calls[1].baseSha256, sha256Of("base + un\n"));
  t.deferred.shift()();
  assert.equal(await p1, "saved");
  await tick();
  assert.equal(ctrl.confirmedContent, "base + un + deux\n");
  assert.equal(ctrl.isDirty("base + un + deux\n"), false);
});

test("409 : la référence confirmée ne bouge pas, le brouillon reste récupérable", async () => {
  const serverSha = sha256Of("version serveur\n");
  const t = fakeTransport({ conflictSha: serverSha });
  const events = [];
  const ctrl = new SaveController(t, (e) => events.push(e));
  ctrl.open("memory", "a.md", "base\n", sha256Of("base\n"));
  const r = await ctrl.save("memory", "a.md", "brouillon local\n");
  assert.equal(r, "conflict");
  assert.equal(ctrl.confirmedContent, "base\n");
  assert.equal(ctrl.isDirty("brouillon local\n"), true);
  const ev = events.find((e) => e.type === "conflict");
  assert.equal(ev.currentSha256, serverSha);
});

test("erreur réseau : échec visible, référence confirmée inchangée", async () => {
  const t = fakeTransport({ failWith: new Error("réseau coupé") });
  const events = [];
  const ctrl = new SaveController(t, (e) => events.push(e));
  ctrl.open("memory", "a.md", "base\n", sha256Of("base\n"));
  const r = await ctrl.save("memory", "a.md", "brouillon\n");
  assert.equal(r, "error");
  assert.equal(ctrl.confirmedContent, "base\n");
  assert.ok(events.some((e) => e.type === "error" && e.message === "réseau coupé"));
});

test("changement de note pendant une requête : la réponse tardive est sans effet", async () => {
  const t = fakeTransport({ delay: true });
  const events = [];
  const ctrl = new SaveController(t, (e) => events.push(e));
  ctrl.open("memory", "a.md", "A\n", sha256Of("A\n"));
  const p = ctrl.save("memory", "a.md", "A modifié\n");
  // L'utilisateur ouvre une autre note avant la réponse.
  ctrl.open("memory", "b.md", "B\n", sha256Of("B\n"));
  t.deferred.shift()();
  assert.equal(await p, "stale");
  assert.equal(ctrl.confirmedContent, "B\n");
  assert.equal(ctrl.confirmedSha, sha256Of("B\n"));
  assert.ok(!events.some((e) => e.type === "saved"));
});

test("bout en bout : le SHA confirmé correspond au contenu réellement écrit sur disque", async () => {
  const home = await mkdtemp(join(tmpdir(), "knowledge-save-"));
  try {
    const server = await startWebServer({ port: 0, controlHome: home, embedding: null });
    try {
      const base = `http://127.0.0.1:${server.port}`;
      await fetch(`${base}/api/docs/file`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "recette.md", content: "# Recette\n" }) });
      const doc = await (await fetch(`${base}/api/docs/file?path=recette.md`)).json();

      const calls = [];
      const ctrl = new SaveController({
        put: async (vault, path, content, baseSha256) => {
          calls.push({ content, baseSha256 });
          const res = await fetch(`${base}/api/docs/file`, {
            method: "PUT", headers: { "content-type": "application/json" },
            body: JSON.stringify({ vault, path, content, baseSha256 }),
          });
          const data = await res.json();
          if (!res.ok) { const err = new Error(data.error || `HTTP ${res.status}`); err.status = res.status; err.data = data; throw err; }
          return data;
        },
      });
      ctrl.open("memory", "recette.md", doc.content, doc.sha256);

      const texte = "# Recette\n\nÉdition confirmée.\n";
      assert.equal(await ctrl.save("memory", "recette.md", texte), "saved");
      assert.equal(ctrl.confirmedSha, sha256Of(texte));
      assert.equal(calls[0].baseSha256, doc.sha256);

      // Le fichier sur disque contient exactement le texte confirmé.
      const onDisk = await readFile(join(home, "docs", "recette.md"), "utf8");
      assert.equal(onDisk, texte);

      // La note change côté serveur : un brouillon parti avec le SHA périmé
      // obtient un 409, le contenu serveur est préservé et la référence confirmée ne bouge pas.
      await fetch(`${base}/api/docs/file`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "recette.md", content: "version externe\n", baseSha256: ctrl.confirmedSha }) });
      const r2 = await ctrl.save("memory", "recette.md", "écrasement\n");
      assert.equal(r2, "conflict");
      const after = await (await fetch(`${base}/api/docs/file?path=recette.md`)).json();
      assert.equal(after.content, "version externe\n");
      assert.equal(ctrl.confirmedContent, texte); // inchangé : le brouillon reste à disposition
      assert.equal(ctrl.isDirty("écrasement\n"), true);
    } finally {
      await server.close();
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});
