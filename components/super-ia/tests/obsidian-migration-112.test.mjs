import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { installBridge } from '../scripts/installer-panneau-obsidian.mjs';

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), 'bridge-112-'));
  const vault = join(root, 'vault');
  const plugin = join(vault, '.obsidian/plugins/superia-bridge');
  await mkdir(plugin, { recursive: true });
  for (const name of ['main.js', 'styles.css']) {
    await cp(new URL('../integrations/obsidian/superia-bridge/' + name, import.meta.url), join(plugin, name));
  }
  await cp(new URL('./fixtures/superia-bridge-1.12.0-manifest.json', import.meta.url), join(plugin, 'manifest.json'));
  await writeFile(join(plugin, 'data.json'), '{"endpoint":"http://192.168.2.132:8765/ia/","voiceEnabled":true}');
  return { root, vault, plugin, backups: join(root, 'backups') };
}

test('manifeste 1.12.0 inspecté : migration sauvegardée et préférences conservées', async () => {
  const f = await fixture();
  try {
    const previous = await readFile(join(f.plugin, 'manifest.json'));
    const preferences = await readFile(join(f.plugin, 'data.json'));
    const result = await installBridge(f.vault, f.backups);
    assert.equal(result.changed, true);
    assert.deepEqual(await readFile(join(result.backup, 'manifest.json')), previous);
    assert.deepEqual(await readFile(join(f.plugin, 'data.json')), preferences);
    assert.equal(JSON.parse(await readFile(join(f.plugin, 'manifest.json'), 'utf8')).version, '1.16.0');
    assert.equal((await installBridge(f.vault, f.backups)).changed, false);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});

test('autre modification sur un manifeste 1.12.0 : refus avant remplacement', async () => {
  const f = await fixture();
  try {
    const main = await readFile(join(f.plugin, 'main.js'));
    const manifest = JSON.parse(await readFile(join(f.plugin, 'manifest.json'), 'utf8'));
    manifest.author = 'Personnalisation utilisateur';
    const modified = JSON.stringify(manifest);
    await writeFile(join(f.plugin, 'manifest.json'), modified);
    await assert.rejects(installBridge(f.vault, f.backups), /Conflit/);
    assert.deepEqual(await readFile(join(f.plugin, 'main.js')), main);
    assert.equal(await readFile(join(f.plugin, 'manifest.json'), 'utf8'), modified);
  } finally { await rm(f.root, { recursive: true, force: true }); }
});
