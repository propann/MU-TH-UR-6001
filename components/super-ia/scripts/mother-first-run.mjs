#!/usr/bin/env node
// V18B — Assistant de première configuration (6 étapes).
// Mode par défaut : PLAN (aucune modification). --apply exigé pour exécuter.
// 1. profil  2. emplacement des données  3. coffre documentaire  4. appairage
// 5. vérification des services  6. ouverture de Mother Desktop.
import { readFile } from 'node:fs/promises';

const rest = process.argv.slice(2);
const has = (n) => rest.includes('--' + n);
const flag = (n) => { const i = rest.indexOf('--' + n); return i >= 0 ? rest[i + 1] : undefined; };
const profile = flag('profile') ?? 'workstation';
const dataDir = flag('data-dir') ?? '/opt/mother/' + profile + '/var/lib/mother';
const vault = flag('vault') ?? '';
const apply = has('apply');

const steps = [
  { n: 1, name: 'Choix du profil', value: profile, detail: 'workstation | compute | server | edge | gateway' },
  { n: 2, name: 'Emplacement des données', value: dataDir, detail: 'SUPERIA_HOME — séparé des binaires, jamais effacé par update/rollback/uninstall' },
  { n: 3, name: 'Coffre documentaire', value: vault || dataDir + '/docs (coffre local neuf)', detail: vault ? `montage lecture seule du coffre existant : ${vault}` : 'coffre local neuf ; montage d\'un coffre existant possible ensuite dans Memory' },
  { n: 4, name: 'Appairage', value: 'invitation créée côté serveur (Desktop → System), transmise hors bande, puis approbation', detail: 'identité machine persistée dans ' + dataDir + '/connect (préservée aux mises à jour)' },
  { n: 5, name: 'Vérification des services', value: 'systemctl status mother-core mother-link (ports selon profil)', detail: 'doctor + status de l\'installateur' },
  { n: 6, name: 'Ouverture de Mother Desktop', value: 'http://127.0.0.1:3210/desktop', detail: 'raccourci .desktop (workstation Linux) ou service Windows' },
];

console.log(`Assistant de première configuration Mother — profil ${profile}`);
console.log(apply ? 'MODE APPLY (modifications autorisées)' : 'MODE PLAN (aucune modification ; ajoutez --apply pour exécuter)');
for (const s of steps) console.log(`  ${s.n}. ${s.name} : ${s.value}\n      ${s.detail}`);
if (!apply) {
  console.log('\nCommandes suggérées :');
  console.log(`  SUPERIA_HOME=${dataDir} node lib/core/server.js   # démarre Core (loopback 3210)`);
  console.log(`  node bin/mother-installer.mjs status --manifest etc/mother-os.manifest.json --target /opt/mother/${profile}`);
}
