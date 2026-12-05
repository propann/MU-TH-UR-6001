// Tests de régression SECURITY-P0-01 — valeurs EXCLUSIVEMENT fictives.
// Couvre : scan-public-safety.mjs (fuite secret/info privée, --root, staged, read-error)
// et publish-public.mjs (destination existante refusée, export SHA immuable malgré
// arbre sale, fuite -> rollback, manifeste conforme).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, chmodSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCAN = join(REPO, 'scripts/security/scan-public-safety.mjs');
const PUBLISH = join(REPO, 'scripts/security/publish-public.mjs');

// Règles fictives (aucune valeur réelle) :
const RULES = {
  rules: [
    { id: 'fake-secret', label: 'secret fictif', pattern: 'FAKE-SECRET-[0-9]+', flags: 'g' },
    { id: 'fake-private', label: 'info privée fictive', pattern: 'fictif\\.example', flags: 'g' },
    // littéral construit dynamiquement : aucun header de clé privée réel/fictif commité
    { id: 'fake-key', label: 'clé fictive', pattern: '-----BEGIN ' + 'FICTIVE PRIVATE KEY-----', flags: 'g' },
  ],
  allow: [{ id: 'ok', label: 'placeholder', pattern: 'FAKE-SECRET-000', flags: 'g' }],
};

function run(cmd, args, opts = {}) {
  try {
    const out = execFileSync(cmd, args, { encoding: 'utf8', ...opts });
    return { status: 0, out };
  } catch (e) {
    return { status: e.status ?? 1, out: (e.stdout ?? '') + (e.stderr ?? '') };
  }
}
function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'p0-test-'));
  execSync('git init -q && git config user.email t@t.invalid && git config user.name t', { cwd: dir });
  return dir;
}
function commitAll(dir, msg) {
  execSync('git add -A && git commit -qm ' + JSON.stringify(msg), { cwd: dir });
}

function setupFixture() {
  const dir = makeRepo();
  // règles dans un fichier HORS du dépôt scanné (comme en prod : ~/.config/mother/...)
  const rules = join(tmpdir(), 'p0-rules-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.json');
  writeFileSync(rules, JSON.stringify(RULES));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'ok.txt'), 'rien de sensible. placeholder FAKE-SECRET-000 autorise\n');
  writeFileSync(join(dir, '.public-allowlist'), 'src/\nREADME.md\n');
  writeFileSync(join(dir, 'README.md'), '# fixture\n');
  commitAll(dir, 'init');
  return { dir, rules };
}

test('scanner : un secret fictif provoque un échec (exit 1) et la valeur est redactée', () => {
  const { dir, rules } = setupFixture();
  writeFileSync(join(dir, 'src', 'leak.txt'), 'token = FAKE-SECRET-123\n');
  commitAll(dir, 'add leak');
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', rules]);
  assert.equal(r.status, 1);
  assert.match(r.out, /FUITE \[fake-secret/);
  assert.doesNotMatch(r.out, /FAKE-SECRET-123/); // jamais la valeur
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : une info privée fictive provoque un échec', () => {
  const { dir, rules } = setupFixture();
  writeFileSync(join(dir, 'src', 'priv.txt'), 'voir https://fictif.example\n');
  commitAll(dir, 'add priv');
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', rules]);
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.out, /fictif\.example/);
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : arbre propre -> exit 0 ; placeholder autorisé passe', () => {
  const { dir, rules } = setupFixture();
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', rules]);
  assert.equal(r.status, 0, r.out);
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : règles manquantes -> exit 2 (jamais de faux PASS)', () => {
  const { dir } = setupFixture();
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', join(dir, 'absent.json')]);
  assert.equal(r.status, 2);
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : erreur de lecture -> exit 2 (pas de faux PASS)', () => {
  const { dir, rules } = setupFixture();
  const f = join(dir, 'src', 'ok.txt');
  chmodSync(f, 0o000);
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', rules]);
  chmodSync(f, 0o644);
  assert.equal(r.status, 2, r.out);
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : --staged scanne le contenu indexé (pas l arbre de travail)', () => {
  const { dir, rules } = setupFixture();
  const f = join(dir, 'src', 'ok.txt');
  writeFileSync(f, 'FAKE-SECRET-777\n');
  execSync('git add src/ok.txt', { cwd: dir });
  writeFileSync(f, 'contenu propre après add\n'); // arbre de travail propre, index sale
  const r = run(process.execPath, [SCAN, '--root', dir, '--staged', '--rules', rules]);
  assert.equal(r.status, 1); // le contenu INDEXÉ fuit
  assert.doesNotMatch(r.out, /FAKE-SECRET-777/);
  rmSync(dir, { recursive: true, force: true });
});

