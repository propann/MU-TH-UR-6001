#!/usr/bin/env node
// V18B — distributions Mother complètes par profil et par arch, SANS dépôt Git.
// Chaque paquet embarque : Mother Core (dist compilé), Mother Desktop (build Vite),
// CLI installateur, premier-run, services systemd, entrée .desktop (workstation),
// manifeste + release manifest signé. Layout installable : /opt/mother/<profile>/...
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateReleaseKey, signReleaseWith } from '../dist/link/install/installer.js';

const here = dirname(fileURLToPath(import.meta.url));
const superia = join(here, '..');
const repo = join(superia, '..', '..');
const linkDir = join(repo, 'components', 'mother-link');
const desktopDist = join(superia, 'apps', 'mother-desktop', 'dist');
const out = join(superia, 'distributions');
const version = process.env.MOTHER_VERSION || '2.0.0-local';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

await rm(out, { recursive: true, force: true });

const PROFILES = ['workstation', 'compute', 'server', 'edge', 'gateway'];
const ARCHES = [
  { arch: 'amd64', goos: 'linux', goarch: 'amd64', linkBin: 'mother-link-linux-amd64' },
  { arch: 'arm64', goos: 'linux', goarch: 'arm64', linkBin: 'mother-link-linux-arm64' },
];

const artifacts = [];

for (const { arch, goos, goarch, linkBin } of ARCHES) {
  // binaire agent
  const binDir = join(out, 'bin');
  await mkdir(binDir, { recursive: true });
  const linkBinPath = join(binDir, linkBin);
  run('go', ['build', '-trimpath', '-o', linkBinPath, '.'], { cwd: linkDir, env: { ...process.env, CGO_ENABLED: '0', GOOS: goos, GOARCH: goarch } });

  for (const profile of PROFILES) {
    const root = join(out, `mother-os_${version}_${arch}_${profile}`, 'opt', 'mother', profile);
    await mkdir(join(root, 'bin'), { recursive: true });
    await mkdir(join(root, 'lib'), { recursive: true });
    await mkdir(join(root, 'etc'), { recursive: true });
    await mkdir(join(root, 'share', 'doc', 'mother-os'), { recursive: true });
    await mkdir(join(root, 'share', 'applications'), { recursive: true });

    // Mother Link (tous profils)
    await cp(linkBinPath, join(root, 'bin', 'mother-link'));
    run('chmod', ['0755', join(root, 'bin', 'mother-link')]);
    await cp(join(linkDir, 'deploy', 'mother-link.service'), join(root, 'etc', 'mother-link.service'));

    // Mother Core (dist compilé) + CLI + manifeste + premier run — profils avec Core
    if (['workstation', 'compute', 'server', 'gateway'].includes(profile)) {
      // copie filtrée : jamais les artefacts de build eux-mêmes dans le paquet
      await cp(join(superia, 'dist'), join(root, 'lib', 'dist'), {
        recursive: true,
        filter: (src) => !src.includes(`${join('dist', 'artifacts')}`) && !src.includes(`${join('dist', 'distributions')}`),
      });
      await cp(join(superia, 'package.json'), join(root, 'lib', 'core-package.json'));
      await cp(join(superia, 'server.ts'), join(root, 'lib', 'server.ts'));
      await cp(join(superia, 'scripts', 'mother-installer.mjs'), join(root, 'bin', 'mother-installer.mjs'));
      await cp(join(superia, 'scripts', 'mother-first-run.mjs'), join(root, 'bin', 'mother-first-run.mjs')); run('chmod', ['0755', join(root, 'bin', 'mother-first-run.mjs'), join(root, 'bin', 'mother-installer.mjs')]);
      await cp(join(superia, 'install', 'mother-os.manifest.json'), join(root, 'etc', 'mother-os.manifest.json'));
      // Sonic Studio autonome (V4) — moteur Strudel buildé, servi par Core sur /sonic
      const sonicDist = join(superia, 'integrations', 'sonic-repl', 'dist');
      if (existsSync(join(sonicDist, 'sonic-engine.html'))) {
        await cp(sonicDist, join(root, 'lib', 'integrations', 'sonic-repl', 'dist'), { recursive: true });
      }
      // service Core
      await writeFile(join(root, 'etc', 'mother-core.service'), `[Unit]\nDescription=Mother Core (Super IA local)\nAfter=network-online.target\n[Service]\nType=simple\nExecStart=/usr/bin/node /opt/mother/${profile}/lib/dist/index.js web serve --host 127.0.0.1\nRestart=on-failure\nNoNewPrivileges=true\nPrivateTmp=true\nUMask=0077\n[Install]\nWantedBy=multi-user.target\n`);
    }
    // Mother Desktop (workstation)
    if (profile === 'workstation') {
      await cp(desktopDist, join(root, 'lib', 'apps', 'mother-desktop', 'dist'), { recursive: true });
      await writeFile(join(root, 'share', 'applications', 'mother-desktop.desktop'), `[Desktop Entry]\nName=Mother Desktop\nComment=Cockpit local Mother OS V2\nExec=/usr/bin/node /opt/mother/workstation/lib/core/server.js\nTerminal=true\nType=Application\nCategories=Utility;\n`);
    }
    // doc
    await cp(join(linkDir, 'README.md'), join(root, 'share', 'doc', 'mother-os', 'README.md'));
  }

  // paquet .deb complet par arch (tous profils embarqués)
  const staging = join(out, `deb-${arch}`, 'mother-os');
  await cp(join(out, `mother-os_${version}_${arch}_workstation`, 'opt'), join(staging, 'opt'), { recursive: true });
  for (const p of PROFILES.filter((p) => p !== 'workstation')) {
    await cp(join(out, `mother-os_${version}_${arch}_${p}`, 'opt', 'mother', p), join(staging, 'opt', 'mother', p), { recursive: true });
  }
  await mkdir(join(staging, 'DEBIAN'), { recursive: true });
  await writeFile(join(staging, 'DEBIAN', 'control'), `Package: mother-os\nVersion: ${version}\nArchitecture: ${arch}\nMaintainer: Mother OS\nDepends: nodejs (>= 22.18), systemd\nDescription: Mother OS V2 - Core, Desktop, Memory, Watch, Link, Connect, installateur\n`);
  const debName = `mother-os_${version}_${arch}.deb`;
  run('dpkg-deb', ['--root-owner-group', '--build', staging, join(out, debName)]);
  const buf = await readFile(join(out, debName));
  artifacts.push({ name: debName, arch, platform: arch === 'arm64' ? 'linux-arm64' : 'debian-amd64', sha256: sha256(buf), size: buf.length });
}

