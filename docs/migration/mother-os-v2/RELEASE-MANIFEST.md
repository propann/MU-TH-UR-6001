# Release manifest (V18 / Phase E)

`dist/artifacts/release.json` — produit par `scripts/build-packages.mjs` :

```json
{ "schemaVersion": 1, "version": "2.0.0-local", "createdAt": "...",
  "artifacts": [{ "name", "arch", "platform", "sha256", "size" }],
  "publicKey": "ed25519...", "signature": "ed25519 sur le contenu (publicKey inclus, signature exclue)" }
```

- **Vérification avant installation** : `verifyRelease` (signature) puis sha256 de chaque artefact du payload — échec = refus immédiat (testé).
- **Clé de signature** : paire ed25519 générée localement dans `dist/artifacts/` (`release.key`, mode 0600, **ignoré par Git — vérifié**). Seule la clé publique est embarquée.
- Compatibilité : champ `platform` par artefact + `version` du manifeste ; une install refuse un artefact non prévu pour la plateforme cible.
- Mise à jour versionnée : `update` = même flux que `install` avec le nouveau release manifest, après sauvegarde automatique.
