# Manifeste d'installation (V06B Phase D / LOT 3)

Manifeste versionné commun à toutes les plateformes, consommé par `mother-installer.mjs`.

## Schéma (schemaVersion 1)

```json
{
  "schemaVersion": 1, "name": "mother-os", "version": "2.0.0", "createdAt": "...",
  "components": [{ "id", "version", "kind": "deb|binary|script|service|config",
                   "platforms": ["debian-amd64","linux-arm64","windows-amd64","linux-server"],
                   "sha256": "... (obligatoire pour deb/binary)", "ports": [], "services": [] }],
  "profiles": { "<profil>": { "description", "components": [], "ports": [] } }
}
```

Validation (`validateManifest`) : ids uniques, sha256 obligatoire pour tout artefact téléchargé, profils ne référençant que des composants existants.

## Profils

| Profil | Usage | Composants | Ports |
|---|---|---|---|
| workstation | Poste de travail (Desktop + Core) | mother-core, mother-desktop, mother-link-agent | 3210 |
| compute | Nœud de calcul (Ollama + jobs) | mother-core, mother-link-agent, ollama | 3210, 11434 |
| server | Serveur local | mother-core, mother-link-agent | 3210 |
| edge | Raspberry Pi ARM64 (sobre) | mother-link-agent | 3210 |
| gateway | Passerelle distante (TLS uniquement) | mother-gateway, mother-link-agent | 443 |

## Contrat CLI

`doctor` (diagnostic plateforme) · `status` · `plan --manifest --platform --profile` (dry-run, liste ordonnée) · `install` / `update` / `rollback` **verrouillés** : exigent manifeste signé vérifié + confirmation opérateur, sauvegarde avant modification, idempotence, retour arrière. Aucun script distant non vérifié n'est jamais exécuté automatiquement.

## Réutilisation

Packaging `.deb` existant, scripts Linux/Windows historiques, agents Mother Link Go, profils systemd existants — aucun service de production modifié dans cette mission.
