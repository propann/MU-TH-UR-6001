import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { detectFormat, isRawFormat } from "../dist/photo/formats.js";
import { rawEngineAvailable, RawEngine } from "../dist/photo/raw-engine.js";
import { runRawDevelopIsolated } from "../dist/photo/raw-isolated.js";
import { runPhotoJob, photoJobTypes, rawSettingsFromRecipe } from "../dist/photo/worker.js";
import { writeTiff16, kelvinToRgb } from "../dist/photo/tiff16.js";
import { validateRecipe } from "../dist/creative/asset-service.js";
import { AssetService } from "../dist/creative/asset-service.js";
import { LocalSsdBackend } from "../dist/creative/backends/local-ssd.js";
import { PhotoService } from "../dist/photo/service.js";

// V15B — fixtures RAW sous licence : suite de test exiftool (free for any use),
// voir tests/fixtures/raw/README.md. Aucun fichier personnel.

const FIX = fileURLToPath(new URL("./fixtures/raw/", import.meta.url)); // Windows: pathname commencerait par /C:/
const sha = (b) => createHash("sha256").update(b).digest("hex");
const fixture = (name) => readFile(join(FIX, name));

test("V15B formats : CR3 (ftyp crx) et RW2 (IIU\\0) détectés", async () => {
  const cr3 = await fixture("CanonRaw.cr3");
  assert.equal(detectFormat(new Uint8Array(cr3)).format, "cr3");
  const rw2 = await fixture("Panasonic.rw2");
  assert.equal(detectFormat(new Uint8Array(rw2)).format, "rw2");
  const cr2 = await fixture("CanonRaw.cr2");
  assert.equal(detectFormat(new Uint8Array(cr2)).format, "cr2");
  assert.ok(isRawFormat("cr3") && isRawFormat("rw2") && isRawFormat("cr2") && isRawFormat("dng"));
  assert.ok(!isRawFormat("jpeg"));
});

test("V15B LibRaw : métadonnées réelles lisibles (CR3 a une vraie structure capteur)", async (t) => {
  if (!(await rawEngineAvailable())) { t.skip("libraw-wasm absent"); return; }
  const cr3 = new Uint8Array(await fixture("CanonRaw.cr3"));
  const engine = await RawEngine.open(cr3, {});
  try {
    const meta = await engine.metadata();
    assert.equal(meta.raw_width > 0 && meta.raw_height > 0, true, `raw ${meta.raw_width}x${meta.raw_height}`);
  } finally { engine.dispose(); }
});

test("V15B raw-develop RÉEL : DNG décodé en pixels (pas d'aperçu embarqué)", async (t) => {
  if (!(await rawEngineAvailable())) { t.skip("libraw-wasm absent"); return; }
  const dng = new Uint8Array(await fixture("DNG.dng"));
  const res = await runRawDevelopIsolated(dng, { outputBps: 8 }, { bits: 8, timeoutMs: 60000 });
  assert.equal(res.ok, true, res.error);
  assert.ok(res.width > 100 && res.height > 100, `${res.width}x${res.height}`);
  assert.equal(res.data.length, res.width * res.height * 3, "pixels RGB 8 bits (développement LibRaw)");
  // la mosaïque capteur 16 bits est disponible séparément (rawImageData)
  const engine = await RawEngine.open(dng, {});
  try { const r = await engine.rawSensor(); assert.ok(r.data.some((v) => v > 255), "mosaïque 16 bits réelle"); } finally { engine.dispose(); }
  // RSS pic > 0 uniquement sous Linux (/proc/<pid>/status) ; Windows: sampler absent, 0 attendu.
  const rssOk = process.platform === "linux" ? res.peakRssKb > 0 : res.peakRssKb >= 0;
  assert.ok(res.durationMs > 0 && rssOk, `durée ${res.durationMs} ms, RSS pic ${res.peakRssKb} Ko`);
});

test("V15B raw-develop isolé : NEF réel, timeout effectif, fichier corrompu refusé", async (t) => {
  if (!(await rawEngineAvailable())) { t.skip("libraw-wasm absent"); return; }
  const nef = new Uint8Array(await fixture("Nikon.nef"));
  const res = await runRawDevelopIsolated(nef, {}, { bits: 8, timeoutMs: 60000 });
  assert.equal(res.ok, true, res.error);
  assert.ok(res.width > 100);
  // fichier corrompu : échec explicite, pas de crash du parent
  const corrupt = new Uint8Array(nef); for (let i = 100; i < 4000; i++) corrupt[i] = 0xff;
  const bad = await runRawDevelopIsolated(corrupt, {}, { bits: 8, timeoutMs: 30000 });
  assert.equal(bad.ok, false);
  assert.ok(bad.error);
  // timeout effectif : entrée tronquée gargouille -> le fils est tué proprement (ok ou erreur, jamais de hang)
  const trunc = nef.slice(0, 2000);
  const tr = await runRawDevelopIsolated(new Uint8Array(trunc), {}, { bits: 8, timeoutMs: 20000 });
  assert.equal(typeof tr.ok, "boolean");
});

