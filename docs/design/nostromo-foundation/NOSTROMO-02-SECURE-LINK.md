# ORDRE DE MISSION NOSTROMO-02 — ThinkPad

MODE SÉCURITÉ + INTÉGRATION + QUALIFICATION.
Lire tout le dossier. PC fixe responsable du design commun ; ThinkPad du réseau, Cloud et Memory UX.

## 0 — Coordination
git fetch origin, lire rapports, inventorier FIX-CLOUD-01/02, Memory UX, Link, mTLS, registre, file de tâches, workers. Reprendre ce qui manque, publier lots finis. Pas de second protocole ni design system. Garder correctifs Cloud séparés.

## 1 — Cloud et secrets
Terminer CSS/JS si nécessaire : Chromium derrière Gateway, /, /desktop/, assets, /sonic/, MIME, CSP multiples, auth, API, SSE, redirections. HTTP 200 ne prouve pas l'UI. Préserver CSP, Host/Origin, SSRF, Tool Guard ; tester refus sans auth, pas d'accès direct Core. Vérifier TLS réel sans désactiver sa validation. Préparer rotation des secrets exposés, aucun secret au build/Git/logs. Restic : vérifier dépôt existant, préserver les clés nécessaires, tester restauration avant retrait ancienne clé, validation opérateur. Ne pas modifier autres apps ni ouvrir ports. Identités humaines distinctes des machines ; HTTP Basic temporaire, étudier sessions individuelles Secure/HttpOnly, CSRF, expiration/révocation et limitation tentatives.

## 2 — Link et cartographie
Inventorier Cloud, PC fixe, ThinkPad, GPU/SBC : identité, certificat, version, heartbeat, capacités, permissions, connexions. Distinguer connue, joignable, authentifiée, autorisée. Enrôlement explicite, mTLS, clé individuelle, autorité de confiance, rotation/expiration/révocation, doublons. Connexions sortantes HTTPS privées préférées, WireGuard optionnel selon besoin, aucun Ollama/Docker API/moteur interne exposé, aucun accès shell arbitraire. Cartographier surface autorisée uniquement ; ne pas scanner agressivement les autres applications.

## 3 — Télémétrie et événements
Contrats partagés MachineStatus, ConnectionStatus, ServiceStatus, CapabilityStatus, TaskStatus, StorageStatus, SecurityEvent ; source, date, identité, fraîcheur, confiance, valeur/unité. Mesure ancienne explicite. Pas de secret ni chemin sensible aux clients non autorisés.
SystemEvent, ConnectionEvent, SecurityEvent, TaskEvent, MessageEvent, StorageEvent : séparer événement vérifié, texte LLM, registre expressif et gravité. Schémas validés, origine authentifiée, autorisation, ID, déduplication, expiration et audit. LLM non habilité à émettre de vraies alarmes. Partager rapidement contrats avec PC fixe.

## 4 — Transport et tâches
Réutiliser SSE/WebSocket existants. Ordre, fragments, interruption, reconnexion, expiration session, révocation, rate limits. Réponses et progressions autorisées uniquement, pas de raisonnement privé.
Registre capacités existant : inférence, embeddings, RAW, photo, miniature, audio, export. Déclaration réelle, permissions par capacité, concurrence, version, ressources. Validation stricte des entrées, autorisation tâche/émetteur, ID, anti-rejeu, expiration, limites CPU/RAM, timeout, annulation, isolation, journal et validation résultats. Pas d'accès global aux fichiers ou aux secrets. Tester panne Internet, redémarrage, révoqué, expiré, saturation, résultat dupliqué, reprise explicite.

## 5 — Memory UX
Appliquer MOTHER-HIG.md (Document First) et composants communs du PC fixe. Réutiliser résolveur V16 ; pas de modification des notes d'origine. Lecture/édition/concentration, Markdown, pièces jointes, liens, recherche, clavier. Captures, mesure surface utile et tests réels.

## 6 — Premier test distribué
Après qualification sécurité, tâche synthétique Cloud -> PC fixe : miniature, empreinte ou inférence non sensible. Vérifier demandeur, autorisation, attribution, exécution, retour, audit ; tester refus machine non autorisée, révoquée, duplication et coupure. Pas de données réelles du coffre ni trading.

## 7 — Convergence Cloud et stockage
Comparer base Cloud et Workstation ; intégration contrôlée des composants nécessaires au Command Deck, pas de moteurs lourds sur VPS. Préparer DocumentID, DocumentVersion, StorageBackend, SyncManifest, ConflictRecord, DeviceIdentity, ChangeJournal ; SHA256, cache hors ligne, versions, conflits, reprise et restauration, prototype synthétique uniquement. Ne pas migrer Google Drive.

## 8 — Documentation et livraison
NOSTROMO-NETWORK, TELEMETRY-CONTRACT, SYSTEM-EVENTS, SECURITY-EVENTS, TRUST-MODEL, CONNECTION-LIFECYCLE, NETWORK-INVENTORY, DEVICE-ENROLLMENT, CERTIFICATE-LIFECYCLE, TASK-AUTHORIZATION, INCIDENT-RESPONSE, CLOUD-CONVERGENCE, STORAGE-SYNC-DESIGN, rapports NOSTROMO-02/FIX-CLOUD-02/MEMORY-UX-QUALIFICATION ; SECURITY.md, roadmap, changelog, AGENTS.md (adapter chemins existants). Tests, preuves, SHA, risques résiduels et instructions opérateur. Publier correctif Cloud dès qualification, indépendamment des autres lots.
Ne pas déclarer IONOS qualifié sans recette distante. Aucun secret dans Git, aucune suppression de volume, aucune modification pare-feu sans validation, aucune migration réelle. GO NOSTROMO-02.
