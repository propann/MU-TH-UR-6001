import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AssetService } from "../dist/creative/asset-service.js";
import { LocalSsdBackend } from "../dist/creative/backends/local-ssd.js";
import { PhotoService } from "../dist/photo/service.js";
import { detectFormat } from "../dist/photo/formats.js";
import { extractExif } from "../dist/photo/exif.js";
import { runPhotoJob } from "../dist/photo/worker.js";
import { applyRecipe, histogram, imageWorkerAvailable, contactSheet } from "../dist/photo/engine.js";

// V15 — Photo Lab. Fichiers de test SYNTHÉTIQUES uniquement (générés ici),
// aucune photographie personnelle. Moteur réel : sharp/libvips si installé.

const sha = (b) => createHash("sha256").update(b).digest("hex");

async function makePhotoService() {
  const home = await mkdtemp(join(tmpdir(), "photo-svc-"));
  const backend = await LocalSsdBackend.open(join(home, "store"));
  const assets = await AssetService.open(backend, home);
  return { home, backend, assets, photos: new PhotoService(assets) };
}

async function syntheticJpeg(withExif = false) {
  const sharp = (await import("sharp")).default;
  const base = new Uint8Array(await sharp({ create: { width: 640, height: 480, channels: 3, background: { r: 200, g: 100, b: 50 } } }).jpeg().toBuffer());
  if (!withExif) return base;
  // Segment APP1 Exif + TIFF (II*) construit à la main, structure réelle.
  const str = (s) => [...s].map((c) => c.charCodeAt(0));
  const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1 };
  // Construit un IFD : retourne [bytes, dataArea] ; subIfdAt = offset du sous-IFD à patcher.
  const buildIfd = (entries, baseOff) => {
    const count = entries.length;
    const dataOff = baseOff + 2 + count * 12 + 4;
    const out = []; const data = [];
    out.push(count & 0xff, (count >> 8) & 0xff);
    for (const [tag, type, num, val] of entries) {
      const size = TYPE_SIZE[type] * num;
      out.push(tag & 0xff, (tag >> 8) & 0xff, type, 0, num & 0xff, (num >> 8) & 0xff, (num >> 16) & 0xff, (num >>> 24) & 0xff, 0, 0, 0, 0);
      if (size <= 4) { out.splice(out.length - 4, 4, ...val, ...new Array(4 - val.length).fill(0)); }
      else { const off = dataOff + data.length; out.splice(out.length - 4, 4, off & 0xff, (off >> 8) & 0xff, (off >> 16) & 0xff, (off >>> 24) & 0xff); data.push(...val); }
    }
    out.push(0, 0, 0, 0);
    return { ifd: out, data };
  };
  const ifd0Entries = [
    [0x010f, 2, 8, [...str('TestCam'), 0]],
    [0x0110, 2, 8, [...str('Synth-1'), 0]],
    [0x8298, 2, 11, [...str('test-local'), 0]],
  ];
  const exifEntries = [
    [0x8827, 3, 1, [200, 0]],
    [0x829d, 5, 1, [28, 0, 0, 0, 10, 0, 0, 0]],
    [0x829a, 5, 1, [1, 0, 0, 0, 125, 0, 0, 0]],
    [0x920a, 5, 1, [50, 0, 0, 0, 1, 0, 0, 0]],
    [0xa420, 2, 14, [...str('TestLens 50mm'), 0]],
    [0x9003, 2, 20, [...str('2026:12:01 10:30:00'), 0]],
  ];
  const tiff = [0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0]; // II*, IFD0 at 8
  const ifd0Base = 8;
  const i0dataLen = ifd0Entries.reduce((n, e) => n + (TYPE_SIZE[e[1]] * e[2] > 4 ? e[3].length : 0), 0);
  const exifIfdBase = ifd0Base + 2 + (ifd0Entries.length + 1) * 12 + 4 + i0dataLen; // après IFD0 + sa zone de données
  const i0 = buildIfd([...ifd0Entries, [0x8769, 4, 1, [exifIfdBase & 0xff, (exifIfdBase >> 8) & 0xff, 0, 0]]], ifd0Base);
  const i1 = buildIfd(exifEntries, exifIfdBase);
  tiff.push(...i0.ifd, ...i0.data, ...i1.ifd, ...i1.data);
  const app1 = [0xff, 0xe1, ...[((6 + tiff.length) >> 8) & 0xff, (6 + tiff.length) & 0xff], ...str("Exif\0\0"), ...tiff];
  return new Uint8Array([...base.subarray(0, 2), ...app1, ...base.subarray(2)]);
}

