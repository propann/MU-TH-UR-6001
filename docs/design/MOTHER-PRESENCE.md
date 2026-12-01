# MOTHER-PRESENCE (LOT 6)

Moteur de présentation indépendant du modèle IA : `apps/mother-desktop/src/presence.ts` + `vector/Nostromo.tsx`.

## États

`standby · nominal · analysis · creative · warning · critical · offline` — **déterminés uniquement par le backend** (`derivePresence(health, modules, ollamaReachable)`), jamais par le LLM. Les états de sécurité viennent du backend, jamais négociés en texte libre.

## Séparations

- État système vérifié (health/modules/ollama) ≠ importance du message ≠ registre expressif ≠ progression ≠ disponibilité.
- Registre expressif : `neutre | analyse | creation | alerte`.

## Règles dures

- **Aucun faux indicateur de raisonnement** : on affiche un état vérifié ou rien.
- Le texte streamé reste **immédiatement accessible** : l'affichage progressif est facultatif (`streamChunks` avec `enabled=false` par défaut = texte entier tout de suite).
- Indicateur vectoriel discret (`StatusDot`), curseur discret, surlignage contextuel, contrôle de vitesse côté utilisateur.
- Pas d'animations permanentes gourmandes.
