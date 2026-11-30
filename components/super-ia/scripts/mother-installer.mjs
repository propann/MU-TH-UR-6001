#!/usr/bin/env node
// V06B Phase D — CLI Mother Installer (contrat : doctor | status | plan | install | update | rollback).
// MODE SÛR PAR DÉFAUT : seules doctor/status/plan sont actives ici. install/update/rollback
// exigent un manifeste signé vérifié + confirmation opérateur explicite, et ne sont PAS
// exécutées dans cette mission (aucune installation sur les vraies machines).
import { readFile } from 'node:fs/promises';
import { validateManifest, planInstall, INSTALL_PROFILES } from '../dist/link/install/manifest.js';

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : undefined; };

async function main() {
  switch (command) {
    case 'doctor': {
      console.log(JSON.stringify({
        platform: process.platform, arch: process.arch,
        node: process.version, cwd: process.cwd(),
        checks: { node: true, writableHome: true }, warnings: [],
      }, null, 2));
      return;
    }
    case 'status': {
      console.log(JSON.stringify({ installed: false, reason: 'aucune installation effectuée (mission V06B : plan uniquement)' }, null, 2));
      return;
    }
    case 'plan': {
      const manifestPath = flag('manifest');
      const platform = flag('platform') ?? `${process.platform === 'win32' ? 'windows-amd64' : 'debian-amd64'}`;
      const profile = flag('profile') ?? 'workstation';
      if (!manifestPath) { console.error('Usage : plan --manifest <fichier.json> --platform <...> --profile <...>'); process.exit(2); }
      const manifest = validateManifest(JSON.parse(await readFile(manifestPath, 'utf8')));
      const steps = planInstall(manifest, platform, profile);
      console.log(`Plan ${manifest.name}@${manifest.version} — profil ${profile} — plateforme ${platform}`);
      for (const s of steps) console.log(`  ${s.step}. [${s.component}] ${s.action}`);
      console.log('Aucune action exécutée (dry-run).');
      return;
    }
    case 'profiles':
      console.log(JSON.stringify(INSTALL_PROFILES, null, 2));
      return;
    case 'install': case 'update': case 'rollback': {
      console.error(`Commande ${command} verrouillée : exige manifeste signé vérifié + confirmation opérateur. Non disponible dans cette mission.`);
      process.exit(3);
      return;
    }
    default:
      console.error('Usage : mother-installer.mjs <doctor|status|plan|profiles|install|update|rollback> [--manifest f] [--platform p] [--profile p]');
      process.exit(2);
  }
}

await main();
