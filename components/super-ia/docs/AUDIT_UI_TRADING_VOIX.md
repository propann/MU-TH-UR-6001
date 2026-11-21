# Audit préalable — 21 novembre 2026

La vue Trading existante est une Modal, deux lectures seulement (état et logs).
Quant Core possède déjà les positions et profits mais les DTO du bridge les
écartent. Aucune route d’historique, chandeliers ou backtests n’est publiée.
La nouvelle vue doit être un ItemView, sans appel de commande financière.

Piper accepte réellement le débit via stdin et génère un WAV borné en mémoire.
Le serveur impose actuellement un modèle unique. HTMLAudio gère le volume,
l’interruption et le timbre grave ; la lecture automatique n’est pas persistée.
La voix système est limitée aux voix françaises locales. L’onde Piper lit le
PCM du WAV, la synthèse système n’expose pas de PCM.

Évolution : inventaire des modèles installés, sélection validée côté serveur,
activation et lecture automatique persistées, test, pause/reprise HTMLAudio,
sortie audio uniquement si l’API est disponible (choix propre au poste).
Les réglages ne doivent pas ajouter de boutons permanents dans le chat.

La v1.12.0 publiée contient déjà la reconnexion partagée et la question en
attente. Ses 39 tests passent. Les appels réels du service, le rendu Windows
et l’écoute humaine restent des validations distinctes des transports simulés.

Source de demande : Inbox/2026-11-21 — Action requise Codex Pop OS — UI Trading complète et réglages voix.
API de référence : https://www.freqtrade.io/en/latest/rest-api/
