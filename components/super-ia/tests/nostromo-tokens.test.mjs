// NOSTROMO-01 — vérifie les contrastes réels des tokens (WCAG 2.1) et l'absence de ressources externes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(join(here, '../apps/mother-desktop/src/tokens.css'), 'utf8');
const styles = readFileSync(join(here, '../apps/mother-desktop/src/styles.css'), 'utf8');

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (rgb) => {
  const [r, g, b] = rgb.map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [l1, l2] = [lum(hex(a)), lum(hex(b))].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };
const val = (name) => {
  const m = tokens.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(m, `token ${name} présent`);
  return m[1];
};

test('tokens NOSTROMO : contrastes WCAG AA (>= 4.5 texte normal, >= 3 UI)', () => {
  const bg = val('--carbone');
  for (const [name, min] of [['--phosphore', 4.5], ['--lumiere', 4.5], ['--ivoire', 4.5], ['--ambre', 3], ['--alarme', 4.5], ['--cyan', 4.5]]) {
    const r = ratio(val(name), bg);
    assert.ok(r >= min, `${name} sur carbone: ${r.toFixed(2)} < ${min}`);
  }
  // texte principal
  assert.ok(ratio(val('--lumiere'), val('--carbone')) >= 4.5);
  // muted sur panel : >= 3 (texte secondaire non essentiel) — on exige 4.5 pour rester strict
  assert.ok(ratio('#7fa389', val('--circuit')) >= 4.5, `muted sur panel ${(ratio('#7fa389', val('--circuit'))).toFixed(2)}`);
});

test('aucune ressource externe dans les CSS (pas de CDN, pas de police web)', () => {
  for (const css of [tokens, styles]) {
    assert.ok(!/url\(\s*['"]?https?:/i.test(css), 'url externe détectée');
    assert.ok(!/@import/i.test(css), '@import détecté');
  }
});

test('tokens : motion désactivable (prefers-reduced-motion + classe .no-motion)', () => {
  assert.ok(tokens.includes('prefers-reduced-motion'));
  assert.ok(tokens.includes('.no-motion'));
  assert.ok(tokens.includes('--focus-ring'));
});
