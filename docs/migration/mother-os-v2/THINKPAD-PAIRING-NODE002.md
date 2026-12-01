# THINKPAD — préparation de l'appairage sécurisé avec node-002

Date : 2026-12-01 (session 3). Branche `workstation/thinkpad-v2`. Aucun port Internet ouvert, aucun secret transmis, aucune clé privée copiée.

## Audit réseau réel (2026-12-01)

| Cible | Résultat | Identification |
|---|---|---|
| 192.168.2.132:8765 | HTTP 200, `{"ok":true,"mode":"obsidian"}` | SuperIA historique (mode Obsidian) — **non modifié** |
| 192.168.2.132:8766 | HTTP 200, `Server: nginx`, page **FreqUI**, `/healthz` → `{"ok":true,"interface":"frequi-azoth"}`, API → « consultation uniquement » | **Console Quant (FreqUI) en lecture seule**, PAS de mTLS |
| autres ports scannés (3210-3231, 443, 8443, 9xxx, 10000…) | fermés ou non TLS | aucun endpoint mTLS mother-link directement joignable depuis le ThinkPad |

Conclusion : le véritable service mTLS de l'agent mother-link sur .132 n'est pas exposé sur les ports LAN scannés (probablement loopback ou port dédié connu de l'opérateur de .132, cf. `/etc/mother-link/node.json` sur cette machine). L'appairage passera par le mécanisme d'enrollment existant (empreintes échangées hors bande), pas par une découverte réseau.

## Identités préparées côté ThinkPad (clés privées locales, 0600, jamais copiées)

- **Mother Connect (API V06B)** : identité `mother-core`, empreinte `f23d6f59c5010e26f4af47183782732cb2ce0dcf905a31de783675623c199cbc` — persistée dans `~/.mother-thinkpad/connect/` (clé 0600). Invitations : `POST /api/connect/invitations` (jeton 24 caractères, TTL 10 min, usage unique).
- **Agent mother-link (Go, compilé localement avec Go 1.23.4)** : identité client `thinkpad-core` générée via `mother-link identity -id thinkpad-core -role client -out ~/.mother-thinkpad/certs/thinkpad-core` → empreinte SHA256 du certificat : **`db87b0a94ff4b57091861bff404377c2bf08e94d95657f74ede2f1000ddd0298`**. À partager hors bande : uniquement `identity.crt`. `identity.key` reste sur le ThinkPad (0600).

## Procédure d'appairage (à exécuter avec l'opérateur de node-002 / 192.168.2.132)

1. **Échange d'empreintes hors bande** (canal de confiance, ex. message direct) :
   - ThinkPad → .132 : empreinte `db87b0a9…d0298` (cert client thinkpad-core).
   - .132 → ThinkPad : empreinte du certificat serveur de node-002 (à obtenir de l'opérateur, `mother-link identity` côté .132).
2. **Côté ThinkPad** — registre coordinateur `~/.mother-thinkpad/certs/registry.json` (template, chemins absolus, AUCUN secret) :
   ```json
   [
     {
       "id": "node-002",
       "url": "https://<IP-de-.132>:<port-mTLS-de-.132>",
       "model": "qwen3:8b",
       "digest": "sha256:<digest du modèle côté node-002>",
       "ca": "/home/azoth/.mother-thinkpad/certs/node-002/server-ca.crt",
       "cert": "/home/azoth/.mother-thinkpad/certs/thinkpad-core/identity.crt",
       "key": "/home/azoth/.mother-thinkpad/certs/thinkpad-core/identity.key"
     }
   ]
   ```
   Le `ca` = certificat **public** serveur de node-002 (reçu hors bande, empreinte vérifiée). Format attendu par `SUPERIA_MOTHER_LINK_TARGETS` (cf. `src/web/mother-link.ts` : URL https avec port, chemins cert/CA absolus).
3. **Vérification** : `mother-link scan -registry ~/.mother-thinkpad/certs/registry.json` → instantané JSON, code retour non nul si nœud hors ligne/dégradé. Aucun secret affiché.
4. **Activation côté Mother** : renseigner `SUPERIA_MOTHER_LINK_TARGETS` (JSON du registre) dans l'environnement du service, redémarrer → `/api/ai/nodes` doit montrer node-002 avec `transport: "mother-link"`, et `/api/chat/models` inclut ses modèles.
5. **Heartbeats / reconnexion** : heartbeats signés toutes les X s, timeout 90 s → HORS LIGNE, ré-appairage + ré-approbation possibles ; révocation → 403. (Contrats V06B, `MOTHER-CONNECT.md`.)

## WireGuard (préparation seule)

Prévu pour l'accès hors LAN : VPN privé (WireGuard/Tailscale) vers le VPS — **non configuré**, aucun port Internet ouvert, VPS non modifié (plan L7 : recette Coolify + audit avant toute ouverture).
