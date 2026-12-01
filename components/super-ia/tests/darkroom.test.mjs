// V16 — Mother Darkroom : tests du moteur (pellicules, négatifs, cadres, exports, intégrité).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { FilmRollStore, defaultRecipe } from '../dist/darkroom/filmroll.js';
import { applyNegativeRecipe, cropRotate, detectFrames, getSharp, luminanceHistogram, sampleRegion } from '../dist/darkroom/negative.js';
import { DarkroomService } from '../dist/darkroom/service.js';
import { AssetService } from '../dist/creative/asset-service.js';
import { LocalSsdBackend } from '../dist/creative/backends/local-ssd.js';
import { PhotoService } from '../dist/photo/service.js';

const makePng = async (w, h, rgb) => {
  const sharp = await getSharp();
  const data = Buffer.alloc(w * h * 3);
  for (let i = 0; i < w * h; i++) { data[i * 3] = rgb[0]; data[i * 3 + 1] = rgb[1]; data[i * 3 + 2] = rgb[2]; }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
};

test('FilmRollStore : CRUD pellicule + vues, persistance JSON', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'darkroom-store-'));
  const store = await FilmRollStore.open(dir);
  const roll = store.create({ label: 'HP5+ test', emulsion: 'HP5+', iso: 400, format: '24x36', developer: 'DD-X', devTimeMin: 8, devTempC: 20 });
  assert.equal(roll.format, '24x36');
  const v = store.addView(roll.id, { number: '1', assetId: 'a'.repeat(64), frame: null, rotation: 0 });
  assert.equal(v.index, 0);
  assert.equal(v.recipe.invert, true);
  store.updateView(roll.id, v.id, { rotation: 90 });
  assert.equal(store.get(roll.id).views[0].rotation, 90);
  // persistance : réouverture (attente de l'écriture asynchrone sérialisée)
  let store2;
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 50));
    store2 = await FilmRollStore.open(dir);
    if (store2.get(roll.id)) break;
  }
  assert.ok(store2.get(roll.id));
  assert.equal(store2.get(roll.id).views.length, 1);
  assert.ok(store2.remove(roll.id));
});

test('inversion N&B : pixel blanc -> noir et inverse, recette non destructive', async () => {
  const white = await makePng(16, 16, [255, 255, 255]);
  const r = defaultRecipe(true);
  const out = await applyNegativeRecipe(white, r);
  const sharp = await getSharp();
  const { data, info } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[0] < 10, `inversion attendue, reçu ${data[0]}`);
  // l'original n'est pas modifié (Buffer immutable côté appelant)
  assert.equal((await sharp(white).raw().toBuffer({ resolveWithObject: true })).data[0], 255);
});

test('points noir/blanc : étirement de niveaux', async () => {
  const gray = await makePng(16, 16, [128, 128, 128]);
  const sharp = await getSharp();
  const out = await applyNegativeRecipe(gray, { ...defaultRecipe(true), invert: false, blackPoint: 40, whitePoint: 60 });
  const { data } = await sharp(out).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[0] > 250, `128 mappé vers blanc, reçu ${data[0]}`);
});

test('détection de cadres sur bande synthétique (3 cadres clairs séparés)', async () => {
  const sharp = await getSharp();
  const w = 600, h = 100;
  const data = Buffer.alloc(w * h * 3, 20); // fond sombre
  for (const x0 of [30, 230, 430]) for (let x = x0; x < x0 + 140 && x < w; x++) for (let y = 0; y < h; y++) { const i = (y * w + x) * 3; data[i] = 220; data[i + 1] = 220; data[i + 2] = 220; }
  const strip = await sharp(data, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  const frames = await detectFrames(strip, {});
  assert.ok(frames.length >= 2 && frames.length <= 4, `2..4 cadres attendus, reçu ${frames.length}`);
  for (const f of frames) { assert.ok(f.x >= 0 && f.w > 0.05 && f.w < 1); }
});

test('recadrage relatif + rotation', async () => {
  const img = await makePng(100, 50, [200, 10, 10]);
  const out = await cropRotate(img, { x: 0.5, y: 0, w: 0.5, h: 1 }, 90);
  const sharp = await getSharp();
  const meta = await sharp(out).metadata();
  assert.equal(meta.width, 50); // 50x50 après rotation 90 d'une zone 50x50
  assert.equal(meta.height, 50);
});

test('histogramme + échantillonnage de région', async () => {
  const img = await makePng(32, 32, [10, 200, 60]);
  const hist = await luminanceHistogram(img);
  assert.equal(hist.length, 32);
  assert.ok(hist.reduce((a, b) => a + b, 0) > 0);
  const s = await sampleRegion(img, { x: 0, y: 0, w: 1, h: 1 });
  assert.ok(Math.abs(s.g - 200) < 2 && s.r < 15, `échantillon ${JSON.stringify(s)}`);
});

test('DarkroomService : import scan -> vue + cadres, rendu, exports, original intact', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'darkroom-svc-'));
  const backend = await LocalSsdBackend.open(join(dir, 'assets'));
  const assets = await AssetService.open(backend, dir);
  const photos = new PhotoService(assets);
  const svc = await DarkroomService.open(dir, photos);
  const roll = svc.createRoll({ label: 'Test roll', format: '18x24' });
  // scan synthétique : bande avec 2 cadres (simule demi-format)
  const sharp = await getSharp();
  const w = 400, h = 120;
  const data = Buffer.alloc(w * h * 3, 30);
  for (const x0 of [20, 210]) for (let x = x0; x < x0 + 160 && x < w; x++) for (let y = 10; y < 110; y++) { const i = (y * w + x) * 3; data[i] = 200; data[i + 1] = 200; data[i + 2] = 200; }
  const scan = await sharp(data, { raw: { width: w, height: h, channels: 3 } }).jpeg().toBuffer();
  const shaBefore = createHash('sha256').update(scan).digest('hex');
  const imp = await svc.importScan(roll.id, 'darkroom/test/strip.jpg', new Uint8Array(scan), { grayscale: true });
  assert.ok(imp.view.id);
  assert.ok(imp.frames.length >= 1, `cadres détectés: ${imp.frames.length}`);
  // rendu
  const rendered = await svc.renderView(roll.id, imp.view.id);
  assert.ok(rendered.buffer.length > 100);
  assert.equal(rendered.histogram.length, 32);
  // exports
  const jpg = await svc.exportView(roll.id, imp.view.id, 'jpeg');
  assert.equal(jpg.mime, 'image/jpeg');
  const png = await svc.exportView(roll.id, imp.view.id, 'png');
  assert.equal(png.mime, 'image/png');
  const tif = await svc.exportView(roll.id, imp.view.id, 'tiff');
  assert.equal(tif.mime, 'image/tiff');
  assert.equal(new TextDecoder().decode(tif.bytes.slice(0, 2)), 'II'); // little-endian TIFF
  // planche-contact
  const sheet = await svc.contactSheet(roll.id);
  assert.ok(sheet.bytes.length > 500);
  // original intact
  const orig = await photos.getOriginalBytes(imp.view.assetId);
  assert.equal(createHash('sha256').update(Buffer.from(orig)).digest('hex'), shaBefore);
  assert.equal(svc.health().rolls, 1);
});
