// V17 — Mother Creative Lab : projets, composition, photobook, liaison Sonic, intégrité.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { CreativeProjectStore, hashRecipes } from '../dist/creative-lab/project.js';
import { compositionToSvg, renderComposition, photobookToHtml } from '../dist/creative-lab/composition.js';
import { CreativeLabService } from '../dist/creative-lab/service.js';
import { AssetService } from '../dist/creative/asset-service.js';
import { LocalSsdBackend } from '../dist/creative/backends/local-ssd.js';
import { PhotoService } from '../dist/photo/service.js';
import { getSharp } from '../dist/darkroom/negative.js';

test('CreativeProjectStore : CRUD, anti-doublon, historique, persistance', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clab-'));
  const store = await CreativeProjectStore.open(dir);
  const p = await store.create({ name: 'Expo 2026', kind: 'gallery' });
  assert.equal(p.schemaVersion, 1);
  assert.equal(hashRecipes([]).length, 64);
  const withItem = await store.addItem(p.id, { kind: 'photo', ref: 'a'.repeat(64), label: 'photo 1', folder: '/série A' });
  assert.equal(withItem.items.length, 1);
  // anti-doublon
  const again = await store.addItem(p.id, { kind: 'photo', ref: 'a'.repeat(64), label: 'doublon', folder: '/' });
  assert.equal(again.items.length, 1);
  // historique
  assert.ok(again.history.some((h) => h.action === 'add-item'));
  // persistance
  let p2;
  for (let i = 0; i < 40; i++) { await new Promise((r) => setTimeout(r, 50)); p2 = await store.get(p.id); if (p2?.items.length === 1) break; }
  assert.equal(p2.items[0].folder, '/série A');
  await store.removeItem(p.id, p2.items[0].id);
  const p3 = await store.get(p.id);
  for (let i = 0; i < 40 && p3.items.length !== 0; i++) { await new Promise((r) => setTimeout(r, 50)); }
  assert.equal((await store.get(p.id))?.items.length, 0);
  assert.ok(await store.delete(p.id));
});

test('composition : SVG avec calques triés par z, opacité, visibilité', () => {
  const doc = {
    schemaVersion: 1, id: 'c1', name: 'test', width: 400, height: 300, background: '#fff',
    layers: [
      { id: '1', type: 'shape', name: 'fond', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 1, rotation: 0, z: 0, shape: 'rect', fill: '#eee', stroke: 'none' },
      { id: '2', type: 'text', name: 'titre', visible: true, opacity: 0.5, x: 0.1, y: 0.1, w: 0.5, h: 0.1, rotation: 0, z: 1, text: 'A<b', color: '#000' },
      { id: '3', type: 'image', name: 'img', visible: false, opacity: 1, x: 0, y: 0, w: 1, h: 1, rotation: 0, z: 2, imageDataUri: 'data:image/png;base64,AAAA' },
    ],
    createdAt: '', updatedAt: '',
  };
  const svg = compositionToSvg(doc, () => undefined);
  assert.ok(svg.includes('<svg'));
  assert.ok(svg.indexOf('#eeeeee') < svg.indexOf('<text')); // z croissant : le rect (z=0) avant le texte (z=1)
  assert.ok(!svg.includes('AAAA')); // calque invisible non rendu
  assert.ok(svg.includes('A&lt;b')); // échappement texte
  assert.ok(svg.includes('opacity="0.5"'));
});

test('renderComposition : PNG réel produit depuis un calque image embarqué', async () => {
  const sharp = await getSharp();
  const px = Buffer.alloc(8 * 8 * 3, 200);
  const png = await sharp(px, { raw: { width: 8, height: 8, channels: 3 } }).png().toBuffer();
  const uri = `data:image/png;base64,${png.toString('base64')}`;
  const doc = {
    schemaVersion: 1, id: 'c2', name: 'rendu', width: 64, height: 64, background: '#ffffff',
    layers: [{ id: 'i', type: 'image', name: 'img', visible: true, opacity: 1, x: 0.25, y: 0.25, w: 0.5, h: 0.5, rotation: 0, z: 0, imageDataUri: uri }],
    createdAt: '', updatedAt: '',
  };
  const out = await renderComposition(doc, async () => undefined);
  assert.ok(out.length > 200);
  const meta = await sharp(out).metadata();
  assert.equal(meta.width, 64);
});

test('photobookToHtml : pages, couverture, images et légende', () => {
  const html = photobookToHtml({
    schemaVersion: 1, id: 'b1', title: 'Mon livre', coverText: '2026',
    pages: [{ id: 'p1', layout: 'full', assetIds: ['x'.repeat(64)], caption: 'Légende <b>' }],
    updatedAt: '',
  }, (a) => `/api/assets/${a}/content`);
  assert.ok(html.includes('Mon livre'));
  assert.ok(html.includes('/api/assets/'));
  assert.ok(html.includes('Légende &lt;b&gt;')); // échappé
  assert.ok(html.includes('page-break-after'));
});

test('CreativeLabService : projet + élément + original Asset Store intact', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'clab-svc-'));
  const backend = await LocalSsdBackend.open(join(dir, 'assets'));
  const assets = await AssetService.open(backend, dir);
  const photos = new PhotoService(assets);
  const svc = await CreativeLabService.open(dir, photos);
  const p = await svc.createProject('Test', 'moodboard');
  // importe une vraie photo synthétique
  const sharp = await getSharp();
  const px = Buffer.alloc(32 * 32 * 3); for (let i = 0; i < 32 * 32; i++) { px[i * 3] = 10; px[i * 3 + 1] = 120; px[i * 3 + 2] = 200; }
  const jpg = await sharp(px, { raw: { width: 32, height: 32, channels: 3 } }).jpeg().toBuffer();
  const shaBefore = createHash('sha256').update(jpg).digest('hex');
  const imp = await photos.importPhoto('clab/test.jpg', new Uint8Array(jpg), { project: p.id, tags: ['photo'] });
  await svc.addItem(p.id, { kind: 'photo', ref: imp.descriptor.id, label: 'test.jpg', folder: '/' });
  const withSonic = await svc.setSonic(p.id, { pattern: 's "bd"', seriesAssetIds: [imp.descriptor.id], bpm: 120 });
  assert.equal(withSonic.sonic.seriesAssetIds.length, 1);
  // rendu composition avec l'asset réel
  const doc = {
    schemaVersion: 1, id: 'c3', name: 'r', width: 64, height: 64, background: '#fff',
    layers: [{ id: 'i', type: 'image', name: 'i', visible: true, opacity: 1, x: 0, y: 0, w: 1, h: 1, rotation: 0, z: 0, imageAssetId: imp.descriptor.id }],
    createdAt: '', updatedAt: '',
  };
  const png = await svc.renderCompositionPng(doc);
  assert.ok(png.length > 200);
  // original intact
  const orig = await photos.getOriginalBytes(imp.descriptor.id);
  assert.equal(createHash('sha256').update(Buffer.from(orig)).digest('hex'), shaBefore);
  assert.equal(svc.listProjects().length, 1);
});
