# ORDRE DE MISSION — serveur commun 192.168.2.132 (node-001)

Pour l'opérateur du serveur commun. Objectif : permettre au ThinkPad (192.168.2.59) de devenir membre direct du réseau Mother Link, sans fragiliser les protections existantes. **À exécuter uniquement sur décision opérateur explicite.** Aucune action de l'agent ThinkPad côté serveur.

## Contexte actuel (vérifié 2026-12-01)

- node-001 écoute en mTLS sur `192.168.2.132:8767`, firewall limité au peer Windows (192.168.2.128).
- node-002 = Windows `192.168.2.128:8766` (mTLS).
- Le ThinkPad passe déjà par le routeur `192.168.2.132:8765` (fonctionnel, testé).

## Options (choix opérateur)

1. **Recommandée — ne rien changer** : le ThinkPad utilise le routeur 8765 ; node-001 route vers node-002 en mother-link. Aucun firewall modifié.
2. **Liaison directe ThinkPad ↔ node-001** : ajouter une règle firewall autorisant `192.168.2.59` sur `8767` (TCP), puis appairage par empreintes :
   - ThinkPad fournit empreinte `db87b0a94ff4b57091861bff404377c2bf08e94d95657f74ede2f1000ddd0298` (cert client `thinkpad-core`, clé privée jamais transmise).
   - node-001 fournit l'empreinte de son certificat serveur ; vérification dans les deux sens hors bande.
   - Registre ThinkPad : entrée `{id:"node-001", url:"https://192.168.2.132:8767", model, digest, ca, cert, key}` dans `~/.mother-thinkpad/certs/registry.json`, puis `SUPERIA_MOTHER_LINK_TARGETS` + restart ; vérifier `mother-link scan -registry` et `/api/ai/nodes`.
3. **Liaison directe ThinkPad ↔ node-002 (.128:8766)** : équivalent, côté Windows (règle firewall Windows + empreintes).

## Garde-fous

- Ne jamais copier/transférer de clé privée (`identity.key`, `node.key`) — uniquement certificats publics + empreintes SHA256.
- Ne pas ouvrir de port Internet ; ne pas toucher au VPS ; WireGuard reste une préparation (plan L7) soumise à recette séparée.
- Ne pas modifier Docker, FreqUI (8766), ni l'entrée Obsidian 8765.
- Heartbeats signés, timeout 90 s, révocation possible (403) — tester reconnexion et révocation après appairage.
- Rollback : supprimer la règle firewall et l'entrée de registre ; le routage 8765 reste fonctionnel.
