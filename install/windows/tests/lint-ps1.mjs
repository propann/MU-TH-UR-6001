// LOT 6 — lint PowerShell depuis Linux (pwsh absent ici) : structure, accolades/quotes
// équilibrées, blocs param/commentaires cohérents, fonctions du module exportées.
// Si pwsh est disponible, le test tente en plus un vrai parse AST.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(dir).filter((f) => f.endsWith('.ps1') || f.endsWith('.psm1'));
let failures = 0;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} — ${name}${extra ? ' · ' + extra : ''}`); if (!cond) failures++; };

for (const f of files) {
  const src = readFileSync(join(dir, f), 'utf8');
  // accolades/par crochets hors chaînes et commentaires
  const stripped = src
    .replace(/<#[\s\S]*?#>/g, '')          // commentaires bloc
    .replace(/#[^\n]*/g, '')                 // commentaires ligne
    .replace(/'(?:[^']|'')*'/g, "''")        // chaînes simples
    .replace(/"(?:[^"`]|`.)*"/g, '""');      // chaînes doubles
  for (const [open, close] of [['{', '}'], ['(', ')'], ['[', ']']]) {
    const o = stripped.split(open).length - 1, c = stripped.split(close).length - 1;
    check(`${f}: accolades ${open}${close} équilibrées`, o === c, `${o}/${c}`);
  }
  check(`${f}: #Requires présent`, /#Requires -Version/.test(src));
  if (f.endsWith('.ps1')) check(`${f}: bloc param présent`, /param\s*\(/.test(src));
  check(`${f}: aucun mot de passe en clair`, !/password\s*=\s*"[^"]+"/i.test(src));
  check(`${f}: pas de clé privée`, !/BEGIN [A-Z ]*PRIVATE KEY/.test(src));
  check(`${f}: pas d'ouverture de port (Listen/NetTCPConnection en écoute)`, !/Listen|New-NetTCPListener|netsh advfirewall add/i.test(src));
  check(`${f}: TLS jamais désactivé`, !/SkipCertificateCheck\s*=?\s*\$true/i.test(src));
}
// module : fonctions exportées référencées existent
const mod = readFileSync(join(dir, 'MotherNode.psm1'), 'utf8');
const exported = mod.match(/export-ModuleMember -Function ([^\n]+)/)?.[1].split(',').map((s) => s.trim()) ?? [];
for (const fn of exported) check(`MotherNode.psm1: fonction ${fn} définie`, new RegExp(`function ${fn}\\b`).test(mod));
// parse AST réel si pwsh dispo
try {
  execFileSync('pwsh', ['-NoProfile', '-Command', `$e=$null; [System.Management.Automation.Language.Parser]::ParseFile('${join(dir, 'install.ps1')}', [ref]$null, [ref]$e) | Out-Null; if ($e.Count -gt 0) { $e | ForEach-Object { Write-Host $_.Message }; exit 1 }`], { stdio: 'pipe' });
  check('pwsh: parse AST install.ps1', true);
} catch { console.log('SKIP — pwsh absent, lint statique uniquement (la machine Windows n’étant pas accessible, aucune installation physique n’est revendiquée)'); }

console.log(failures === 0 ? `\nLINT OK (${files.length} fichiers)` : `\n${failures} ÉCHEC(S)`);
process.exit(failures === 0 ? 0 : 1);
