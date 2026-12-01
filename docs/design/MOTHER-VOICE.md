# MOTHER-VOICE (NOSTROMO-01 LOT 7)

## Sources étudiées

- Piper (OHF-Voice/piper1-gpl, GPL) — synthèse neuronale locale, modèles de voix sous licences variées (VITS/CC-BY…). Déjà présent côté serveur (`src/web/speech.ts`, PiperSpeech).
- eSpeak NG — synthèse formantique, voix métalliques, très léger, licence GPL.
- Web Speech API (`SpeechSynthesisUtterance`, W3C speech-synthesis) — voix du navigateur/OS, hors ligne selon OS, aucune donnée envoyée si voix locale.
- Web Audio — traitement (égalisation, compression, résonance, modulation) sur flux local.
- SSML — balisage de prosodie.

## Comparaison

| Moteur | Latence | Intelligibilité | Empreinte | Hors ligne | Voix FR | Licence |
|---|---|---|---|---|---|---|
| Piper | moyenne | bonne | ~60-100 Mo (modèle) | oui | oui (modèles FR dispos) | GPL (code) / modèles variés |
| eSpeak NG | faible | robotique | très faible | oui | oui (fr) | GPL |
| Web Speech API | faible (OS) | variable selon OS | nulle (déléguée) | oui si voix locale | oui | navigateur |
| Web Audio | — | traitement seul | faible | oui | — | — |

## Prototype retenu (cette mission)

- **Web Speech API dans le navigateur uniquement** : case à cocher « 🔊 voix (optionnel) », **OFF par défaut**, bouton « ■ Stop voix » (arrêt réel via `speechSynthesis.cancel()`), lecture par message via « 🔊 lire ».
- Voix « semi-robotique » obtenue par rate=1.0 + nettoyage des balises markdown ; traitement Web Audio (EQ/compression) à brancher derrière le même interrupteur, non livré dans cette fondation.
- **Aucun microphone actif par défaut. Aucune transmission audio externe.** Aucune dépendance ajoutée au Core (Desktop uniquement).
- Phrases courtes, interruption possible à tout moment, silences conservés (pas de lecture si le texte est vide).
