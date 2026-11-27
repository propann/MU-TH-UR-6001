# Extension contrôlée après référence Mother 1.15.0

## QuantCore

Après fermeture des conversations actives, depuis Pop!_OS :
```bash
muthur quant-tools status
muthur quant-tools enable
```
Le script vérifie cinq routes GET locales avant activation, écrit uniquement son propre drop-in systemd utilisateur et redémarre Mother, sans Docker. Il vérifie que l'API annonce neuf outils et restaure le drop-in précédent si la validation échoue. Il ne prouve pas que chaque outil ni chaque modèle fonctionne. Tester ensuite avec qwen3:8b : « Appelle quant_inventory et résume la couverture historique ». Ne pas lancer de simulation. Pour désactiver : muthur quant-tools disable. Un serveur MCP stdio indépendant nécessite son propre environnement MOTHER_QUANT_ENABLED=1 ; le drop-in ne le configure pas.

## Catalogue GPU

muthur ai-catalog imprime un catalogue local après vérification des empreintes et de la capacité completion. muthur ai-catalog --windows inclut le port 11435 déjà raccordé ; refuse un catalogue incomplet. Aucune installation automatique. Les empreintes et noms doivent être revus avant configuration SUPERIA_LOCAL_CHAT_TARGETS. Le script ne vérifie pas la capacité tools ni les performances GPU. Le transport Windows reste à choisir explicitement ; aucun tunnel ni ouverture de pare-feu. Sur Windows, démarrer Ollama sur localhost et fournir ollama list, ollama ps et nvidia-smi. Sur Linux vérifier le GPU et effectuer muthur bench hors conversation active.

Référence utilisateur : fonctionnement IA confirmé après la livraison 42a1409. Ce chantier ne modifie pas le moteur de conversation ni le plugin.

## Validation opérateur — 27 novembre 2026

Référence des scripts : ca73a489a2c757194636f699171e1468830ab399. Les cinq sondes de lecture inventory, experiments, backtest/status, hyperopt/history et strategies ont réussi. L'activation annonce neuf outils ; muthur quant-tools status confirme service active, Quant tools: 9, router: local. Aucun conteneur redémarré selon le journal. Le catalogue local a vérifié sept modèles de conversation sur 11434 ; embeddinggemma:latest est exclu faute de capacité completion, conformément à son rôle d'embedding. La génération du catalogue ne l'a pas installé dans systemd. Il reste à vérifier les appels d'outils de bout en bout avec un modèle compatible, la VRAM réelle et le raccordement Windows. Aucun résultat de performance ou d'exécution de stratégie n'est revendiqué.
