# Recette du domaine officiel

Branche dédiée feat/cloud-canonical-desktop, base 6c78d06 (BETA-01), fichiers Desktop/Sonic/Arcade issus de DESKTOP-RESTORE-02. Le profil cloud conserve tous les espaces visibles, mais ne publie que Memory, Sonic et Arcade en plus du cockpit. Chat et services non qualifiés restent bloqués côté passerelle. Pas de connexion directe navigateur vers un nœud privé. Basic Auth conservée.

Recette : nouveau projet Compose mother-cloud-canonical, port loopback 18443, volumes distincts, MOTHER_PUBLIC_HOST=mother-autonomy.invalid. Exécuter la CI synthétique puis qualifier le navigateur et les assets réels. Ne pas réutiliser les anciens volumes avant contrôle du contenu, sauvegarde cohérente et restauration testée. Après accord opérateur sur la bascule, configurer MOTHER_PUBLIC_HOST=mu-th-ur-6001.duckdns.org et le routage Coolify vers gateway:8443. DNS inchangé. Conserver l'ancienne application pour rollback. Pas de nouvelle exposition Core, Ollama, console ou Quant. Aucun secret dans Git.

Limite : les routes chat restent 503 jusqu'à politique distante sans outils privilégiés et recette SSE authentifiée. La version n'est pas déclarée déployée ni testée sur IONOS.
