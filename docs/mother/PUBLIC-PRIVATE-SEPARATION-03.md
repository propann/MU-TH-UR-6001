# PUBLIC / PRIVATE SEPARATION 03 — procédure de transition (2026-12-04)

Document public et anonymisé (aucune IP, domaine, email, nom de machine réelle).
Références : PUBLIC-REPO-SECURITY-01.md (règles), contrôles en commit c547760.

## LOT 1 — Conséquences d'un passage en privé (étude)

Mécanismes utilisant aujourd'hui un accès GitHub **anonyme** (inventaire) :

| Mécanisme | Usage actuel | Impact si dépôt privé |
|---|---|---|
| Coolify (app, branche de déploiement) | clone anonyme du dépôt public | nécessite une clé de déploiement (deploy key) ou credential GitHub sur l'instance Coolify |
| `git clone` documenté (install docs) | clone public anonyme | chaque machine (3 postes) doit s'authentifier (clé SSH dédiée ou PAT) |
| CLI `gh` sur les machines | API/releases publiques anonymes | `gh auth login` requis par machine |
| GitHub Actions | token `GITHUB_TOKEN` same-repo | **non affecté** |
| Build images Docker | `COPY` depuis le contexte cloné par Coolify | transit par le clone Coolify (voir ligne 1) |
| Téléchargement distributions (releases futures) | `gh release download` anonyme si public | auth requise si privé ; alternative : canal interne (Tailscale) |
| Dépendances externes (npm, pip, registres) | registres publics | **non affecté** |

## LOT 2 — Qualification de l'arbre assaini (résultats)

Arbre assaini préparé localement (107 fichiers anonymisés, docs opérationnelles déplacées,
captures remplacées par fixtures) :

- Build 4/4 modules OK (Core, Desktop, Sonic, Arcade) · typecheck 0 erreur · **tests 468/468**
  (2 fixtures de test ajustaient des IP privées réelles → remplacées par une plage RFC1918
  de documentation ; 1 test dépendait d'un binaire buildé hors arbre).
- Installateurs : `bash -n` OK sur tous les scripts pop-os/thinkpad.
- Scan public-safety : **0 fuite / 1058 fichiers**.
- Assets embarqués (musiques, images Arcade) : créations originales, redistribution OK.
- **Écart restant** : aucune fichier LICENSE à la racine → à ajouter avant publication publique.

## LOT 3 — Publication contrôlée (mécanisme reproductible)

- `.public-allowlist` : liste explicite des contenus publiables (code, workflows, hooks,
  docs publiques génériques, `.env.example`). Jamais de synchro aveugle.
- `scripts/security/publish-public.mjs --out <dir>` : copie strictement l'allowlist, exécute
  `scan-public-safety --all` sur le résultat (**bloque si fuite**, valeurs redactées dans les logs),
  écrit `PUBLICATION-MANIFEST.json` associant la publication au **SHA interne de référence**.
- Test réel : sur le dépôt interne actuel, la publication est **refusée** (153 fuites détectées) —
  le contrôle fonctionne. Sur l'arbre assaini : 0 fuite, publication possible après revue.
- La poussée vers le dépôt public reste une action manuelle opérateur.

## LOT 4 — Protection

- CI `public-safety` (gitleaks + scanner custom sur le diff des PR) en place ; gitleaks avec
  `.gitleaks.toml` (allowlist placeholders).
- **Correction faite** : le scanner redactait mal → commit c547760, les valeurs détectées
  n'apparaissent plus jamais dans les logs (type + fichier + nombre uniquement).
- Protection de branche (PR obligatoire + contrôle `public-safety` requis) : à activer sur le
  dépôt public/privé — nécessite les droits admin du dépôt, **préparé mais non activé**.

## LOT 5 — Procédure de transition (à exécuter UNIQUEMENT sur autorisation opérateur)

1. **Sauvegarde** : miroir privé vérifié (fait : refs + historique, chmod 700).
2. **Passage du dépôt historique en privé** (paramètre GitHub, réversible).
3. **Vérification des accès machines** : `gh auth status` / git remote sur chaque poste ;
   clé SSH dédiée ou PAT par machine ; **Coolify** : ajout de la deploy key avant tout
   redéploiement ; vérifier qu'aucun script ne clone en anonyme.
4. **Création du dépôt public assaini** (nouveau dépôt, historique propre — alternative
   recommandée à la réécriture filter-repo, testée sur copie isolée : 0 résidu mais tous les
   SHA changent, tags/PR/clones cassés).
5. **Publication contrôlée** : `publish-public.mjs` depuis une branche interne assainie,
   scan 0 fuite, manifeste avec SHA interne de référence, revue opérateur, push manuel.
6. **Qualification** : clone public anonyme de test, build 4 modules, tests, installateurs,
   scan ; puis installations machines réelles depuis le canal retenu.
7. **Documentation** : ce document + PUBLIC-REPO-SECURITY-01.md + manifeste de publication.

## Non fait (autorisations requises)
Aucun changement de visibilité, aucune création de dépôt, aucun force-push, aucun transfert
de secrets, aucune réécriture distante, IONOS non modifié, aucune sollicitation Gamma.