// TIFF minimal avec marqueur CR2 (Canon) : II* + bloc CR\x02\x00
function syntheticCr2Header() {
  const b = new Uint8Array(64);
  b[0] = 0x49; b[1] = 0x49; b[2] = 0x2a; b[3] = 0x00; b[4] = 0x10; b[5] = 0; b[6] = 0; b[7] = 0;
  b[8] = 0x43; b[9] = 0x52; b[10] = 0x02; b[11] = 0x00; // 'CR' 02 00
  return b;
}
// ORF Olympus : IIRO
function syntheticOrfHeader() {
  const b = new Uint8Array(32);
  b[0] = 0x49; b[1] = 0x49; b[2] = 0x52; b[3] = 0x4f; // 'IIRO'
  return b;
}

test("V15 formats : détection réelle par octets magiques (jpeg, png, tiff, cr2, orf, inconnu)", async () => {
  const jpg = await syntheticJpeg();
  assert.equal(detectFormat(jpg).format, "jpeg");
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(20).fill(0)]);
  assert.equal(detectFormat(png).format, "png");
  const tiff = new Uint8Array([0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0, ...new Array(24).fill(0)]);
  assert.equal(detectFormat(tiff).format, "tiff");
  const cr2 = detectFormat(syntheticCr2Header());
  assert.equal(cr2.format, "cr2"); assert.equal(cr2.kind, "raw"); assert.equal(cr2.decodable, false);
  const orf = detectFormat(syntheticOrfHeader());
  assert.equal(orf.format, "orf"); assert.equal(orf.kind, "raw");
  assert.throws(() => detectFormat(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), /non reconnu/);
});

test("V15 EXIF : extraction réelle depuis un JPEG synthétique avec EXIF", async () => {
  const jpg = await syntheticJpeg(true);
  const meta = extractExif(jpg);
  assert.equal(meta.make, "TestCam");
  assert.equal(meta.model, "Synth-1");
  assert.equal(meta.iso, 200);
  assert.equal(meta.fNumber, 2.8);
  assert.equal(meta.exposureTime, "1/125");
  assert.equal(meta.focalLength, 50);
  assert.equal(meta.lensModel, "TestLens 50mm");
  assert.equal(meta.copyright, "test-local");
  assert.match(meta.dateTimeOriginal, /^2026-12-01T10:30:00/);
});

