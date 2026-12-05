# MOTHER-SYSTEM-CENTER — centre de contrôle (Diagnostics)

## Route API

`GET /api/system/overview` — mesures **réelles uniquement**, exportable en JSON sans secret :

- `mother` : version, SHA Git (ou « paquet installé (sans dépôt) »), mode d’installation
- `runtime` : Node, plateforme, uptime système
- `cpu` : modèle, cœurs, loadavg · `ram` : total/libres · `gpu` : sonde réelle (nvidia-smi)
- `storage` : statfs réel de home et docs (indisponible = affiché tel quel)
- `dependencies` : sharp, libraw-wasm réellement importables
- `ollama` : accessibilité 127.0.0.1:11434 + modèles · `connect` : identité + machines (empreinte seule, jamais la clé privée)
- `vaults` : coffres montés, disponibilité réelle, nb de fichiers indexés, dernière indexation, mode RO/RW
- `modules` : inventaire (id, version, état)

## UI

Espace **SYSTEM → Diagnostics** : panneaux Installation / Ressources mesurées / Coffres montés / Modules, bouton « ⬇ Exporter le diagnostic JSON » (téléchargement local, aucune donnée envoyée ailleurs). Aucune mise à jour déclenchée automatiquement.