test('scanner : chemins avec espaces gérés (-z)', () => {
  const { dir, rules } = setupFixture();
  mkdirSync(join(dir, 'src', 'mon dossier'));
  writeFileSync(join(dir, 'src', 'mon dossier', 'fichier avec espaces.txt'), 'FAKE-SECRET-42\n');
  commitAll(dir, 'espaces');
  const r = run(process.execPath, [SCAN, '--root', dir, '--all', '--rules', rules]);
  assert.equal(r.status, 1);
  assert.match(r.out, /fichier avec espaces\.txt/);
  rmSync(dir, { recursive: true, force: true });
});

test('publish : destination existante refusée sans modification', () => {
  const { dir } = setupFixture();
  const out = join(dir, 'deja-la');
  mkdirSync(out);
  writeFileSync(join(out, 'precious.txt'), 'ne pas toucher\n');
  const r = run(process.execPath, [PUBLISH, '--out', out, '--internal-sha', 'HEAD', '--repo', dir]);
  assert.equal(r.status, 2);
  assert.equal(readFileSync(join(out, 'precious.txt'), 'utf8'), 'ne pas toucher\n');
  rmSync(dir, { recursive: true, force: true });
});

test('publish : destination dangereuse refusée', () => {
  const { dir } = setupFixture();
  const r = run(process.execPath, [PUBLISH, '--out', '/etc', '--internal-sha', 'HEAD']);
  assert.equal(r.status, 2);
  rmSync(dir, { recursive: true, force: true });
});

test('publish : export depuis le SHA immuable — une modif non committée ne contamine pas', () => {
  const { dir, rules } = setupFixture();
  // modification non committée du fichier versionné :
  writeFileSync(join(dir, 'src', 'ok.txt'), 'FAKE-SECRET-999 version sale non committée\n');
  const out = join(dir, '..', 'pub-' + Date.now());
  const r = run(process.execPath, [PUBLISH, '--out', out, '--internal-sha', 'HEAD', '--repo', dir, '--rules', rules]);
  assert.equal(r.status, 0, r.out);
  const exported = readFileSync(join(out, 'src', 'ok.txt'), 'utf8');
  assert.doesNotMatch(exported, /FAKE-SECRET-999/); // contenu = SHA committé
  assert.match(exported, /placeholder/);
  // manifeste conforme au contenu final :
  const manifest = JSON.parse(readFileSync(join(out, 'PUBLICATION-MANIFEST.json'), 'utf8'));
  const disk = readFileSync(join(out, 'src', 'ok.txt'));
  assert.equal(manifest.files['src/ok.txt'], 'sha256:' + createHash('sha256').update(disk).digest('hex'));
  rmSync(dir, { recursive: true, force: true });
  rmSync(out, { recursive: true, force: true });
});

test('publish : fuite dans l arbre exporté -> rollback (destination supprimée) + exit 1', () => {
  const { dir, rules } = setupFixture();
  writeFileSync(join(dir, 'src', 'leak.txt'), 'FAKE-SECRET-555\n');
  commitAll(dir, 'leak committé');
  const out = join(dir, '..', 'pub-leak-' + Date.now());
  const r = run(process.execPath, [PUBLISH, '--out', out, '--internal-sha', 'HEAD', '--repo', dir, '--rules', rules]);
  assert.equal(r.status, 1);
  assert.equal(existsSync(out), false); // annulation : arbre créé puis supprimé
  assert.doesNotMatch(r.out, /FAKE-SECRET-555/);
  rmSync(dir, { recursive: true, force: true });
});

test('publish : lien symbolique non autorisé refusé', () => {
  const { dir, rules } = setupFixture();
  symlinkSync('/etc/hostname', join(dir, 'src', 'lien.txt'));
  writeFileSync(join(dir, '.public-allowlist'), 'src/\n'); // inclut le lien
  commitAll(dir, 'symlink');
  const out = join(dir, '..', 'pub-sym-' + Date.now());
  const r = run(process.execPath, [PUBLISH, '--out', out, '--internal-sha', 'HEAD', '--repo', dir, '--rules', rules]);
  assert.equal(r.status, 2);
  assert.match(r.out, /symbolique/);
  rmSync(dir, { recursive: true, force: true });
});