// ZIP Windows (agent cross-compilé + scripts existants)
const winBin = join(out, 'bin', 'mother-link-windows-amd64.exe');
await mkdir(join(out, 'bin'), { recursive: true });
run('go', ['build', '-trimpath', '-o', winBin, '.'], { cwd: linkDir, env: { ...process.env, CGO_ENABLED: '0', GOOS: 'windows', GOARCH: 'amd64' } });
run('zip', ['-j', '-q', join(out, `mother-os_${version}_windows-amd64.zip`), winBin,
  join(linkDir, 'deploy', 'install-windows.ps1'), join(linkDir, 'deploy', 'uninstall-windows.ps1'), join(linkDir, 'deploy', 'upgrade-windows.ps1')]);

const { publicKeyPem, privateKey } = generateReleaseKey();
const release = signReleaseWith({ schemaVersion: 1, version, createdAt: new Date().toISOString(), artifacts }, privateKey, publicKeyPem);
await writeFile(join(out, 'release.json'), JSON.stringify(release, null, 2));
await writeFile(join(out, 'release.pub'), publicKeyPem);
await writeFile(join(out, 'release.key'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });

console.log(`\nDistributions produites dans ${out} :`);
for (const a of artifacts) console.log(`  ${a.name}  ${a.size} o  sha256=${a.sha256.slice(0, 16)}…`);
console.log('  release.json signé (clé privée locale, hors Git)');
