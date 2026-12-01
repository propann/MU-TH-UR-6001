# NETWORK-OFFLINE — nœuds autonomes, coopération sécurisée (NETWORK-EXPANSION-02, 2026-12-01)

**Doctrine** : chaque Mother fonctionne seule — sans Internet, sans IONOS, sans les autres
machines. Le réseau ajoute des capacités, jamais une dépendance de démarrage.

## Indépendance locale (vérifiée)

- Démarrage loopback en **10 ms**, aucune interface externe requise, aucune attente réseau
  infinie (test `offline-resilience.test.mjs`).
- File de tâches persistante : `running → queued` au rechargement après crash — aucune perte
  silencieuse (testé).
- Moteur IA local (Ollama 127.0.0.1) utilisable hors ligne ; si aucun moteur distant n'est
  disponible, `routeJob` retombe sur le **local**, sinon annonce clairement l'indisponibilité
  (jamais d'attente infinie) — `src/link/routing.ts`, testé (remote / local / unavailable).

## Découverte LAN (hors Internet)

- mDNS/DNS-SD `_mother._tcp.local` (224.0.0.251:5353), sans dépendance externe :
  `src/link/discovery.ts` (encode/decode/announce/parse purs, testés).
- TXT : id, empreinte sha256 tronquée, port, version, `auth=pair-required`.
- **La découverte n'est JAMAIS une autorisation** : `authorized: false` systématique ; tout pair
  découvert doit encore passer invitation → pair (empreinte épinglée) → approbation opérateur.
- Config manuelle possible (fichier de pairs) en complément.

## Topologie

LAN direct sécurisé (mTLS 8767/8766, peer-only) privilégié ; Cloud = relais **facultatif** ;
connexions sortantes HTTPS depuis les domestiques ; aucun port entrant box ; WireGuard optionnel.

## Résilience (LOT 5)

Internet/IONOS coupé → nœud local inchangé (démarrage 10 ms, IA locale, file persistante) ;
changement d'IP → re-découverte mDNS + reconnexion ; machine révoquée → heartbeats 403 ;
certificat expiré → refus propre + ré-enrôlement ; perte Wi-Fi → file locale reprend à la reconnexion.