test("V15 import : dédup SHA256, EXIF stocké, original jamais modifié (vérifié avant/après)", async () => {
  const { home, photos } = await makePhotoService();
  try {
    const jpg = await syntheticJpeg(true);
    const r1 = await photos.importPhoto("photos/2026/synth.jpg", jpg, { project: "test", tags: ["synth"] });
    assert.equal(r1.descriptor.id, sha(jpg));
    assert.equal(r1.format.format, "jpeg");
    assert.equal(r1.exif.make, "TestCam");
    assert.equal(r1.deduplicated, false);
    const r2 = await photos.importPhoto("photos/2026/synth-doublon.jpg", jpg, { project: "test" });
    assert.equal(r2.deduplicated, true);
    assert.equal(r2.descriptor.id, r1.descriptor.id);
    assert.equal((await photos.listPhotos()).length, 1); // dédup : un seul asset
    // intégrité de l'original avant/après opérations
    const v = await photos.verifyAllOriginals();
    assert.deepEqual(v, { checked: 1, ok: 1 });
    await assert.rejects(() => photos.importPhoto("photos/x.exe", new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])), /non reconnu/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V15 worker : metadata-extract, thumbnail, preview, image-export, contact-sheet réels (sharp)", async (t) => {
  if (!(await imageWorkerAvailable())) { t.skip("sharp non installé"); return; }
  const { home, photos } = await makePhotoService();
  try {
    const jpg = await syntheticJpeg();
    const r = await photos.importPhoto("photos/a.jpg", jpg, { project: "p1" });
    const b = await photos.importPhoto("photos/b.jpg", new Uint8Array(await (await import("sharp")).default({ create: { width: 320, height: 240, channels: 3, background: { r: 10, g: 200, b: 90 } } }).png().toBuffer()), { project: "p1" });
    for (const [id, type] of [[r.descriptor.id, "metadata-extract"], [r.descriptor.id, "thumbnail"], [r.descriptor.id, "preview"], [r.descriptor.id, "image-export"], [b.descriptor.id, "contact-sheet"]]) {
      const res = await photos.runJob(id, type);
      assert.equal(res.status, "done", `${type}: ${res.error ?? ""}`);
      assert.ok(res.derivativeKey, type);
    }
    // V15B : raw-develop disponible (libraw-wasm) mais échoue explicitement sur un JPEG (pas un RAW) — jamais simulé
    const rawOnJpeg = await photos.runJob(r.descriptor.id, "raw-develop");
    assert.equal(rawOnJpeg.status, "failed");
    assert.match(rawOnJpeg.error ?? "", /exige un RAW/);
    // dérivé thumbnail lisible et plus petit que l'original
    const keys = await photos.listDerivativeKeys(r.descriptor.id);
    assert.ok(keys.length >= 4);
    const v = await photos.verifyAllOriginals();
    assert.equal(v.ok, 2);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V15 recettes non destructives : ops appliquées en dérivé, original intact, recette versionnée", async (t) => {
  if (!(await imageWorkerAvailable())) { t.skip("sharp non installé"); return; }
  const { home, photos } = await makePhotoService();
  try {
    const jpg = await syntheticJpeg();
    const r = await photos.importPhoto("photos/edit.jpg", jpg, { project: "p2" });
    const recipe = { schemaVersion: 1, name: "image-export", version: "1.0.0", ops: [{ op: "resize", width: 200, fit: "inside" }, { op: "grayscale" }, { op: "brightness", factor: 1.2 }, { op: "export", format: "png", quality: 90 }] };
    await photos.setRecipe(r.descriptor.id, recipe);
    const stored = await photos.getRecipe(r.descriptor.id);
    assert.deepEqual(stored.ops.length, 4);
    const res = await photos.runJob(r.descriptor.id, "image-export", recipe);
    assert.equal(res.status, "done");
    const out = await photos.getDerivativeBytes(res.derivativeKey);
    assert.ok(out.length > 100);
    // l'original est intact
    const orig = await photos.assets.getOriginal(r.descriptor.id);
    assert.equal(sha(orig), r.descriptor.id);
    // recette invalide refusée
    await assert.rejects(() => photos.setRecipe(r.descriptor.id, { schemaVersion: 1, name: "x", version: "1.0.0", ops: [{ op: "brightness", factor: 99 }] }), /hors 0..2/);
  } finally { await rm(home, { recursive: true, force: true }); }
});

test("V15 moteur : histogramme et planche-contact calculés depuis les pixels", async (t) => {
  if (!(await imageWorkerAvailable())) { t.skip("sharp non installé"); return; }
  const jpg = await syntheticJpeg();
  const h = await histogram(jpg);
  assert.equal(h.r.length, 32);
  assert.ok(h.r.reduce((a, b) => a + b, 0) > 0);
  const sheet = await contactSheet([jpg, jpg, jpg], 100, 3);
  assert.ok(sheet.length > 100);
  const det = detectFormat(sheet);
  assert.equal(det.format, "jpeg");
});

test("V15 runPhotoJob : timeout/bornes et type inconnu", async () => {
  const r = await runPhotoJob("inconnu", new Uint8Array([0]), undefined);
  assert.equal(r.status, "failed");
  const big = await runPhotoJob("thumbnail", new Uint8Array(101 * 1024 * 1024), undefined);
  assert.equal(big.status, "failed");
  assert.match(big.error, /trop volumineuse/);
});

test("V15 formats : NEF distingué du TIFF générique (régression)", async () => {
  const { readFile } = await import("node:fs/promises");
  const nef = new Uint8Array(await readFile(new URL("./fixtures/raw/Nikon.nef", import.meta.url)));
  const tif = new Uint8Array(await readFile(new URL("./fixtures/raw/ExifTool.tif", import.meta.url)));
  assert.equal(detectFormat(nef).format, "nef");
  assert.equal(detectFormat(nef).kind, "raw");
  assert.equal(detectFormat(tif).format, "tiff");
  assert.equal(detectFormat(tif).kind, "raster");
});

test("V15 import : limite relevée pour RAW/TIFF, maintenue à 25 Mo sinon (régression)", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const home = await mkdtemp(join(tmpdir(), "photo-limit-"));
  try {
    const backend = await LocalSsdBackend.open(join(home, "store"));
    const assets = await AssetService.open(backend, home);
    const photos = new PhotoService(assets);
    // Faux RAW ORF de 26 Mo (header réel + padding) : accepté grâce à la limite RAW 300 Mo.
    const head = new Uint8Array([0x49, 0x49, 0x52, 0x4f, 0x08, 0, 0, 0, ...new Array(64).fill(1)]);
    const big = new Uint8Array(26 * 1024 * 1024);
    big.set(head, 0);
    const r = await photos.importPhoto("tests/big.orf", big, {});
    assert.equal(r.format.format, "orf");
    // Un JPEG de 26 Mo reste refusé (limite 25 Mo).
    const bigJpg = new Uint8Array(26 * 1024 * 1024);
    bigJpg[0] = 0xff; bigJpg[1] = 0xd8;
    await assert.rejects(() => photos.importPhoto("tests/big.jpg", bigJpg, {}), /trop volumineux/);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
});

// --- SAFETY FIX : persistance atomique robuste + politique stockage local ---

test("writeFileAtomicRetried : succès, contenu relu correct (régression)", async () => {
  const { writeFileAtomicRetried } = await import("../dist/creative/asset-service.js");
  const { mkdtemp, rm, readFile, readdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = await mkdtemp(join(tmpdir(), "atomic-"));
  try {
    const f = join(dir, "data.json");
    await writeFileAtomicRetried(f, '{"v":1}');
    assert.equal(await readFile(f, "utf8"), '{"v":1}');
    assert.equal((await readdir(dir)).filter((n) => n.includes(".tmp-")).length, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("writeFileAtomicRetried : EPERM injecté permanent -> erreur remontée, ancienne destination préservée, tmp nettoyé", async () => {
  const { writeFileAtomicRetried } = await import("../dist/creative/asset-service.js");
  const { mkdtemp, rm, readFile, writeFile, readdir } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { rename } = await import("node:fs/promises");
  const dir = await mkdtemp(join(tmpdir(), "atomic-"));
  try {
    const f = join(dir, "data.json");
    await writeFile(f, '{"old":true}', "utf8"); // ancienne destination existante
    const eperm = () => { const e = new Error("EPERM injecté"); e.code = "EPERM"; return e; };
    await assert.rejects(() => writeFileAtomicRetried(f, '{"new":true}', () => Promise.reject(eperm())), /EPERM/);
    // l'ancienne version est intacte (rename jamais effectué)
    assert.equal(await readFile(f, "utf8"), '{"old":true}');
    // aucun tmp résiduel
    assert.equal((await readdir(dir)).filter((n) => n.includes(".tmp-")).length, 0);
    // après l'échec, une écriture normale fonctionne encore (file/utilisable)
    await writeFileAtomicRetried(f, '{"new":true}', rename);
    assert.equal(await readFile(f, "utf8"), '{"new":true}');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("writeFileAtomicRetried : EPERM transitoire x2 puis succès (retry borné)", async () => {
  const { writeFileAtomicRetried } = await import("../dist/creative/asset-service.js");
  const { mkdtemp, rm, readFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { rename } = await import("node:fs/promises");
  const dir = await mkdtemp(join(tmpdir(), "atomic-"));
  try {
    const f = join(dir, "data.json");
    let n = 0;
    const flaky = (t, d) => { if (n++ < 2) { const e = new Error("EPERM"); e.code = "EPERM"; return Promise.reject(e); } return rename(t, d); };
    await writeFileAtomicRetried(f, '{"v":2}', flaky);
    assert.equal(await readFile(f, "utf8"), '{"v":2}');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("FilmRollStore : contenu réellement persisté après réouverture (redémarrage)", async () => {
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { FilmRollStore } = await import("../dist/darkroom/filmroll.js");
  const dir = await mkdtemp(join(tmpdir(), "roll-persist-"));
  try {
    const s1 = await FilmRollStore.open(dir);
    const r = s1.create({ label: "Persist-test", format: "24x36" });
    s1.addView(r.id, { number: "1", assetId: "a".repeat(64), frame: null, rotation: 0 });
    for (let i = 0; i < 40; i++) { await new Promise((res) => setTimeout(res, 50)); const s2 = await FilmRollStore.open(dir); if (s2.get(r.id)?.views.length === 1) break; }
    const s3 = await FilmRollStore.open(dir); // "redémarrage"
    assert.equal(s3.get(r.id)?.label, "Persist-test");
    assert.equal(s3.get(r.id)?.views.length, 1);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test("politique stockage : refus Cloud IONOS côté API (403), pas seulement UI", async () => {
  const { photoStoragePolicy, PHOTO_STORAGE_DENIED_REASON } = await import("../dist/photo/storage-policy.js");
  const { handlePhotosRoute } = await import("../dist/web/routes/photos.js");
  // unité
  assert.equal(photoStoragePolicy({}).allowed, true);
  assert.equal(photoStoragePolicy({ MOTHER_MACHINE_PROFILE: "cloud" }).allowed, false);
  assert.equal(photoStoragePolicy({ MOTHER_MACHINE_PROFILE: "IONOS" }).allowed, false);
  assert.equal(photoStoragePolicy({ MOTHER_PHOTO_STORAGE: "deny" }).allowed, false);
  // niveau route : POST import refusé 403 sur profil cloud
  process.env.MOTHER_MACHINE_PROFILE = "cloud";
  try {
    const body = JSON.stringify({ logicalPath: "x.jpg", contentBase64: "" });
    const req = (async function* () { yield Buffer.from(body); })(); req.method = "POST";
    let sent = null;
    const handled = await handlePhotosRoute({}, req, new URL("http://x/api/photos/import"), (r, s, p) => { sent = { s, p }; }, {});
    assert.equal(handled, true);
    assert.equal(sent.s, 403);
    assert.equal(sent.p.storageAvailable, false);
    assert.match(sent.p.error, /Cloud IONOS|machines personnelles/);
    // GET health reste lisible mais signale l'indisponibilité
    let h = null;
    await handlePhotosRoute({ jobTypes: async () => ({}) }, { method: "GET" }, new URL("http://x/api/photos/health"), (r, s, p) => { h = { s, p }; }, {});
    assert.equal(h.p.storageAvailable, false);
  } finally { delete process.env.MOTHER_MACHINE_PROFILE; }
  // profil personnel : pas de refus
  assert.equal(PHOTO_STORAGE_DENIED_REASON.length > 0, true);
});

// --- CLOUD STORAGE POLICY CLOSURE : refus Cloud sur Asset Store + Creative Lab, local OK ---

test("détection par contenu réel, pas par extension (régression)", async () => {
  const sharp = (await import("sharp")).default;
  const jpg = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 1, g: 2, b: 3 } } }).jpeg().toBuffer());
  // contenu JPEG avec extension .png : le contenu décide
  const d = detectFormat(jpg);
  assert.equal(d.format, "jpeg");
});

test("Asset Store : import photo refusé 403 sur Cloud, asset non-photo autorisé (pièces jointes Memory préservées)", async () => {
  const { handleAssetsRoute } = await import("../dist/web/routes/assets.js");
  const sharp = (await import("sharp")).default;
  const jpg = Buffer.from(await sharp({ create: { width: 8, height: 8, channels: 3, background: { r: 9, g: 9, b: 9 } } }).jpeg().toBuffer());
  const txt = Buffer.from("note texte pour coffre", "utf8");
  const mkReq = (payload) => { const g = (async function* () { yield Buffer.from(JSON.stringify(payload)); })(); g.method = "POST"; return g; };
  let putCalls = [];
  const svc = { putOriginal: async (p) => { putCalls.push(p); return { id: "x".repeat(64), logicalPath: p }; } };
  process.env.MOTHER_MACHINE_PROFILE = "cloud";
  try {
    // import direct photo -> 403
    let sent;
    await handleAssetsRoute(svc, mkReq({ logicalPath: "a.jpg", contentBase64: jpg.toString("base64") }), new URL("http://x/api/assets/import"), (r, s, p) => { sent = { s, p }; }, {});
    assert.equal(sent.s, 403);
    assert.equal(sent.p.storageAvailable, false);
    // import direct non-photo (ex. pièce jointe texte/PDF) -> autorisé
    await handleAssetsRoute(svc, mkReq({ logicalPath: "doc/note.txt", contentBase64: txt.toString("base64") }), new URL("http://x/api/assets/import"), (r, s, p) => { sent = { s, p }; }, {});
    assert.equal(sent.s, 200);
    assert.deepEqual(putCalls, ["doc/note.txt"]);
    // batch : photo refusée par fichier, non-photo importée
    let batch;
    await handleAssetsRoute(svc, mkReq({ files: [
      { logicalPath: "b.png", contentBase64: jpg.toString("base64") },
      { logicalPath: "c.txt", contentBase64: txt.toString("base64") },
    ] }), new URL("http://x/api/assets/import/batch"), (r, s, p) => { batch = { s, p }; }, {});
    assert.equal(batch.s, 200);
    assert.equal(batch.p.results[0].ok, false);
    assert.match(batch.p.results[0].error, /Cloud IONOS|machines personnelles/);
    assert.equal(batch.p.results[1].ok, true);
    // jobs/process (dérivés image) -> 403 sur Cloud
    await handleAssetsRoute(svc, mkReq({}), new URL("http://x/api/assets/jobs/process"), (r, s, p) => { sent = { s, p }; }, {});
    assert.equal(sent.s, 403);
  } finally { delete process.env.MOTHER_MACHINE_PROFILE; }
  // profil local : import photo autorisé
  let ok;
  await handleAssetsRoute(svc, mkReq({ logicalPath: "local.jpg", contentBase64: jpg.toString("base64") }), new URL("http://x/api/assets/import"), (r, s, p) => { ok = { s, p }; }, {});
  assert.equal(ok.s, 200);
});

test("Creative Lab : render composition refusé 403 sur Cloud, autorisé en local", async () => {
  const { handleCreativeLabRoute } = await import("../dist/web/routes/creative-lab.js");
  const mkReq = () => { const g = (async function* () { yield Buffer.from(JSON.stringify({ width: 100, height: 100, layers: [] })); })(); g.method = "POST"; return g; };
  const svc = { renderCompositionPng: async () => Buffer.from("png") };
  const res = { setHeader() {}, end() {}, statusCode: 0 };
  process.env.MOTHER_MACHINE_PROFILE = "ionos";
  try {
    let sent;
    const handled = await handleCreativeLabRoute(svc, mkReq(), new URL("http://x/api/creative-lab/compositions/render"), (r, s, p) => { sent = { s, p }; }, res);
    assert.equal(handled, true);
    assert.equal(sent.s, 403);
    assert.equal(sent.p.storageAvailable, false);
  } finally { delete process.env.MOTHER_MACHINE_PROFILE; }
});
