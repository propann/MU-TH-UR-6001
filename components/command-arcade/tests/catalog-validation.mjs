// ARCADE-03 LOT 6 — Validation automatique du catalogue (bundle esbuild).
// Règles : ids uniques, champs obligatoires, catégories valides, aucune fiche vide.
// Aucune commande n'est exécutée : le test lit uniquement les données.
import assert from 'node:assert/strict';
import { ALL_COMMANDS, ALL_SHORTCUTS } from './catalog.bundle.mjs';

const CATEGORIES = ['Linux Admin','Réseau & Routage','Cisco IOS (Switch)','Cisco IOS (Routeur)','Wireshark & Analyse','Windows Server','Support Poste Windows','Scripts Bash','Virtualisation & Sauvegarde','Supervision & Journaux','Sécurité & Pare-feu','Windows & AD','PowerShell','macOS CLI','Services & Conteneurs','Omarchy & Hyprland','IA & LLM CLI'];

assert.ok(ALL_COMMANDS.length > 600, `catalogue enrichi (${ALL_COMMANDS.length} fiches > 600)`);
const ids = ALL_COMMANDS.map((e) => e.id);
assert.equal(new Set(ids).size, ids.length, 'ids uniques');
for (const e of ALL_COMMANDS) {
  assert.ok(e.id && e.command && e.summary && e.tssrContext, `fiche complète: ${e.id}`);
  assert.ok(CATEGORIES.includes(e.category), `catégorie valide: ${e.id} (${e.category})`);
  assert.ok([1, 2, 3].includes(e.difficulty), `difficulté valide: ${e.id}`);
  assert.ok(Array.isArray(e.tokens) && e.tokens.length > 0, `tokens présents: ${e.id}`);
}
const sids = ALL_SHORTCUTS.map((s) => s.id);
assert.equal(new Set(sids).size, sids.length, 'ids raccourcis uniques');
console.log(`PASS catalogue — ${ALL_COMMANDS.length} commandes, ${ALL_SHORTCUTS.length} raccourcis, 0 défaut`);
