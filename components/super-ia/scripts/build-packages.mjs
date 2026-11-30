#!/usr/bin/env node
// V18 — build des paquets Mother locaux (amd64, arm64, windows-amd64) + release manifest signé.
// - Cross-compile de l'agent Mother Link Go (CGO_ENABLED=0).
// - .deb via dpkg-deb (mécanisme existant de mother-link/deploy/build-deb.sh).
// - Release manifest avec sha256 par artefact + signature ed25519 (clé privée générée
//   localement dans dist/artifacts, JAMAIS commitée — dist/ est ignoré par Git).
// Produit uniquement des artefacts locaux ; aucune installation sur machine réelle.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, cp, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateReleaseKey, signReleaseWith } from '../dist/link/install/installer.js';

const here = dirname(fileURLToPath(import.meta.url));
const superia = join(here, '..');
const repo = join(superia, '..', '..');
const linkDir = join(repo, 'components', 'mother-link');
const out = join(superia, 'dist', 'artifacts');
const payload = join(out, 'payload');
const version = process.env.MOTHER_VERSION || '2.0.0-local';

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const run = (cmd, args, opts = {}) => { console.log('+', cmd, args.join(' ')); execFileSync(cmd, args, { stdio: 'inherit', ...opts }); };

await rm(out, { recursive: true, force: true });
await mkdir(payload, { recursive: true });

// 1. Binaires agent Go cross-compilés.
const targets = [
  { goos: 'linux', goarch: 'amd64', name: 'mother-link-linux-amd64' },
  { goos: 'linux', goarch: 'arm64', name: 'mother-link-linux-arm64' },
  { goos: 'windows', goarch: 'amd64', name: 'mother-link-windows-amd64.exe' },
];
for (const t of targets) {
  run('go', ['build', '-trimpath', '-o', join(payload, t.name), '.'], { cwd: linkDir, env: { ...process.env, CGO_ENABLED: '0', GOOS: t.goos, GOARCH: t.goarch } });
}

// 2. Config + doc embarquées (pas de dépôt Git requis à l'installation).
await writeFile(join(payload, 'node.json.example'), JSON.stringify({ nodeId: 'mother-node', role: 'node', server: 'https://mother.local' }, null, 2));
await cp(join(linkDir, 'deploy', 'mother-link.service'), join(payload, 'mother-link.service'));
await cp(join(linkDir, 'README.md'), join(payload, 'README.md'));

// 3. Paquets .deb amd64 + arm64 (dpkg-deb, profil build-deb.sh existant).
const debs = [];
for (const arch of ['amd64', 'arm64']) {
  const staging = join(out, `deb-${arch}`, 'mother-link');
  await mkdir(join(staging, 'DEBIAN'), { recursive: true });
  await mkdir(join(staging, 'usr', 'bin'), { recursive: true });
  await mkdir(join(staging, 'lib', 'systemd', 'system'), { recursive: true });
  await mkdir(join(staging, 'usr', 'share', 'doc', 'mother-link'), { recursive: true });
  await cp(join(payload, `mother-link-linux-${arch}`), join(staging, 'usr', 'bin', 'mother-link'));
  run('chmod', ['0755', join(staging, 'usr', 'bin', 'mother-link')]);
  await cp(join(payload, 'mother-link.service'), join(staging, 'lib', 'systemd', 'system', 'mother-link.service'));
  await cp(join(payload, 'README.md'), join(staging, 'usr', 'share', 'doc', 'mother-link', 'README.md'));
  await writeFile(join(staging, 'DEBIAN', 'control'), `Package: mother-link\nVersion: ${version}\nArchitecture: ${arch}\nMaintainer: Mother OS\nDepends: systemd, adduser\nDescription: Mother Link agent (mTLS, appairage, télémétrie)\n`);
  const debName = `mother-link_${version}_${arch}.deb`;
  run('dpkg-deb', ['--root-owner-group', '--build', staging, join(out, debName)]);
  debs.push(debName);
}

// 4. Archive Windows (agent exe + scripts PS1 existants).
run('zip', ['-j', '-q', join(out, `mother-link_${version}_windows-amd64.zip`),
  join(payload, 'mother-link-windows-amd64.exe'),
  join(linkDir, 'deploy', 'install-windows.ps1'),
  join(linkDir, 'deploy', 'uninstall-windows.ps1'),
  join(linkDir, 'deploy', 'upgrade-windows.ps1'),
]);

// 5. Release manifest signé (ed25519, clé locale non commitée).
const artifacts = [];
for (const name of [...debs, `mother-link_${version}_windows-amd64.zip`, ...targets.map((t) => t.name)]) {
  const buf = await readFile(join(out, name)).catch(async () => await readFile(join(payload, name)));
  const arch = name.includes('arm64') ? 'arm64' : name.includes('windows') ? 'amd64' : 'amd64';
  const platform = name.includes('windows') ? 'windows-amd64' : name.includes('arm64') ? 'linux-arm64' : 'debian-amd64';
  artifacts.push({ name, arch, platform, sha256: sha256(buf), size: buf.length });
}
const { publicKeyPem, privateKey } = generateReleaseKey();
const release = signReleaseWith({ schemaVersion: 1, version, createdAt: new Date().toISOString(), artifacts }, privateKey, publicKeyPem);
await writeFile(join(out, 'release.json'), JSON.stringify(release, null, 2));
await writeFile(join(out, 'release.pub'), publicKeyPem);
await writeFile(join(out, 'release.key'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 }); // local uniquement, jamais dans Git

console.log(`\nArtefacts produits dans ${out} :`);
for (const a of artifacts) console.log(`  ${a.name}  ${a.size} o  sha256=${a.sha256.slice(0, 16)}…`);
console.log(`  release.json (signé ed25519, clé privée locale non commitée)`);
