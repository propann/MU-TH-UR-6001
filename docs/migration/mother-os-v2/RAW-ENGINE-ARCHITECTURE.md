# RAW-ENGINE-ARCHITECTURE — V15B

Date : 2026-12-01. Branche : `feat/mother-v2-photo-raw-engine`.

```
PhotoService.runJob("raw-develop")
  → worker.ts (détection format, recette validée)
  → raw-isolated.ts : fork processus fils dédié (dist/photo/raw-runner.js)
       timeout 120 s (kill SIGKILL), annulation coopérative, RSS réel lu via /proc/<pid>/status
  → raw-engine.ts : libraw-wasm (LibRaw compilé WASM, ISC) dans un worker thread isolé
       (shim worker_threads sous Node : self/postMessage/fetch file:// polyfillés)
  → sortie : pixels RGB développés (8 bits) OU mosaïque capteur 16 bits (rawImageData)
  → engine.ts (sharp/libvips) : post-ops (resize, ombres, netteté…) + export
  → dérivé stocké : derivatives/<assetId>/<recipeHash>.<ext> — original SHA256 intact
```

Règles : jamais d'aperçu JPEG embarqué présenté comme décodage RAW ; si LibRaw échoue, le job échoue explicitement. `raw-develop` n'est déclaré disponible dans `/api/photos/health` que si le moteur répond réellement.
