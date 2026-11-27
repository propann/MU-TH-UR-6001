#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFile, writeFile, realpath, lstat } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const blobHash = text => createHash('sha1').update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest('hex');

export async function applyTheme(directory) {
  const root = await realpath(directory);
  const upstream = JSON.parse(await readFile(join(here, 'upstream.json'), 'utf8'));
  const french = JSON.parse(await readFile(join(here, 'fr.json'), 'utf8'));
  const revisions = [];
  for (const [path, expected] of Object.entries(upstream.files)) {
    const target = join(root, path);
    if (!(await lstat(target)).isFile() || await realpath(target) !== target) throw new Error('Fichier ordinaire attendu : ' + path);
    const previous = await readFile(target, 'utf8');
    // Refus d’une base différente : aucun remplacement approximatif après une mise à jour.
    if (blobHash(previous) !== expected.git_blob) throw new Error('Source FreqUI différente ou déjà modifiée : ' + path);
    let next = previous;
    for (const [english, translated] of Object.entries(french)) {
      // Uniquement les chaînes complètes de présentation, sans traduire les champs API.
      const quoted = "'" + english + "'";
      const singleQuoted = "'" + translated.replaceAll("'", "\\'") + "'";
      next = next.replaceAll(quoted, singleQuoted);
      next = next.replaceAll('="' + english + '"', '="' + translated + '"');
    }
    if (path === 'src/main.ts') next += "\nimport './styles/azoth.css';\ndocument.documentElement.lang = 'fr';\n";
    if (path === 'src/components/AppText.vue') next = next.replace('Freqtrade<span', 'AZOTH · Freqtrade<span');
    if (path === 'src/components/layout/NavBar.vue') next = next.replace('>Login\n', '>Connexion\n');
    if (path === 'src/components/BotList.vue') next = next.replace('>Available bots</h3>', '>Bots disponibles</h3>');
    if (path === 'src/stores/ftbot.ts') next = next.replace('        startWebSocket();', '        // Relais de consultation : actualisation REST native uniquement.');
    if (path === 'src/components/BotLogin.vue') {
      next = next.replace('id="url-input"', 'id="url-input" readonly');
      // Une origine unique évite CORS et interdit d’ajouter une API extérieure au relais.
      next = next.replace('auth.value.url = props.existingAuth.apiUrl;', 'auth.value.url = defaultURL;');
    }
    if (['BotControls.vue', 'TradeActions.vue', 'TradeActionsPopover.vue'].some(name => path.endsWith('/' + name))) {
      next = next.slice(0, next.indexOf('\n<template>')) + '\n<template>\n  <span class="azoth-readonly">Consultation uniquement</span>\n</template>\n';
    }
    revisions.push({ path: target, text: next });
  }
  const stylesheet = join(root, 'src/styles/azoth.css');
  if (await realpath(dirname(stylesheet)) !== dirname(stylesheet)) throw new Error('Dossier de styles ordinaire attendu.');
  try { await lstat(stylesheet); throw new Error('Habillage existant : aucun fichier remplacé.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  // Tous les contrôles sont terminés avant la première écriture, dans un clone de build jetable.
  for (const revision of revisions) await writeFile(revision.path, revision.text);
  await writeFile(stylesheet, await readFile(join(here, 'theme.css')), { flag: 'wx' });
  return { commit: upstream.commit, files: revisions.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw new Error('Usage : node apply.mjs CHEMIN_CLONE_FREQUI');
    console.log(await applyTheme(process.argv[2]));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
