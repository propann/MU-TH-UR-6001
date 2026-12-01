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

## V2 livrée (NOSTROMO-03, 2026-12-01) — chaîne locale réelle

- **Moteur** : piper1-gpl 1.8.0 (GPL, wheel officiel) en venv user-local + voix `fr_FR-siwis-medium` (63 Mo). WAV RIFF vérifié via `/api/speech` (200, ~130-180 Ko par phrase). Latence mesurée : synthèse d'une phrase courte en ~2-4 s sur ce Xeon.
- **Web Speech non retenu pour la lecture principale** : ne fournit pas de flux PCM exploitable par Web Audio → repli navigateur uniquement si Piper indisponible.
- **Presets** : NOSTROMO (rate 0,85 + EQ + résonance métallique 1,8 kHz Q9 + modulation anneau 5,5 Hz), OPERATOR (rate 1,0, compression légère), SILENT (aucune synthèse).
- **Chaîne Web Audio** : low/high-shelf EQ → DynamicsCompressor → (résonance passe-bande) → (modulation anneau) → master → analyseur → destination.
- **Préécoute** : VoiceLab (Settings) avec sliders, bouton ▶, ■ STOP (interrompt immédiatement, vide la file), oscilloscope vectoriel synchronisé sur l'analyseur réel.
- **Chat** : « 🔊 lire » par réponse via la chaîne preset ; case voix OFF par défaut ; ■ Stop voix.
- Aucune transmission externe, aucun micro actif, aucune dépendance Core ajoutée (venv hors Core).
