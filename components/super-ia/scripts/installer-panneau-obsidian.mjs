#!/usr/bin/env node
import { mkdir, lstat, readFile, writeFile, rename, rm } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = join(projectRoot, 'integrations', 'obsidian', 'superia-bridge');
const files = ['main.js', 'styles.css', 'manifest.json'];
// Empreintes des versions précédentes inspectées dans le coffre : toute divergence demande une revue.
const originalHashes = {
  'main.js': ['73797c6d0a0bba58553644227764a0b1492a295f350f26222b4f9a861af7c2cd', '73bcaf9a39de9c33550044ea904d930ebaf8e64fdf8ef44c57fb52b9a7cfd11e', '610b068264f0fb32fe49d44c1380da522693a69c19e7e4b6648affe412323ed9', 'a09931fd086961e63f4942fb44c20a302f869cb4287c0e8c7cb313d86ebda790', '2a9cf2ccf408968c1b724e29ca8a53a3d168dcb4b5549f0fe68715fbb62d37bc', 'fc14627f73ed0400f07fb06f67f1f508ec48299b8f3f248e90b223a981d3c24e', '6c066690cdc9f47f34ad34c337a18eaa1004082b1cf5d443cfed4759921c6e53', '643f53af187a124a7b641785a20f477d74cfed833823b9ad0f98805fe09967f7', '6722835627dee34be68e28750a326402b68c8f26aded4ee2335bf24ac6922d72', '1d5bdfdbaf0541acc2de185f006a5d9da4b8f3c93caba2685fc34aa799d003e4', '5786b12d0ff7d404fc5dce327560219d5b311bd0471558670d4be3241cbee2ef', 'f9a03eba0b0d4415c6c1d60dfaf3da218195a2c9f162c4dc5cfac983951ecc0a', '808390f19fb4355584dd12532f7bdc0d4b6c1d2dd3b20cbc9acad2f973311add', '93819436cb7923f3b75c0d3f0892995b43d1b2f5b10f546e35405e5fbeec9b58', '853d39bad0af87a7ed3d5359cb081091e074551a3579e1d755487cfda8eb41dd', '07f37b42e19a500d20c8e7226058f284ca9dd7479ab173da3b7fdc17f71b6bf2', '1075c5c1726acace4c370c46bc78f4364d524eb75485b1ba1aa8c6142464f6ca', '4e5e8e8941d0b09f09cb5f6233ee8a480a6fd32a4f10226165e75ff842cabe90', '2bf9701f0dc525c3cb2cfa5493318f9d43aafdceca187e5043e37ffcfcb1314c', '30c8bfdb641c541c01df281576fba030362944c9fe52118e3b300e2755a8f1d2', '9be44041d44dcef3069baa6018b3f9eefab176c493ae59d7bc8f9c5802e15757', 'a1441501a00c95a4bd8d5c3578aacf7c5ec63d6736f2b7b4d69661e6a6036cd3'],
  'styles.css': ['7d0936d629ec5c5cb7f135b5522a00a50d36777ddef8845b2f0758e85e07d987', '9ed3105cf21bf003cf38691d3f4920a85655ed843b39439acd06308ead79af5b', 'c583b167909baa895d8cc4131a7bf3f17c2e9b3aa0e4c053c14ca446472bec6f', 'f7d29cc9c5d97a4eaab3292ecc0cf57ad1435b165657dc2f211685ca353a9978', '616c174a613be04ba175fd7264b9b294b12154baed555b1ea928976ad3e7f1fd', 'ca5f915ceacfb522e2890618d68085bb17faa0f3a054df29dbb067c06f39417c', '761ca4ae128d6a9b515a33ec8046126ea7d9ba80293d9a28a897fd017c0dd653', '761ca4ae128d6a9b515a33ec8046126ea7d9ba80293d9a28a897fd017c0dd653', '761ca4ae128d6a9b515a33ec8046126ea7d9ba80293d9a28a897fd017c0dd653', '761ca4ae128d6a9b515a33ec8046126ea7d9ba80293d9a28a897fd017c0dd653', '7729e0e44ccd6eea98a716dd532e78c5d1aae317902ca3614e02a85cbf58a897', '16f8aceefa92455c822fb5ae9fd9bdc25f82c6687c1463223e4688909cb7dd23', 'd759d2ae6d8582b94b671a2b24391a962c9505502d518515c3273968dd6a16a0', '9de6161f26df255ddfeeb4ea1be89e5da9184ead5890ef0e5bf59acba1967be9', '3bf51fa5a106fb4ea1bf5491bb4b0f67ee794239a017e0cdf3ecfcfcdf02b5c2'],
  'manifest.json': ['7c16ec3d09d06fbb2080c8175de360fcec09ffc1e47d991355262737acbbb5c7', '92aa9d6c8b935750375fa546faa349ea38e0c058133852350d6ed8e6fa638170', 'e6a3cea7393552b9e8565e936a58e58502bb8c0ea1aa59ab7b4b40f91eaf5b92', '5a056c32b40a1078b577683aee071f012e75aac08f1a00fe43dda1edf39e76c2', 'b9708bce4091370423294e003802a991034a54e7139a88731d184ebd8086e739', '584397401485753f9c16fba63f6cafd0d5f18236eb7ea6f48b557fc4cb738f2d', '195befe666e0458a6bd0f7e24b4c118ac0152996563ad768963850adf152a3ee', '7686054cb5c1efbac232e4160771065fb18fcced80d00a1c520474adb926bc9c', '29bdff3213a35ac0c19759cab63224a4371c653c2b2a9f87f8e31baef27cccc9', 'c7d4fcd5b493215e8854c58b4d194d51d99fdd465c5b0ce636eb65a8865c4b9e', 'adab92ed696a5e9a01f9a149b09f260d359ab72f907aaf5015ee25f8d6ac1960', 'c0146f06a8e3d02b002688d63d216a72a9ee7689acade2dad3d09482da562fe0', 'f93d728223627864a4429fdf5fd507083610795ceee6b55e1542678d6d519a87', '95131cb18693d06b6ac9e8af14ca793c39c550ab03d203597912d5389a13cd93', '74f892d9700e585736cd0c808b94d3ff01675736749efd5c3ea4a3e323a47247', '92700bd168b901bc89c2d1bf832f058a0ec053ca2f8e47cf689358f2ce47cd8e', '9113e5846fce3a6cafa1201149b369837d193ad5f45926ba21f8d0e1d7d1dc8e'],
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export async function installBridge(vault, backupRoot = '/home/azoth/.superia/obsidian-bridge-backups') {
  const target = join(resolve(vault), '.obsidian', 'plugins', 'superia-bridge');
  const revisions = [];
  for (const name of files) {
    const path = join(target, name);
    if (!(await lstat(path)).isFile()) throw new Error(`Fichier ordinaire attendu : ${path}`);
    const previous = await readFile(path), next = await readFile(join(sourceRoot, name));
    if (!originalHashes[name].includes(sha(previous)) && sha(previous) !== sha(next)) {
      throw new Error(`Conflit ou modification non reconnue dans ${name}. Aucun fichier remplacé.`);
    }
    revisions.push({ name, path, previous, next });
  }
  if (revisions.every(file => sha(file.previous) === sha(file.next))) return { changed: false, target };
  const backup = join(backupRoot, new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomUUID());
  await mkdir(backup, { recursive: true, mode: 0o700 });
  for (const file of revisions) await writeFile(join(backup, file.name), file.previous, { mode: 0o600, flag: 'wx' });
  const staged = [];
  try {
    for (const file of revisions) {
      file.temporary = join(target, '.' + file.name + '.' + randomUUID() + '.tmp');
      await writeFile(file.temporary, file.next, { mode: 0o600, flag: 'wx' });
      staged.push(file.temporary);
    }
    for (const file of revisions) {
      if (!(await lstat(file.path)).isFile() || sha(await readFile(file.path)) !== sha(file.previous)) {
        throw new Error(`Modification concurrente dans ${file.name} : arrêt. Ancienne version conservée dans ${backup}.`);
      }
      await rename(file.temporary, file.path);
      if (sha(await readFile(file.path)) !== sha(file.next)) throw new Error(`Vérification échouée pour ${file.name}. Sauvegarde : ${backup}`);
    }
  } finally { for (const path of staged) await rm(path, { force: true }); }
  return { changed: true, target, backup };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const vault = process.argv[2] || '/home/azoth/GoogleDrive/SuperIA-Vault';
  try {
    const result = await installBridge(vault);
    console.log(result.changed ? `Panneau Obsidian mis à jour. Sauvegarde : ${result.backup}` : 'Le panneau Obsidian est déjà à jour.');
    console.log('Laisser Drive synchroniser, puis désactiver et réactiver SuperIA Bridge dans Obsidian.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