test("V15B pipeline : recette avec réglages photo -> rawSettings (EV, kelvin, HL)", async () => {
  const recipe = { schemaVersion: 1, name: "raw-develop", version: "1.0.0", ops: [
    { op: "exposure", ev: 1 }, { op: "temperature", kelvin: 4000 }, { op: "highlights", value: -50 },
    { op: "shadows", value: 30 }, { op: "blackPoint", percent: 2 }, { op: "whitePoint", percent: 98 },
    { op: "sharpen", amount: 1 }, { op: "denoise", threshold: 20 }, { op: "export", format: "tiff", quality: 100 },
  ] };
  validateRecipe(recipe); // ne doit pas lever
  const s = rawSettingsFromRecipe(recipe);
  assert.equal(s.expShift, 2); // +1 EV
  assert.ok(s.userMul && s.userMul[0] > 0);
  assert.equal(s.threshold, 20);
  // bornes refusées
  assert.throws(() => validateRecipe({ schemaVersion: 1, name: "x", version: "1.0.0", ops: [{ op: "exposure", ev: 10 }] }), /hors -3/);
  // TIFF 16 bits : writer maison produit un TIFF lisible en 16 bits
  const px = new Uint16Array(2 * 2 * 3); px[0] = 40000; px[5] = 65535;
  const tiff = writeTiff16(2, 2, px);
  assert.equal(tiff[0], 0x49); assert.equal(tiff[1], 0x49);
  const dv = new DataView(tiff.buffer);
  const pixelOffset = 8 + 2 + 8 * 12 + 4 + 6; // header + IFD + BitsPerSample
  assert.equal(dv.getUint16(pixelOffset, true), 40000);
  assert.equal(dv.getUint16(pixelOffset + 5 * 2, true), 65535);
  // kelvinToRgb : 2000K chaud (rouge > bleu), 10000K froid (bleu > rouge)
  const warm = kelvinToRgb(2000), cold = kelvinToRgb(10000);
  assert.ok(warm[0] > warm[2]); assert.ok(cold[2] >= cold[0] - 0.05);
});

test("V15B jobTypes : raw-develop déclaré disponible UNIQUEMENT si le moteur tourne", async () => {
  const types = await photoJobTypes();
  const avail = await rawEngineAvailable();
  assert.equal(types["raw-develop"].available, avail);
  if (avail) assert.equal(types["raw-develop"].reason, undefined);
  else assert.match(types["raw-develop"].reason, /non installé|indisponible/);
});

test("V15B runPhotoJob raw-develop sur DNG via PhotoService : original intact avant/après (SHA256)", async (t) => {
  if (!(await rawEngineAvailable())) { t.skip("libraw-wasm absent"); return; }
  const home = await mkdtemp(join(tmpdir(), "raw-svc-"));
  try {
    const backend = await LocalSsdBackend.open(join(home, "store"));
    const assets = await AssetService.open(backend, home);
    const photos = new PhotoService(assets);
    const dng = new Uint8Array(await fixture("DNG.dng"));
    const before = sha(dng);
    const imp = await photos.importPhoto("photos/raw/test.dng", dng, { project: "raw-test" });
    assert.equal(imp.format.format, "dng");
    const res = await photos.runJob(imp.descriptor.id, "raw-develop", { schemaVersion: 1, name: "raw-develop", version: "1.0.0", ops: [{ op: "export", format: "jpeg", quality: 80 }, { op: "resize", width: 640, fit: "inside" }] });
    assert.equal(res.status, "done", res.error);
    // original intact
    const orig = await assets.getOriginal(imp.descriptor.id);
    assert.equal(sha(orig), before);
    const v = await photos.verifyAllOriginals();
    assert.equal(v.ok, v.checked);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V15B sécurité : métadonnées malformées / dimensions excessives refusées", async () => {
  // TIFF avec IFD délirant
  const bomb = new Uint8Array(64);
  bomb[0] = 0x49; bomb[1] = 0x49; bomb[2] = 0x2a; bomb[3] = 0;
  bomb[4] = 8; // IFD0 à 8
  bomb[8] = 1; bomb[9] = 0; // 1 entry
  bomb[10] = 0; bomb[11] = 1; bomb[12] = 4; bomb[13] = 0; bomb[14] = 1; bomb[15] = 0; bomb[16] = 0; bomb[17] = 0;
  bomb[18] = 0xff; bomb[19] = 0xff; bomb[20] = 0xff; bomb[21] = 0x7f; // width = 2147483647
  assert.equal(detectFormat(bomb).format, "tiff"); // reconnu comme TIFF…
  // …mais le moteur raw refuse (ou échoue proprement) : jamais de crash parent
  const res = await runRawDevelopIsolated(bomb, {}, { bits: 8, timeoutMs: 15000 });
  assert.equal(res.ok, false);
});
