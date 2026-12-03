# KNOWLEDGE-RELEASE-01 — Qualification de l'environnement documentaire (2026-12-03)

Responsable : Vibe (développeur unique), Mother Beta Pop!_OS.
Base qualifiée : `develop` @ **6573f2c** (PR #12, #13, #14, #15, #17, #18 fusionnées via PR, CI verte).
Recette : **http://127.0.0.1:3250/desktop** — SHA exécuté **6573f2c1aa4ff0730d1b35fbe8bea95d1207f2cd**, build propre (dirty=false), home isolé `~/.local/share/mother-restore-home`.
Coffre testé : copie `vaults/SuperIA-Vault-recette` montée read-write (id `vault-b1047024f63b`). Coffre original `GoogleDrive/SuperIA-Vault` intact (lecture seule).

## LOT 3 — Qualification réelle (Chromium CDP)

### Lecture — OK
- Arborescence complète parcourue (Doc principale, Formation TSSR, Projets, Strudel, Veille…), dépliage récursif.
- 3 études longues ouvertes : `01 — Réseaux` (125 470 car., 45 tableaux, 110 callouts, 19 h2), `15 — Le métier TSSR` (101 361 car.), `06 — Virtualisation` (80 258 car.). Sommaire (TOC) présent et fonctionnel.
- Images : note TP18 DEX 1 → **10 images rendues, 10 chargées, 0 cassées** (après correctifs, voir défauts).
- Wikilinks `[[...]]` cliquables → ouvrent la note cible en onglet ; navigation ←/→ fonctionnelle.
- Recherche par contenu (champ « Rechercher… », ex. « DHCP ») → résultats affichés.
- Tableaux, callouts, blocs de code, frontmatter YAML rendus.

### Écriture — OK (copie recette uniquement)
- Création de note (`+ Note` → `Recette-KR02.md`), mode ÉDITION, saisie Markdown, **ENREGISTRER**.
- Fichier réel écrit sur disque (140 o, mode 0600), relu via API (200).
- Fermeture/réouverture : note retrouvée et rendue. **Persistance après redémarrage du service** : OK.
- Conflit : PUT avec `baseSha256` périmé → `ok:false, conflict:true` (écrasement refusé, sha courant renvoyé).
- Historique : 4 versions conservées ; restauration d'une ancienne version via `/api/docs/versions/restore` → OK.

## LOT 4 — Ergonomie
- Modes LECTURE / ÉDITION / CONCENTRATION (plein écran) présents et fonctionnels.
- Largeurs de lecture réglables (720/960/1200/pleine largeur) + taille de police (13–22 px).
- Barre d'outils de rédaction (H1–H3, gras, italique, code, liste, citation, lien, image, tableau…), autosave 4 s, raccourcis Ctrl+S / Ctrl+Z / Ctrl+Y.
- **Aucune réécriture du moteur documentaire.** Deux anomalies bloquantes corrigées :
  1. `vault-manager.ts` : résolution des pièces jointes façon Obsidian (suffixe puis nom de fichier dans l'index du coffre) — les embeds non relatifs rendaient 404.
  2. `markdown.ts` : les embeds `![[...]]` sont désormais des tokens image (avant : texte brut).

## LOT 5 — Livraison
- URL : http://127.0.0.1:3250/desktop — **recette laissée active** pour validation manuelle.
- SHA : 6573f2c1aa4ff0730d1b35fbe8bea95d1207f2cd (exposé dans `/healthz` → `build.sha`).
- Captures : `~/.local/share/mother-restore-home/rapport-KR01/` (lecture étude+images, édition, recherche, wikilink, concentration, note KR02).

## Défauts rencontrés et traités
- Images `![[...]]` non rendues → corrigé (markdown.ts + attachment fallback), vérifié 10/10.
- Chemin `build-info.json` erroné dans `/healthz` → corrigé (PR #13).
- Timeout CI sonic (2 min) → 10 min (PR #14).

## Limites restantes
- Le défaut de restauration de corbeille identifié par MEMORY-MIGRATION-01 (perte du dossier d'origine) n'a PAS été touché (réservé à MEMORY-MIGRATION-02) — non qualifié ici.
- La synchro multi-machines des coffres n'est pas couverte par cette mission.
- Prod 3230 et IONOS non modifiés (hors périmètre).
