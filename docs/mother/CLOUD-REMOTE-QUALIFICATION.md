# CLOUD-REMOTE-QUALIFICATION (NOSTROMO-INFRA-01, 2026-12-01)

Script : `components/mother-cloud/qualify-remote.mjs` (Node 22).
Credentials : `MOTHER_CLOUD_USER`/`MOTHER_CLOUD_PASS` ou fichier local 0600
(`~/.config/mother/cloud-credentials.json`) — **jamais imprimés, jamais dans Git**.

```bash
node components/mother-cloud/qualify-remote.mjs            # ou --url https://mu-th-ur-6001.duckdns.org
```

Vérifie : TLS valide (validation activée), /healthz public 200, 401 sans/mauvais auth,
200 avec auth, CSP unique + style-src unsafe-inline, asset JS + MIME, /sonic CSP
unsafe-eval, /api/modules, /api/telemetry/status, SSE /api/chat (text/event-stream),
Host forgé → 503, core :3230 non exposé (domaine et IP).
Résultat sans credentials (2026-12-01) : 4/4 PASS (TLS, healthz, Host forgé, core non exposé) ;
avec credentials : 12 contrôles supplémentaires exécutés par l'opérateur après redéploiement
de feat/fix-cloud-02. IONOS non déclaré qualifié sans cette recette distante complète.
