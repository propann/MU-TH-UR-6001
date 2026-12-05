# RAPPORT FIX-CLOUD-02 — CSP double gateway+core (UI distante cassée)

Date : 2026-12-01. Branche `feat/fix-cloud-02` (depuis feat/mother-cloud-coolify 7694968).

## Cause confirmée (mesurée localement à travers le gateway)

Le gateway Caddy posait `Content-Security-Policy: default-src 'self'; frame-ancestors 'self'`
EN PLUS de la CSP posée par le core sur chaque réponse. Les navigateurs appliquent
l'**intersection** des en-têtes CSP → la version restrictive du gateway gagnait →
`style-src`/`script-src` sans 'unsafe-inline' → styles inline React et scripts inline
bloqués → **Desktop et Sonic non stylés/fonctionnels derrière le gateway**, alors que
HTTP 200. De plus, la branche cloud ne portait pas la CSP relaxée `/sonic`
(unsafe-eval + blob: pour Strudel/AudioWorklet), présente sur RC2.

## Corrections

1. `gateway/Caddyfile` : le gateway ne pose plus de CSP (le core en pose une par route).
   HSTS, nosniff, Referrer-Policy conservés côté gateway.
2. `server.ts` : CSP dédiée `/sonic` restaurée (unsafe-eval + blob: UNIQUEMENT sur
   cette route), identique à RC2.

## Preuves (simulation Coolify locale, gateway réel, Chromium headless via CDP)

- Avant : 2 en-têtes CSP sur /desktop et /sonic. Après : **1 seul** en-tête CSP,
  celui du core (`script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' data:`…)
  sur /desktop ; CSP relaxée (unsafe-eval, blob:) sur /sonic.
- Navigateur réel via gateway (basic auth) : `/desktop?space=memory` → React monté,
  `.brand` rendu `rgb(61, 255, 127)` (styles inline appliqués), **0 erreur CSP** ;
  `/sonic` → moteur chargé (titre « Sonic Lab », éditeur présent), **0 erreur CSP**.
- Suite core : **356/356 PASS**.
- Toujours vrai : /healthz public 200 ; tout le reste 401 sans credentials.

## Restes à faire côté opérateur

Redéployer `feat/fix-cloud-02` sur IONOS (Coolify, branche à changer), puis recette
distante avec credentials : vérifier le rendu réel de /desktop et /sonic sur
`https://mu-th-ur-6001.duckdns.org`. Ne pas déclarer IONOS qualifié sans cette recette.
