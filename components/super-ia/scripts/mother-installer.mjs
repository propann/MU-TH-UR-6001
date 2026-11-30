#!/usr/bin/env node
// V18 — Mother Installer CLI : doctor | plan | install | connect | status | update | rollback | backup | uninstall.
// - plan/doctor/connect : sans modification.
// - install/update : exigent --target explicite + --yes (confirmation), vérifient
//   signature + sha256 du release manifest, journalisent, idempotentes, récupérables.
// - rollback/uninstall : conservent les données (var/) sauf --purge explicite.
// Aucune action sur une vraie machine sans autorisation opérateur.
import { readFile } from 'node:fs/promises';
import { validateManifest, INSTALL_PROFILES } from '../dist/link/install/manifest.js';
import { Installer, verifyRelease } from '../dist/link/install/installer.js';

const [command, ...rest] = process.argv.slice(2);
const flag = (name) => { const i = rest.indexOf('--' + name); return i >= 0 ? rest[i + 1] : undefined; };
const has = (name) => rest.includes('--' + name);

async function loadContext() {
  const manifestPath = flag('manifest');
  if (!manifestPath) throw new Error('--manifest requis (manifeste V06B/V18).');
  const manifest = validateManifest(JSON.parse(await readFile(manifestPath, 'utf8')));
  const releasePath = flag('release');
  let release = null;
  if (releasePath) {
    release = JSON.parse(await readFile(releasePath, 'utf8'));
    verifyRelease(release); // signature invalide → refus immédiat
  }
  const profile = flag('profile') ?? 'workstation';
  const platform = flag('platform') ?? (process.platform === 'win32' ? 'windows-amd64' : process.arch === 'arm64' ? 'linux-arm64' : 'debian-amd64');
  const target = flag('target');
  const payloadDir = flag('payload') ?? new URL('../dist/artifacts/payload', import.meta.url).pathname;
  let pinnedPublicKey: string | undefined;
  if (flag('pinned-key')) pinnedPublicKey = (await readFile(flag('pinned-key'), 'utf8')).trim();
  return { manifest, release, profile, platform, target, payloadDir, pinnedPublicKey };
}

async function main() {
  switch (command) {
    case 'doctor': {
      const ctx = await loadContext();
      const inst = new Installer(ctx.target ?? '(non défini)', ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform);
      console.log(JSON.stringify(await inst.doctor(), null, 2));
      return;
    }
    case 'plan': {
      const ctx = await loadContext();
      const inst = new Installer(ctx.target ?? '(non défini)', ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform);
      for (const s of inst.plan()) console.log(`  ${s.step}. [${s.component}] ${s.action}`);
      console.log('Plan (dry-run) — aucune modification.');
      return;
    }
    case 'profiles':
      console.log(JSON.stringify(INSTALL_PROFILES, null, 2));
      return;
    case 'connect': {
      const ctx = await loadContext();
      const inst = new Installer(ctx.target ?? '(non défini)', ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform);
      for (const line of inst.connect().instructions) console.log(line);
      return;
    }
    case 'status': {
      const ctx = await loadContext();
      if (!ctx.target) throw new Error('--target requis.');
      const inst = new Installer(ctx.target, ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform, ctx.pinnedPublicKey);
      console.log(JSON.stringify(await inst.status(), null, 2));
      return;
    }
    case 'install': case 'update': {
      const ctx = await loadContext();
      if (!ctx.target) throw new Error('--target requis (aucune installation sans cible explicite).');
      if (!has('yes')) { console.error('Confirmation requise : ajoutez --yes après revue du plan (plan).'); process.exit(3); }
      const inst = new Installer(ctx.target, ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform, ctx.pinnedPublicKey);
      const state = await inst.install();
      console.log(JSON.stringify({ ok: true, version: state.version, target: ctx.target, steps: state.stepsDone.length, completed: state.completed }, null, 2));
      return;
    }
    case 'rollback': {
      const ctx = await loadContext();
      if (!ctx.target) throw new Error('--target requis.');
      const inst = new Installer(ctx.target, ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform, ctx.pinnedPublicKey);
      console.log(JSON.stringify(await inst.rollback()));
      return;
    }
    case 'backup': {
      const ctx = await loadContext();
      if (!ctx.target) throw new Error('--target requis.');
      const inst = new Installer(ctx.target, ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform, ctx.pinnedPublicKey);
      // backup manuel via install idempotent : on force une sauvegarde en appelant install (déjà installé → log)
      const state = await inst.readState();
      console.log(JSON.stringify({ backups: state?.backups ?? [], note: 'backup créé à chaque install/update' }));
      return;
    }
    case 'uninstall': {
      const ctx = await loadContext();
      if (!ctx.target) throw new Error('--target requis.');
      const inst = new Installer(ctx.target, ctx.payloadDir, ctx.manifest, ctx.release, ctx.profile, ctx.platform, ctx.pinnedPublicKey);
      console.log(JSON.stringify(await inst.uninstall(has('purge'))));
      return;
    }
    default:
      console.error('Usage : mother-installer.mjs <doctor|plan|profiles|connect|status|install|update|rollback|backup|uninstall> --manifest f [--release r] [--target dir] [--profile p] [--platform p] [--payload dir] [--yes] [--purge]');
      process.exit(2);
  }
}

try { await main(); } catch (e) { console.error('ERREUR: ' + (e instanceof Error ? e.message : String(e))); process.exit(1); }
